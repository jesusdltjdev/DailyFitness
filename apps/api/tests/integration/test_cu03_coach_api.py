"""CU-03 over HTTP and the snapshot script, on the demo seed and a fake LLM.

Runs as dailyfitness_app, so RLS and demo immutability apply. When the corpus is empty
(CI) it is ingested once with the hash embedder; an ingested local corpus is left alone.
"""

import logging
from collections.abc import Iterator
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import errors

import app.api.coach as coach_api
import scripts.generate_demo_snapshots as snapshots
from app.agent.contracts import DailyPrescription
from app.agent.llm import LLMError, build_llm_client
from app.db.prescriptions import fetch_latest_prescription, upsert_prescription
from app.db.session import bind_rls_context
from scripts.ingest_knowledge import ingest, load_chunks, load_templates
from tests.fakes import FakeLLM
from tests.integration.test_cu01_demo_metrics import OWNER_URL, SEED, app_role_url, client_for
from tests.integration.test_knowledge_ingest import fake_embed

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

SECRET = "sk-integration-secret"
HEADERS = {"X-LLM-Provider": "gemini", "X-LLM-API-Key": SECRET}


@pytest.fixture(scope="module", autouse=True)
def seeded() -> None:
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))
        if connection.execute("SELECT count(*) FROM knowledge_chunks").fetchone()[0] == 0:
            ingest(connection, load_chunks(), load_templates(), fake_embed)


@pytest.fixture
def fake_llm(monkeypatch: pytest.MonkeyPatch) -> FakeLLM:
    """Keeps the real allowlist check, swaps only the network client."""
    llm = FakeLLM()

    def build(provider: Any, api_key: str, settings: Any) -> FakeLLM:
        build_llm_client(provider, api_key, settings)
        return llm

    monkeypatch.setattr(coach_api, "build_llm_client", build)
    return llm


@pytest.fixture
def client() -> Iterator[TestClient]:
    with client_for(app_env="production", enable_live_coach=True) as test_client:
        yield test_client


def stored_rows() -> int:
    with psycopg.connect(OWNER_URL) as connection:
        return connection.execute("SELECT count(*) FROM daily_prescriptions").fetchone()[0]


def test_demo_live_run_is_guarded_grounded_and_ephemeral(
    client: TestClient, fake_llm: FakeLLM, caplog: pytest.LogCaptureFixture
) -> None:
    before = stored_rows()
    with caplog.at_level(logging.DEBUG):
        response = client.post(
            "/api/v1/coach/prescribe", json={"user_id": "demo-fatiga"}, headers=HEADERS
        )

    assert response.status_code == 200, response.text
    prescription = DailyPrescription.model_validate(response.json())
    assert prescription.decision_status in ("rest", "active_recovery")
    assert {"VETO_Z4_Z5", "OVERLOAD_SPIKE"} <= set(prescription.safety_flags)
    assert prescription.source_mode == "live_byok"
    assert stored_rows() == before
    assert SECRET not in caplog.text and SECRET not in response.text
    assert "demo-fatiga" not in fake_llm.prompts[0]


def test_total_rest_live_run_is_an_empty_session_without_writes(
    client: TestClient, fake_llm: FakeLLM
) -> None:
    """CU-05 under RF-14: no steps, no exercises, the rest budget and 0 writes."""
    before = stored_rows()
    response = client.post(
        "/api/v1/coach/prescribe",
        json={"user_id": "demo-optimo", "plan_variant": "total_rest"},
        headers=HEADERS,
    )
    rest = DailyPrescription.model_validate(response.json())
    planned = client.post(
        "/api/v1/coach/prescribe", json={"user_id": "demo-optimo"}, headers=HEADERS
    ).json()

    session = rest.training_session
    assert (session.session_kind, session.parts, session.duration_min) == ("rest", [], 0)
    assert not session.run_segments and not session.strength_exercises
    assert rest.nutrition_snapshot.kcal_today < planned["nutrition_snapshot"]["kcal_today"]
    assert stored_rows() == before


def test_optimal_profile_keeps_its_quality_session(client: TestClient, fake_llm: FakeLLM) -> None:
    response = client.post(
        "/api/v1/coach/prescribe", json={"user_id": "demo-optimo"}, headers=HEADERS
    )
    body = response.json()
    assert body["decision_status"] == "maintain_plan"
    assert {block["zone"] for block in body["workout_blocks"]} >= {"Z4"}
    assert body["template_keys"] == ["optimal_quality_running"]
    work = body["training_session"]["run_segments"][1]
    assert work["repeat_count"] > 1 and work["steps"][0]["zone"] == "Z4"
    assert all(step["hr_min_bpm"] < step["hr_max_bpm"] for step in work["steps"])


