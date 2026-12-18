import logging
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from psycopg import OperationalError
from psycopg.errors import Error as PsycopgError
from psycopg_pool import PoolTimeout
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api import (
    coach,
    daily,
    garmin,
    history,
    nutrition,
    plans,
    profile,
    progression,
    routines,
    runs,
    strength,
    training_plan,
    users,
)
from app.caching import cache_control
from app.config import Settings, get_settings
from app.db.session import create_pool
from app.domain.models import DomainValidationError
from app.observability import build_tracer
from app.problems import (
    PROBLEM_RESPONSES,
    REQUEST_ID_HEADER,
    http_problem,
    problem_response,
    unexpected_problem,
    validation_problem,
)
from app.request_context import configure_access_log, request_context
from app.schemas.health import HealthResponse, ReadyResponse
from app.services.live_budget import DailyBudget, PostgresBudgetStore, TpmGovernor
from app.services.live_config import live_config_problems, live_demo_status
from app.services.snapshot_cache import SnapshotCache

logger = logging.getLogger(__name__)

# The largest valid body (80 logged sets) is under 5 KiB; Vercel alone would accept 4.5 MB.
MAX_BODY_BYTES = 64 * 1024
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
}
# JSON only: nothing may load or frame. Swagger UI and ReDoc need scripts from their CDN.
API_CSP = "default-src 'none'; frame-ancestors 'none'"
DOCS_PATHS = frozenset({"/docs", "/docs/oauth2-redirect", "/redoc"})

CallNext = Callable[[Request], Awaitable[Response]]


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    database_url = app.state.settings.runtime_database_url
    app.state.pool = create_pool(database_url) if database_url else None
    if app.state.pool:
        # Do not block start-up on a suspended database.
        app.state.pool.open(wait=False)
    app.state.tracer = build_tracer(app.state.settings)
    if problems := live_config_problems(app.state.settings):
        logger.error("live demo misconfigured, every run falls back to the snapshot: %s", problems)
    if untrusted_proxy_in_production(app.state.settings):
        logger.warning(
            "client_ip_headers_untrusted: the per-IP live budget keys every caller by the socket "
            "peer; set TRUST_PROXY_HEADERS=true behind a proxy that rewrites them"
        )
    yield
    if app.state.tracer:
        app.state.tracer.close()
    if app.state.pool:
        app.state.pool.close()


def untrusted_proxy_in_production(settings: Settings) -> bool:
    """Live demo on, deployed, and IP headers ignored: every caller shares one per-IP budget."""
    return (
        settings.app_env == "production"
        and settings.live_demo_enabled
        and not settings.proxy_headers_trusted
    )


def database_unavailable(request: Request, _: Exception) -> JSONResponse:
    return problem_response(request, 503, "DATABASE_UNAVAILABLE")


def invalid_domain_input(request: Request, _: Exception) -> JSONResponse:
    return problem_response(request, 422, "INVALID_PROFILE_DATA")


BODY_METHODS = frozenset({"POST", "PUT", "PATCH"})


async def limit_body_size(request: Request, call_next: CallNext) -> Response:
    """Cap the declared body; refuse bodies whose size is not declared (chunked bypass)."""
    if request.method in BODY_METHODS and (
        "content-length" not in request.headers
        or request.headers.get("transfer-encoding", "identity").lower() != "identity"
    ):
        return problem_response(request, 411, "LENGTH_REQUIRED")
    declared = request.headers.get("content-length", "0")
    if not declared.isdigit() or int(declared) > MAX_BODY_BYTES:
        return problem_response(request, 413, "REQUEST_TOO_LARGE")
    return await call_next(request)


async def catch_unexpected(request: Request, call_next: CallNext) -> Response:
    """Innermost: turns an unhandled error into the 500 problem here, so every other
    middleware still adds its headers (security, request id, `no-store`, CORS). Starlette's
    own `Exception` handler runs outside all of them (audit A-5)."""
    try:
        return await call_next(request)
    except Exception as error:
        # The traceback stays in the server log; the client only sees INTERNAL_ERROR.
        logger.exception("unhandled_exception type=%s", type(error).__name__)
        return unexpected_problem(request, error)


