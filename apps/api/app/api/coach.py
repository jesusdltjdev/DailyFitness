"""Coach prescriptions (CU-03): stored snapshots, live BYOK runs and server-side demo runs."""

import ipaddress
import logging
import time
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from psycopg_pool import ConnectionPool
from pydantic import Field

from app.agent.contracts import (
    CoachContext,
    DailyPrescription,
    LLMProviderName,
    PlanVariant,
    RetrievedChunk,
    SourceMode,
)
from app.agent.graph import CoachRun, NoEvidenceError, prescribe
from app.agent.llm import (
    LIVE_MAX_CALLS,
    LLMClient,
    LLMError,
    OpenAICompatibleClient,
    ProviderNotAllowedError,
    build_live_client,
    build_llm_client,
)
from app.agent.retriever import TemplateRetriever, sql_retriever
from app.api.users import AppSettings, Pool, UserId
from app.db.history import fetch_history
from app.db.prescriptions import fetch_latest_prescription, upsert_prescription
from app.db.session import rls_transaction
from app.observability import CoachTrace, LangfuseTracer
from app.schemas.base import StrictModel
from app.services.dashboard import build_coach_context
from app.services.live_budget import DailyBudget, TpmGovernor
from app.services.snapshot_cache import SnapshotCache

logger = logging.getLogger(__name__)
router = APIRouter(tags=["coach"])


class PrescribeRequest(StrictModel):
    """Closed inputs only (RF-05): no free text reaches the graph."""

    user_id: str = Field(pattern=r"^[a-z0-9-]{3,48}$")
    plan_variant: PlanVariant = "planned_workout"


def pooled_retriever(pool: ConnectionPool) -> TemplateRetriever:
    """Short read per template, so no connection is held while the LLM answers."""

    def retrieve(template_key: str) -> list[RetrievedChunk]:
        with rls_transaction(pool) as conn:
            return sql_retriever(conn)(template_key)

    return retrieve


def get_tracer(request: Request) -> LangfuseTracer | None:
    return request.app.state.tracer


Tracer = Annotated[LangfuseTracer | None, Depends(get_tracer)]


def traced_run(
    context: CoachContext,
    retrieve: TemplateRetriever,
    llm: LLMClient,
    tracer: LangfuseTracer | None,
    source_mode: SourceMode = "live_byok",
) -> CoachRun:
    """Runs the live graph and traces it, whether it succeeds or fails (RF-12)."""
    start_ns = time.time_ns()
    run: CoachRun | None = None
    try:
        run = prescribe(context, retrieve=retrieve, llm=llm, source_mode=source_mode)
        return run
    finally:
        if tracer:
            tracer.record(
                CoachTrace(
                    start_ns=start_ns,
                    end_ns=time.time_ns(),
                    provider=llm.provider,
                    model=llm.model,
                    outcome=run.result.outcome if run else "error",
                    plan_variant=context.plan_variant,
                    usage=dict(llm.usage),
                    template_keys=run.template_keys if run else [],
                    chunk_ids=[c.chunk_id for c in run.evidence] if run else [],
                    # Codes only: the detail after ":" can quote the model's draft.
                    violation_codes=[v.split(":")[0] for v in run.result.violations] if run else [],
                )
            )


def require_live_coach(settings: AppSettings) -> None:
    if not settings.live_coach_enabled:
        raise HTTPException(403, "LIVE_COACH_DISABLED")


