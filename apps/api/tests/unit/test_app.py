import logging
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.main import API_CSP, MAX_BODY_BYTES, create_app
from app.schemas.health import HealthResponse
from scripts import export_openapi

ORIGIN = "http://localhost:5173"
REPO_ROOT = Path(__file__).resolve().parents[4]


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


@pytest.mark.parametrize("method", ["PUT", "DELETE"])
def test_cors_preflight_allows_the_write_methods(client: TestClient, method: str) -> None:
    response = client.options(
        "/api/v1/users/personal-garmin/runs/00000000-0000-0000-0000-000000000001/interval",
        headers={"Origin": ORIGIN, "Access-Control-Request-Method": method},
    )

    assert response.status_code == 200
    assert method in response.headers["access-control-allow-methods"]


def test_json_responses_carry_security_headers(client: TestClient) -> None:
    response = client.get("/health")

    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "no-referrer"
    assert response.headers["content-security-policy"] == API_CSP


@pytest.mark.parametrize("path", ["/docs", "/redoc"])
def test_docs_pages_keep_their_cdn_scripts(path: str) -> None:
    response = TestClient(create_app(Settings(app_env="local"))).get(path)

    assert response.status_code == 200
    assert "content-security-policy" not in response.headers
    assert response.headers["x-content-type-options"] == "nosniff"


@pytest.mark.parametrize("path", ["/docs", "/docs/oauth2-redirect", "/redoc", "/openapi.json"])
def test_production_serves_no_api_documentation(path: str) -> None:
    response = TestClient(create_app(Settings(app_env="production"))).get(path)

    assert response.status_code == 404
    assert response.headers["content-security-policy"] == API_CSP


def test_local_serves_the_openapi_schema() -> None:
    response = TestClient(create_app(Settings(app_env="local"))).get("/openapi.json")

    assert response.status_code == 200
    assert "/api/v1/users" in response.json()["paths"]


def test_the_export_script_still_writes_the_contract_in_production(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setattr(export_openapi, "API_ROOT", tmp_path / "apps" / "api")

    export_openapi.main()

    written = (tmp_path / "openapi.json").read_text(encoding="utf-8")
    assert written == (REPO_ROOT / "openapi.json").read_text(encoding="utf-8")


def test_oversized_bodies_are_refused_before_parsing(client: TestClient) -> None:
    response = client.post(
        "/api/v1/nutrition/recalculate",
        content=b"{" + b" " * MAX_BODY_BYTES + b"}",
        headers={"Content-Type": "application/json", "Origin": ORIGIN},
    )

    assert response.status_code == 413
    assert response.json()["detail"] == "REQUEST_TOO_LARGE"
    assert response.headers["access-control-allow-origin"] == ORIGIN


def test_bodies_under_the_limit_reach_the_router(client: TestClient) -> None:
    response = client.post("/health", content=b"{" + b" " * (MAX_BODY_BYTES - 2) + b"}")

    assert response.status_code == 405


def test_an_unexpected_error_still_carries_every_header(
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Audit A-5: a 500 used to skip every middleware (Starlette's outermost error handler)."""
    app = create_app(Settings(cors_allowed_origins=ORIGIN))

    @app.get("/api/v1/boom")
    def boom() -> None:
        raise RuntimeError("internal detail that must not reach the client")

    with (
        TestClient(app, raise_server_exceptions=False) as client,
        caplog.at_level(logging.ERROR),
    ):
        response = client.get("/api/v1/boom", headers={"Origin": ORIGIN, "X-Request-Id": "r-500"})

    assert response.status_code == 500
    assert response.headers["content-type"] == "application/problem+json"
    assert response.json()["detail"] == "INTERNAL_ERROR"
    assert "internal detail" not in response.text
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["content-security-policy"] == API_CSP
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["x-request-id"] == "r-500"
    assert response.headers["access-control-allow-origin"] == ORIGIN
    # The traceback stays in the server log, as it did when Starlette logged it.
    assert "unhandled_exception" in caplog.text and "RuntimeError" in caplog.text
