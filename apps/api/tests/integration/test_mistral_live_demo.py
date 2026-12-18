"""Server-side Mistral demo runs over HTTP, with a fake transport (no network, no key).

Demo profiles only, nothing written, the key never echoed, and any failure or spent budget
serves the stored snapshot instead.
"""

import logging
from collections.abc import Iterator
from typing import Any

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient

import app.api.coach as coach_api
from app.agent.contracts import DailyPrescription
from app.agent.llm import build_live_client
from tests.integration.test_cu01_demo_metrics import OWNER_URL, client_for
from tests.integration.test_cu03_coach_api import seeded, stored_rows  # noqa: F401
from tests.unit.test_live_budget_store import DownStore
from tests.unit.test_mistral_provider import Recorder

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

SECRET = "mistral-integration-secret"
URL = "/api/v1/coach/prescribe-demo"


@pytest.fixture
def mistral(monkeypatch: pytest.MonkeyPatch) -> Recorder:
    """Keeps the real kill-switch check, swaps only the network transport."""
    recorder = Recorder()

    def build(settings: Any) -> Any:
        return build_live_client(settings, httpx.MockTransport(recorder))

    monkeypatch.setattr(coach_api, "build_live_client", build)
    return recorder


def live_client(**settings: Any) -> TestClient:
    """As on Vercel: the client IP comes from x-real-ip (trusted proxy headers)."""
    options: dict[str, Any] = {"trust_proxy_headers": True, **settings}
    return client_for(
        app_env="production", enable_live_demo=True, mistral_api_key=SECRET, **options
    )


@pytest.fixture(autouse=True)
def empty_shared_budget() -> None:
    """The daily budget lives in the database now: each test starts with it unspent."""
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute("DELETE FROM live_budget_usage")


@pytest.fixture
def client() -> Iterator[TestClient]:
    with live_client() as test_client:
        yield test_client


def post(client: TestClient, user_id: str = "demo-fatiga", **headers: str) -> httpx.Response:
    return client.post(URL, json={"user_id": user_id}, headers=headers)


def test_live_demo_run_is_grounded_ephemeral_and_keyless(
    client: TestClient, mistral: Recorder, caplog: pytest.LogCaptureFixture
) -> None:
    before = stored_rows()
    with caplog.at_level(logging.DEBUG):
        response = post(client)

    assert response.status_code == 200, response.text
    prescription = DailyPrescription.model_validate(response.json())
    assert prescription.source_mode == "live_server"
    assert prescription.llm_provider == "mistral"
    assert prescription.citations and prescription.ai_disclaimer
    assert len(mistral.requests) >= 1
    assert "demo-fatiga" not in mistral.requests[0].content.decode()
    assert stored_rows() == before
    assert SECRET not in caplog.text and SECRET not in response.text


def test_switched_off_serves_the_snapshot_without_calling_mistral(mistral: Recorder) -> None:
    with client_for(app_env="production", mistral_api_key=SECRET) as client:
        response = post(client)

    assert response.status_code == 200
    assert response.json()["source_mode"] == "precalculated"
    assert mistral.requests == []


def test_a_provider_failure_falls_back_to_the_snapshot(
    client: TestClient, mistral: Recorder
) -> None:
    mistral.failures = [httpx.Response(500), httpx.Response(500)]

    response = post(client)

    assert response.status_code == 200
    assert response.json()["source_mode"] == "precalculated"


def test_spent_budget_serves_the_snapshot(mistral: Recorder) -> None:
    with live_client(live_daily_budget=8, live_daily_budget_per_ip=4) as client:
        first = post(client, **{"x-real-ip": "203.0.113.7"})
        second = post(client, **{"x-real-ip": "203.0.113.7"})
        other = post(client, **{"x-real-ip": "203.0.113.8"})

    assert first.json()["source_mode"] == "live_server"
    assert second.json()["source_mode"] == "precalculated"
    assert other.json()["source_mode"] == "live_server"


def test_only_demo_profiles_are_served(client: TestClient, mistral: Recorder) -> None:
    with psycopg.connect(OWNER_URL) as connection:
        hidden = connection.execute(
            "SELECT user_id FROM users WHERE NOT is_demo LIMIT 1"
        ).fetchone()
    for user_id in ["no-such-user", *(hidden or [])]:
        assert post(client, user_id).status_code == 404
    assert mistral.requests == []


