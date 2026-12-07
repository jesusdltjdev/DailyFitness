from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg import OperationalError

from app.api import (
    coach,
    garmin,
    history,
    nutrition,
    progression,
    runs,
    strength,
    training_plan,
    users,
)
from app.config import Settings, get_settings
from app.db.session import create_pool
from app.observability import build_tracer
from app.schemas.health import HealthResponse


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    database_url = app.state.settings.database_url.get_secret_value()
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


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(title="DailyFitness API", version="0.1.0", lifespan=lifespan)
    app.state.settings = settings
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "X-LLM-Provider", "X-LLM-API-Key"],
    )
    app.add_exception_handler(OperationalError, database_unavailable)
    app.include_router(users.router)
    app.include_router(coach.router)
    app.include_router(nutrition.router)
    app.include_router(strength.router)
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