async def add_cache_headers(request: Request, call_next: CallNext) -> Response:
    response = await call_next(request)
    response.headers["Cache-Control"] = cache_control(
        method=request.method,
        path=request.url.path,
        status=response.status_code,
        personal_profile_enabled=request.app.state.settings.personal_profile_enabled,
    )
    return response


async def add_security_headers(request: Request, call_next: CallNext) -> Response:
    response = await call_next(request)
    response.headers.update(SECURITY_HEADERS)
    if request.app.openapi_url is None or request.url.path not in DOCS_PATHS:
        response.headers["Content-Security-Policy"] = API_CSP
    return response


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(
        title="DailyFitness API",
        version="0.6.1",
        lifespan=lifespan,
        # Without a schema URL, /docs and /redoc are not mounted either.
        openapi_url="/openapi.json" if settings.app_env == "local" else None,
    )
    app.state.settings = settings
    app.state.snapshot_cache = SnapshotCache()
    app.state.live_budget = DailyBudget(
        settings.live_daily_budget,
        settings.live_daily_budget_per_ip,
        store=PostgresBudgetStore(lambda: app.state.pool)
        if settings.runtime_database_url
        else None,
        secret=settings.live_demo_key.encode(),
    )
    app.state.live_tpm = TpmGovernor(settings.live_tpm_limit)
    configure_access_log()
    # Last added runs first: CORS wraps the others so a 413 still reaches the web app,
    # and the request id wraps everything else so every response carries it. The error
    # catcher is innermost, so a 500 goes back through all of them too.
    app.middleware("http")(catch_unexpected)
    app.middleware("http")(limit_body_size)
    app.middleware("http")(add_cache_headers)
    app.middleware("http")(add_security_headers)
    app.middleware("http")(request_context)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["Content-Type", "X-LLM-Provider", "X-LLM-API-Key", REQUEST_ID_HEADER],
        expose_headers=[REQUEST_ID_HEADER, "Retry-After"],
    )
    app.add_exception_handler(StarletteHTTPException, http_problem)
    app.add_exception_handler(RequestValidationError, validation_problem)
    app.add_exception_handler(Exception, unexpected_problem)
    app.add_exception_handler(OperationalError, database_unavailable)
    app.add_exception_handler(DomainValidationError, invalid_domain_input)
    app.include_router(users.router, responses=PROBLEM_RESPONSES)
    app.include_router(profile.router, responses=PROBLEM_RESPONSES)
    app.include_router(coach.router, responses=PROBLEM_RESPONSES)
    app.include_router(nutrition.router, responses=PROBLEM_RESPONSES)
    app.include_router(plans.router, responses=PROBLEM_RESPONSES)
    app.include_router(daily.router, responses=PROBLEM_RESPONSES)
    app.include_router(strength.router, responses=PROBLEM_RESPONSES)
    app.include_router(routines.router, responses=PROBLEM_RESPONSES)
    app.include_router(runs.router, responses=PROBLEM_RESPONSES)
    app.include_router(history.router, responses=PROBLEM_RESPONSES)
    app.include_router(progression.router, responses=PROBLEM_RESPONSES)
    app.include_router(training_plan.router, responses=PROBLEM_RESPONSES)
    if settings.personal_profile_enabled:
        app.include_router(garmin.router, responses=PROBLEM_RESPONSES)

    @app.get("/health", operation_id="getHealth", tags=["system"])
    def get_health() -> HealthResponse:
        """Liveness probe: returns 200 while the process is up."""
        return HealthResponse(status="ok")

    @app.get(
        "/ready",
        operation_id="getReady",
        tags=["system"],
        responses={503: PROBLEM_RESPONSES[503]},
    )
    def get_ready(request: Request) -> ReadyResponse:
        """Readiness: the database answers a trivial query. Liveness is `/health`."""
        pool = request.app.state.pool
        if pool is None:
            raise HTTPException(503, "DATABASE_UNAVAILABLE")
        try:
            with pool.connection(timeout=3) as conn:
                conn.execute("SELECT 1")
        except (PsycopgError, PoolTimeout) as exc:
            raise HTTPException(503, "DATABASE_UNAVAILABLE") from exc
        return ReadyResponse(status="ready", live_demo=live_demo_status(request.app.state.settings))

    return app


app = create_app()
