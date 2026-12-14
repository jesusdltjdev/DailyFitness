"""Error model, request id, access log, readiness and CORS allow-list (audit doc 12)."""

import json
import logging
from collections.abc import Iterator

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.config import Settings
from app.main import create_app

ORIGIN = "http://localhost:5173"
PROBLEM = "application/problem+json"


class Body(BaseModel):
    secret_note: str


def build(**settings: object) -> TestClient:
    app = create_app(Settings(cors_allowed_origins=ORIGIN, **settings))

    @app.post("/__test/body")
    def body(payload: Body) -> dict[str, str]:
        return {"ok": payload.secret_note}

    @app.get("/__test/limited")
    def limited() -> None:
        raise HTTPException(429, "RATE_LIMITED", headers={"Retry-After": "30"})

    @app.get("/__test/boom/{user_id}")
    def boom(user_id: str) -> None:
        raise RuntimeError(f"stack detail for {user_id}")

    return TestClient(app, raise_server_exceptions=False)


@pytest.fixture
def client() -> TestClient:
    return build()


def test_unknown_route_is_a_problem(client: TestClient) -> None:
    response = client.get("/nope")

    assert response.status_code == 404
    assert response.headers["content-type"] == PROBLEM
    body = response.json()
    assert (body["title"], body["status"], body["detail"]) == ("Not Found", 404, "Not Found")
    assert body["request_id"] == response.headers["x-request-id"]


def test_validation_problem_lists_fields_without_echoing_values(client: TestClient) -> None:
    response = client.post("/__test/body", json={"secret_note": 5, "extra": "PRIVATE-TEXT"})

    assert response.status_code == 422
    assert response.headers["content-type"] == PROBLEM
    body = response.json()
    assert body["detail"] == "VALIDATION_ERROR"
    assert {"loc": ["body", "secret_note"], "type": "string_type"} in body["errors"]
    assert "PRIVATE-TEXT" not in response.text


def test_too_many_requests_keeps_retry_after(client: TestClient) -> None:
    response = client.get("/__test/limited")

    assert response.status_code == 429
    assert response.headers["retry-after"] == "30"
    assert response.headers["content-type"] == PROBLEM
    assert response.json()["detail"] == "RATE_LIMITED"


def test_oversized_body_is_a_problem(client: TestClient) -> None:
    response = client.post("/__test/body", content=b"x" * 70_000)

    assert (response.status_code, response.json()["detail"]) == (413, "REQUEST_TOO_LARGE")
    assert response.headers["content-type"] == PROBLEM


def test_unexpected_error_hides_the_cause(client: TestClient) -> None:
    response = client.get("/__test/boom/demo-optimo")

    assert response.status_code == 500
    assert response.headers["content-type"] == PROBLEM
    assert response.json()["detail"] == "INTERNAL_ERROR"
    assert "stack detail" not in response.text
    assert "Traceback" not in response.text


def test_request_id_is_echoed_or_generated(client: TestClient) -> None:
    echoed = client.get("/health", headers={"X-Request-ID": "web-123.abc"})
    generated = client.get("/health")
    replaced = client.get("/health", headers={"X-Request-ID": "bad id\nforged=1"})

    assert echoed.headers["x-request-id"] == "web-123.abc"
    assert len(generated.headers["x-request-id"]) == 36
    assert replaced.headers["x-request-id"] != "bad id\nforged=1"


def test_access_log_is_json_without_ids_or_bodies(
    client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.INFO, logger="dailyfitness.access"):
        client.get(
            "/__test/boom/demo-optimo?token=SECRET",
            headers={"X-LLM-API-Key": "sk-SECRET", "X-Request-ID": "rid-1"},
        )
        client.post("/__test/body", json={"secret_note": "PRIVATE-TEXT"})

    lines = [json.loads(r.getMessage()) for r in caplog.records if r.name == "dailyfitness.access"]
    assert [(line["request_id"], line["route"], line["status"]) for line in lines][0] == (
        "rid-1",
        "/__test/boom/{user_id}",
        500,
    )
    assert set(lines[0]) == {"event", "request_id", "method", "route", "status", "duration_ms"}
    text = " ".join(r.getMessage() for r in caplog.records)
    for forbidden in ("demo-optimo", "SECRET", "PRIVATE-TEXT", "testclient"):
        assert forbidden not in text


def test_ready_is_503_without_a_database(client: TestClient) -> None:
    with client:
        response = client.get("/ready")

    assert response.status_code == 503
    assert response.json()["detail"] == "DATABASE_UNAVAILABLE"
    assert response.headers["cache-control"] == "no-store"


def test_errors_keep_the_security_headers(client: TestClient) -> None:
    response = client.get("/nope")

    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["referrer-policy"] == "no-referrer"
    assert response.headers["cache-control"] == "no-store"


def test_cors_exposes_the_request_id_to_the_web_app(client: TestClient) -> None:
    response = client.get("/health", headers={"Origin": ORIGIN})

    assert response.headers["access-control-expose-headers"] == "X-Request-ID, Retry-After"


def test_cors_preflight_rejects_unlisted_origins_and_headers(client: TestClient) -> None:
    def preflight(origin: str, headers: str) -> int:
        return client.options(
            "/api/v1/users",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": headers,
            },
        ).status_code

    assert preflight(ORIGIN, "Content-Type, X-Request-ID") == 200
    assert preflight("https://evil.test", "Content-Type") == 400
    assert preflight(ORIGIN, "Authorization") == 400


def test_cors_without_configured_origins_allows_none() -> None:
    client = TestClient(create_app(Settings(cors_allowed_origins="")))

    response = client.get("/health", headers={"Origin": ORIGIN})

    assert "access-control-allow-origin" not in response.headers


def test_a_chunked_body_without_content_length_is_refused(client: TestClient) -> None:
    def chunks() -> Iterator[bytes]:
        yield b'{"secret_note": "x"}'

    response = client.post("/__test/body", content=chunks())

    assert (response.status_code, response.json()["detail"]) == (411, "LENGTH_REQUIRED")
    assert response.headers["content-type"] == PROBLEM


def test_a_declared_chunked_encoding_is_refused_even_with_content_length(
    client: TestClient,
) -> None:
    response = client.post("/__test/body", content=b"{}", headers={"Transfer-Encoding": "chunked"})

    assert response.status_code == 411


def test_get_needs_no_content_length(client: TestClient) -> None:
    assert client.get("/health").status_code == 200
