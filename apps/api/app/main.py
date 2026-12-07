from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import Settings, get_settings
from app.schemas.health import HealthResponse


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(title="DailyFitness API", version="0.1.0")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "X-LLM-Provider", "X-LLM-API-Key"],
    )

    @app.get("/health", operation_id="getHealth", tags=["system"])
    def get_health() -> HealthResponse:
        return HealthResponse(status="ok")

    return app


app = create_app()
