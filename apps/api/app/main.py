from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from psycopg import OperationalError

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
from app.schemas.health import HealthResponse
from app.services.live_budget import DailyBudget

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
    yield
    if app.state.tracer:
        app.state.tracer.close()
    if app.state.pool:
        app.state.pool.close()


def database_unavailable(_: Request, __: Exception) -> JSONResponse:
    return JSONResponse({"detail": "DATABASE_UNAVAILABLE"}, status_code=503)


def invalid_domain_input(_: Request, __: Exception) -> JSONResponse:
    return JSONResponse({"detail": "INVALID_PROFILE_DATA"}, status_code=422)


async def limit_body_size(request: Request, call_next: CallNext) -> Response:
    declared = request.headers.get("content-length", "0")
    if not declared.isdigit() or int(declared) > MAX_BODY_BYTES:
        return JSONResponse({"detail": "REQUEST_TOO_LARGE"}, status_code=413)
    return await call_next(request)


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
        version="0.1.0",
        lifespan=lifespan,
        # Without a schema URL, /docs and /redoc are not mounted either.
        openapi_url="/openapi.json" if settings.app_env == "local" else None,
    )
    app.state.settings = settings
    app.state.live_budget = DailyBudget(
        settings.mistral_daily_budget, settings.mistral_daily_budget_per_ip
    )
    # Last added runs first: CORS wraps the others so a 413 still reaches the web app.
    app.middleware("http")(limit_body_size)
    app.middleware("http")(add_cache_headers)
    app.middleware("http")(add_security_headers)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["Content-Type", "X-LLM-Provider", "X-LLM-API-Key"],
    )
    app.add_exception_handler(OperationalError, database_unavailable)
    app.add_exception_handler(DomainValidationError, invalid_domain_input)
    app.include_router(users.router)
    app.include_router(profile.router)
    app.include_router(coach.router)
    app.include_router(nutrition.router)
    app.include_router(plans.router)
    app.include_router(daily.router)
    app.include_router(strength.router)
    app.include_router(routines.router)
    app.include_router(runs.router)
    app.include_router(history.router)
    app.include_router(progression.router)
    app.include_router(training_plan.router)
    if settings.personal_profile_enabled:
        app.include_router(garmin.router)

    @app.get("/health", operation_id="getHealth", tags=["system"])
    def get_health() -> HealthResponse:
        return HealthResponse(status="ok")

    return app


app = create_app()