@pytest.mark.parametrize(
    "failure", [httpx.Response(402), httpx.Response(429), httpx.ReadTimeout("slow")]
)
def test_provider_errors_log_the_code_not_the_key(
    client: TestClient,
    mistral: Recorder,
    caplog: pytest.LogCaptureFixture,
    failure: httpx.Response | Exception,
) -> None:
    mistral.failures = [failure, failure]
    with caplog.at_level(logging.WARNING):
        response = post(client)

    assert response.status_code == 200
    assert response.json()["source_mode"] == "precalculated"
    assert "LLMError" in caplog.text and SECRET not in caplog.text


def test_any_unexpected_exception_still_serves_the_snapshot(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def boom(*_: Any, **__: Any) -> Any:
        raise UnicodeEncodeError("ascii", "\ufeff", 0, 1, "bad header")

    monkeypatch.setattr(coach_api, "build_live_client", boom)

    response = post(client)

    assert response.status_code == 200
    assert response.json()["source_mode"] == "precalculated"


def test_tpm_burst_serves_snapshots_without_calling_the_provider(mistral: Recorder) -> None:
    with live_client(live_tpm_limit=8000) as client:
        first = post(client, **{"x-real-ip": "203.0.113.20"})
        calls_after_first = len(mistral.requests)
        others = [post(client, **{"x-real-ip": f"203.0.113.{n}"}) for n in (21, 22)]

    assert first.json()["source_mode"] == "live_server"
    assert [r.json()["source_mode"] for r in others] == ["precalculated"] * 2
    assert len(mistral.requests) == calls_after_first


def test_tpm_off_by_default_lets_every_request_try_live(mistral: Recorder) -> None:
    with live_client() as client:
        modes = [
            post(client, **{"x-real-ip": f"203.0.113.{n}"}).json()["source_mode"] for n in (30, 31)
        ]
    assert modes == ["live_server"] * 2


def test_a_long_429_falls_back_once_and_blocks_the_next_run(
    mistral: Recorder, caplog: pytest.LogCaptureFixture
) -> None:
    message = "TPM: Limit 8000, Used 4080, Requested 5490. Please try again in 30s"
    body = {"error": {"type": "tokens", "code": "rate_limit_exceeded", "message": message}}
    mistral.failures = [httpx.Response(429, json=body)]

    with live_client(live_tpm_limit=8000) as client, caplog.at_level(logging.WARNING):
        first = post(client, **{"x-real-ip": "203.0.113.40"})
        calls = len(mistral.requests)
        second = post(client, **{"x-real-ip": "203.0.113.41"})

    assert calls == 1  # no retry for a 30 s wait
    assert first.json()["source_mode"] == second.json()["source_mode"] == "precalculated"
    assert len(mistral.requests) == 1
    assert "live_fallback reason=provider_429" in caplog.text
    assert "live_fallback reason=tpm_wait" in caplog.text
    assert SECRET not in caplog.text


def test_the_unused_calls_are_refunded(mistral: Recorder) -> None:
    with live_client(live_daily_budget=6, live_daily_budget_per_ip=6) as client:
        runs = [post(client, **{"x-real-ip": "203.0.113.50"}) for _ in range(3)]

    # 6 calls: the 2nd run still fits only because the 1st gave back its 3 unused units.
    assert [r.json()["source_mode"] for r in runs[:2]] == ["live_server"] * 2


def test_a_down_budget_store_serves_the_snapshot_without_calling_the_provider(
    client: TestClient, mistral: Recorder, caplog: pytest.LogCaptureFixture
) -> None:
    """Audit A-1: fail closed; the snapshot is still served, never a 5xx."""
    client.app.state.live_budget.store = DownStore()  # type: ignore[attr-defined]
    with caplog.at_level(logging.WARNING):
        response = post(client)

    assert response.status_code == 200
    assert response.json()["source_mode"] == "precalculated"
    assert mistral.requests == []
    assert "live_fallback reason=budget_store_down" in caplog.text


def test_untrusted_ip_headers_cannot_buy_a_fresh_per_ip_budget(mistral: Recorder) -> None:
    """Audit A-7: off Vercel, a forged x-real-ip must not count as another client."""
    with live_client(
        live_daily_budget=8, live_daily_budget_per_ip=4, trust_proxy_headers=False
    ) as client:
        first = post(client, **{"x-real-ip": "203.0.113.60"})
        forged = post(client, **{"x-real-ip": "203.0.113.61"})

    assert first.json()["source_mode"] == "live_server"
    assert forged.json()["source_mode"] == "precalculated"
