"""Coach prescriptions (CU-03): stored snapshots and live BYOK runs of the graph."""

from typing import Annotated

from fastapi import APIRouter, Header, HTTPException, Query
from psycopg_pool import ConnectionPool
from pydantic import Field

from app.agent.contracts import DailyPrescription, LLMProviderName, PlanVariant, RetrievedChunk
from app.agent.graph import NoEvidenceError, prescribe
from app.agent.llm import LLMError, ProviderNotAllowedError, build_llm_client
from app.agent.retriever import TemplateRetriever, sql_retriever
from app.api.users import AppSettings, Pool, UserId
from app.db.history import fetch_history
from app.db.prescriptions import fetch_latest_prescription, upsert_prescription
from app.db.session import rls_transaction
from app.schemas.base import StrictModel
from app.services.dashboard import build_coach_context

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


@router.post(
    "/api/v1/coach/prescribe",
    operation_id="prescribeLive",
    responses={
        400: {"description": "Provider not allowed in this environment"},
        404: {"description": "Unknown or hidden profile, or no data yet"},
        502: {"description": "The LLM provider rejected or failed the request"},
        503: {"description": "Database or knowledge base unavailable"},
    },
)
def prescribe_live(
    body: PrescribeRequest,
    pool: Pool,
    settings: AppSettings,
    x_llm_provider: Annotated[LLMProviderName, Header()],
    # Never validated beyond presence, so a 422 can never echo it back.
    x_llm_api_key: Annotated[str, Header()] = "",
) -> DailyPrescription:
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
        run = prescribe(context, retrieve=pooled_retriever(pool), llm=llm, source_mode="live_byok")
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
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        prescription = fetch_latest_prescription(conn, user_id, plan_variant)
    if prescription is None:
        raise HTTPException(404, "PRESCRIPTION_NOT_FOUND")
    return prescription