@router.post(
    "/api/v1/coach/prescribe",
    operation_id="prescribeLive",
    dependencies=[Depends(require_live_coach)],
    responses={
        400: {"description": "Provider not allowed in this environment"},
        403: {"description": "Live prescriptions are disabled on this deployment"},
        404: {"description": "Unknown or hidden profile, or no data yet"},
        502: {"description": "The LLM provider rejected or failed the request"},
        503: {"description": "Database or knowledge base unavailable"},
    },
)
def prescribe_live(
    body: PrescribeRequest,
    pool: Pool,
    settings: AppSettings,
    tracer: Tracer,
    x_llm_provider: Annotated[LLMProviderName, Header()],
    # Never validated beyond presence, so a 422 can never echo it back.
    x_llm_api_key: Annotated[str, Header()] = "",
) -> DailyPrescription:
    """Generate a coaching prescription with the cloud model from identifier-free inputs."""
    try:
        llm = build_llm_client(x_llm_provider, x_llm_api_key, settings)
    except ProviderNotAllowedError:
        raise HTTPException(400, "LLM_PROVIDER_NOT_ALLOWED") from None
    if not x_llm_api_key and x_llm_provider != "local_openai_compatible":
        raise HTTPException(400, "LLM_API_KEY_REQUIRED")

    personal = settings.personal_profile_enabled
    with rls_transaction(pool, user_id=body.user_id, enable_personal_profile=personal) as conn:
        history = fetch_history(conn, body.user_id)
    if history is None or not history.biometrics:
        raise HTTPException(404, "PROFILE_NOT_FOUND")

    context = build_coach_context(history, body.plan_variant)
    try:
        # Only demo runs are traced: nothing about personal-garmin is sent to Langfuse.
        run = traced_run(
            context, pooled_retriever(pool), llm, tracer if history.user.is_demo else None
        )
    except LLMError as error:
        raise HTTPException(502, str(error)) from None
    except NoEvidenceError:
        raise HTTPException(503, "KNOWLEDGE_BASE_EMPTY") from None

    # Demo runs stay ephemeral (0 writes); only the local personal profile keeps history.
    if not history.user.is_demo:
        with rls_transaction(pool, user_id=body.user_id, enable_personal_profile=personal) as conn:
            upsert_prescription(conn, body.user_id, run.prescription)
    return run.prescription