@pytest.mark.parametrize(
    ("payload", "headers", "status", "detail"),
    [
        ({"user_id": "demo-optimo", "note": "texto"}, HEADERS, 422, None),
        (
            {"user_id": "demo-optimo"},
            {"X-LLM-Provider": "local_openai_compatible"},
            400,
            "LLM_PROVIDER_NOT_ALLOWED",
        ),
        ({"user_id": "demo-optimo"}, {"X-LLM-Provider": "openai"}, 400, "LLM_API_KEY_REQUIRED"),
        ({"user_id": "personal-garmin"}, HEADERS, 404, "PROFILE_NOT_FOUND"),
    ],
)
def test_prescribe_rejects_bad_requests(
    client: TestClient,
    fake_llm: FakeLLM,
    payload: dict[str, str],
    headers: dict[str, str],
    status: int,
    detail: str | None,
) -> None:
    response = client.post("/api/v1/coach/prescribe", json=payload, headers=headers)
    assert response.status_code == status
    assert detail is None or response.json()["detail"] == detail
    assert SECRET not in response.text


def test_provider_failure_is_a_502_without_the_key(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(_: str) -> str:
        raise LLMError("LLM_HTTP_401")

    monkeypatch.setattr(coach_api, "build_llm_client", lambda *_: FakeLLM(fail))
    response = client.post(
        "/api/v1/coach/prescribe", json={"user_id": "demo-doble"}, headers=HEADERS
    )
    assert response.status_code == 502
    assert response.json() == {"detail": "LLM_HTTP_401"}


def test_personal_profile_can_store_live_runs_and_demos_cannot(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    prescription = generated(monkeypatch)["demo-optimo/planned_workout"]
    with psycopg.connect(app_role_url()) as conn:
        bind_rls_context(conn, user_id="personal-garmin", enable_personal_profile=True)
        upsert_prescription(conn, "personal-garmin", prescription)
        stored = fetch_latest_prescription(conn, "personal-garmin", "planned_workout")
        conn.rollback()
        bind_rls_context(conn, user_id="demo-optimo", enable_personal_profile=False)
        with pytest.raises(errors.InsufficientPrivilege):
            upsert_prescription(conn, "demo-optimo", prescription)
    assert stored == prescription


def generated(monkeypatch: pytest.MonkeyPatch) -> dict[str, DailyPrescription]:
    """Runs the snapshot script with the fake LLM and loads its SQL, then rolls back."""
    monkeypatch.setattr(snapshots, "build_llm_client", lambda *_: FakeLLM())
    with psycopg.connect(OWNER_URL) as conn:
        sql = snapshots.generate(conn, snapshots.Settings(app_env="local"), "gemini", "k")
        conn.rollback()
        conn.execute(sql.replace("BEGIN;", "").replace("COMMIT;", ""))
        found = {
            f"{user_id}/{variant}": fetch_latest_prescription(conn, user_id, variant)
            for user_id in snapshots.DEMOS
            for variant in snapshots.VARIANTS
        }
        conn.rollback()
    return found


def test_snapshot_script_covers_every_demo_and_variant(monkeypatch: pytest.MonkeyPatch) -> None:
    found = generated(monkeypatch)
    assert all(found.values()), found
    assert all(p.source_mode == "precalculated" for p in found.values())
    # Today is planned by the month plan; under the HRV veto nothing above Z1 is served.
    fatigue = found["demo-fatiga/planned_workout"]
    assert fatigue.decision_status in ("rest", "active_recovery")
    assert fatigue.max_allowed_zone in ("REST", "Z1")
    assert found["demo-optimo/total_rest"].nutrition_snapshot.kcal_today < (
        found["demo-optimo/planned_workout"].nutrition_snapshot.kcal_today
    )


@pytest.mark.parametrize(
    ("path", "status"),
    [
        ("/api/v1/users/personal-garmin/prescription", 404),
        ("/api/v1/users/demo-optimo/prescription?plan_variant=other", 422),
    ],
)
def test_prescription_reads_respect_visibility_and_variants(
    client: TestClient, path: str, status: int
) -> None:
    assert client.get(path).status_code == status
