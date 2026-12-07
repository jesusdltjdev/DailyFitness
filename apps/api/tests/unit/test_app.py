import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.main import create_app
from app.schemas.health import HealthResponse

ORIGIN = "http://localhost:5173"


@pytest.fixture
def client() -> TestClient:
    return TestClient(create_app(Settings(cors_allowed_origins=ORIGIN)))


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_contracts_reject_unknown_fields() -> None:
    with pytest.raises(ValidationError):
        HealthResponse.model_validate({"status": "ok", "note": "free text"})


@pytest.mark.parametrize(("origin", "allowed"), [(ORIGIN, ORIGIN), ("https://evil.test", None)])
def test_cors_only_allows_configured_origins(
    client: TestClient, origin: str, allowed: str | None
) -> None:
    response = client.get("/health", headers={"Origin": origin})

    assert response.headers.get("access-control-allow-origin") == allowed