@router.get(
    "/api/v1/users/{user_id}/prescription",
    operation_id="getPrescription",
    responses={404: {"description": "No stored prescription for this profile and variant"}},
)
def get_prescription(
    user_id: UserId,
    pool: Pool,
    settings: AppSettings,
    plan_variant: Annotated[PlanVariant, Query()] = "planned_workout",
) -> DailyPrescription:
    """Return the stored prescription for a profile and variant."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        prescription = fetch_latest_prescription(conn, user_id, plan_variant)
    if prescription is None:
        raise HTTPException(404, "PRESCRIPTION_NOT_FOUND")
    return prescription


def get_live_budget(request: Request) -> DailyBudget:
    return request.app.state.live_budget


def get_snapshot_cache(request: Request) -> SnapshotCache:
    return request.app.state.snapshot_cache


IPV6_SUBSCRIBER_PREFIX = 64  # one IPv6 subscriber usually holds a whole /64


def budget_key(candidate: str) -> str | None:
    """The per-IP budget key of an address: IPv4 as is, IPv6 as its /64 (audit A-3), else None.

    Rotating addresses inside one IPv6 /64 must not buy a fresh per-IP budget, and a value
    that is not an address must not count as a new client."""
    try:
        address = ipaddress.ip_address(candidate.strip())
    except ValueError:
        return None
    if isinstance(address, ipaddress.IPv6Address):
        if address.ipv4_mapped:
            return str(address.ipv4_mapped)
        prefix = (int(address), IPV6_SUBSCRIBER_PREFIX)
        return str(ipaddress.IPv6Network(prefix, strict=False))
    return str(address)


def client_ip(request: Request, *, trust_proxy: bool) -> str:
    """Vercel sets x-real-ip / x-forwarded-for itself; the socket peer is the fallback.

    The headers count only when `trust_proxy` (on Vercel or TRUST_PROXY_HEADERS, audit A-7):
    anywhere else a caller writes them and picks its own per-IP budget. A header that is not
    an address falls back to the socket peer too."""
    if trust_proxy:
        forwarded = request.headers.get("x-real-ip") or request.headers.get("x-forwarded-for", "")
        if key := budget_key(forwarded.split(",")[0]):
            return key
    peer = request.client.host if request.client else "unknown"
    return budget_key(peer) or peer


def get_live_governor(request: Request) -> TpmGovernor:
    return request.app.state.live_tpm


def log_fallback(reason: str) -> None:
    """One line per snapshot fallback: the reason code only, nothing about the athlete."""
    logger.warning("live_fallback reason=%s", reason)


def run_server_live(
    context: CoachContext,
    pool: ConnectionPool,
    settings: AppSettings,
    tracer: Tracer,
    budget: DailyBudget,
    governor: TpmGovernor,
    ip: str,
) -> DailyPrescription | None:
    """One live run through the same graph and guardrails; None on ANY failure or refusal.

    Reserves the worst case of provider calls, then refunds the ones the run did not make.
    """
    if reason := budget.reserve(ip, LIVE_MAX_CALLS):
        log_fallback(reason)
        return None
    if (ticket := governor.reserve()) is None:
        budget.refund(ip, LIVE_MAX_CALLS)
        log_fallback("tpm_wait")
        return None
    llm: OpenAICompatibleClient | None = None
    try:
        llm = build_live_client(settings)
        run = traced_run(context, pooled_retriever(pool), llm, tracer, source_mode="live_server")
    except Exception as error:
        # Type and safe code only: never the key, headers or body, nor anything about the athlete.
        code = str(error) if isinstance(error, LLMError) else ""
        logger.warning("Live demo run fell back to the snapshot: %s %s", type(error).__name__, code)
        governor.settle(ticket, _tokens(llm))
        if isinstance(error, LLMError) and error.status == 429:
            governor.rate_limited(ticket, error.retry_after, error.tokens_used)
            log_fallback("provider_429")
        else:
            log_fallback("provider_error")
        return None
    finally:
        if llm is not None:
            budget.refund(ip, LIVE_MAX_CALLS - llm.stats.calls)
        else:
            budget.refund(ip, LIVE_MAX_CALLS)
    governor.settle(ticket, _tokens(llm))
    return run.prescription


def _tokens(llm: OpenAICompatibleClient | None) -> int:
    return sum(llm.usage.values()) if llm else 0


@router.post(
    "/api/v1/coach/prescribe-demo",
    operation_id="prescribeDemo",
    responses={
        404: {"description": "Not a demo profile, or no stored snapshot to fall back to"},
    },
)
def prescribe_demo(
    body: PrescribeRequest,
    request: Request,
    pool: Pool,
    settings: AppSettings,
    tracer: Tracer,
    budget: Annotated[DailyBudget, Depends(get_live_budget)],
    governor: Annotated[TpmGovernor, Depends(get_live_governor)],
    cache: Annotated[SnapshotCache, Depends(get_snapshot_cache)],
) -> DailyPrescription:
    """Demo profiles only: a live run when enabled and in budget, else the snapshot.

    Nothing is written (demo rows stay read-only) and the provider key never leaves the server.
    """
    with rls_transaction(pool, user_id=body.user_id) as conn:
        history = fetch_history(conn, body.user_id)
    if history is None or not history.user.is_demo or not history.biometrics:
        raise HTTPException(404, "PROFILE_NOT_FOUND")

    if not settings.live_demo_enabled:
        logger.info("live_fallback reason=disabled")
    else:
        context = build_coach_context(history, body.plan_variant)
        if live := run_server_live(
            context,
            pool,
            settings,
            tracer,
            budget,
            governor,
            client_ip(request, trust_proxy=settings.proxy_headers_trusted),
        ):
            return live

    key = (body.user_id, body.plan_variant)
    if cached := cache.get(key):
        return cached
    with rls_transaction(pool, user_id=body.user_id) as conn:
        snapshot = fetch_latest_prescription(conn, body.user_id, body.plan_variant)
    if snapshot is None:
        raise HTTPException(404, "PRESCRIPTION_NOT_FOUND")
    cache.put(key, snapshot)
    return snapshot
