"""RF-14 4-week plan over HTTP and RLS, on the committed demo seed and snapshots.

Runs as dailyfitness_app, so RLS and demo immutability apply.
"""

from collections.abc import Iterator

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import errors

from app.agent.contracts import TrainingPlan
from app.db.history import fetch_history
from app.db.session import bind_rls_context
from app.db.training_plans import fetch_latest_training_plan, upsert_training_plan
from app.domain.plan_rules import LEVEL_RULES, spacing_violations
from app.services.dashboard import build_coach_context
from scripts.generate_demo_snapshots import DEMOS, OUTPUT
from tests.integration.test_cu01_demo_metrics import OWNER_URL, SEED, app_role_url, client_for

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")
HEADERS = {"X-LLM-Provider": "gemini", "X-LLM-API-Key": "sk-plan-secret"}


@pytest.fixture(scope="module", autouse=True)
def seeded() -> None:
    """The committed seed and snapshots are idempotent UPSERTs of demo rows."""
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))
        connection.execute(OUTPUT.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with client_for(app_env="production") as test_client:
        yield test_client


@pytest.mark.parametrize("user_id", DEMOS)
def test_demo_month_has_28_days_inside_the_spacing_rules(client: TestClient, user_id: str) -> None:
    response = client.get(f"/api/v1/users/{user_id}/training-plan")
    assert response.status_code == 200, response.text
    plan = TrainingPlan.model_validate(response.json())
    days = [day for week in plan.weeks for day in week.days]

    assert plan.source_mode == "precalculated" and plan.start_date.weekday() == 0
    assert len(days) == 28 and all(day.session_kind for day in days)
    assert [day.plan_date for day in days] == sorted({day.plan_date for day in days})
    assert spacing_violations([d.session_kind for d in days], [d.from_history for d in days]) == []
    # The skeleton follows the periodization: a deload week, or a first block that still
    # builds flat (demo-doble: 6 build weeks before its first deload).
    focus = [week.focus for week in plan.weeks]
    assert plan.citations
    assert "deload" in focus or max(week.volume_factor for week in plan.weeks) <= 1.0


def test_the_beginner_demo_follows_the_beginner_volume_curve(client: TestClient) -> None:
    """F-003: the stored plan of demo-inicio uses 1.0 / 1.0 / 1.05 / 0.7 (doc 10 §4.1)."""
    response = client.get("/api/v1/users/demo-inicio/training-plan")
    assert response.status_code == 200, response.text
    plan = TrainingPlan.model_validate(response.json())

    assert tuple(week.volume_factor for week in plan.weeks) == LEVEL_RULES["beginner"].week_factors


@pytest.mark.parametrize("user_id", DEMOS)
def test_the_plan_is_the_planned_session_of_the_coach(user_id: str) -> None:
    with psycopg.connect(app_role_url()) as conn:
        bind_rls_context(conn, user_id=user_id, enable_personal_profile=False)
        history = fetch_history(conn, user_id)
        plan = fetch_latest_training_plan(conn, user_id)
    assert history is not None and plan is not None
    context = build_coach_context(history, "planned_workout")
    today = next(d for w in plan.weeks for d in w.days if d.plan_date == context.as_of)
    assert context.planned.kind == today.session_kind


def test_plan_reads_respect_visibility(client: TestClient) -> None:
    assert client.get("/api/v1/users/personal-garmin/training-plan").status_code == 404


def test_demo_plans_are_read_only() -> None:
    with psycopg.connect(app_role_url()) as conn:
        bind_rls_context(conn, user_id="demo-optimo", enable_personal_profile=False)
        plan = fetch_latest_training_plan(conn, "demo-optimo")
        assert plan is not None
        with pytest.raises(errors.InsufficientPrivilege):
            upsert_training_plan(conn, "demo-optimo", plan)


def test_personal_profile_can_store_its_plan() -> None:
    with psycopg.connect(app_role_url()) as conn:
        bind_rls_context(conn, user_id="demo-doble", enable_personal_profile=False)
        plan = fetch_latest_training_plan(conn, "demo-doble")
        conn.rollback()
        assert plan is not None
        bind_rls_context(conn, user_id="personal-garmin", enable_personal_profile=True)
        live = plan.model_copy(update={"source_mode": "live_byok"})
        upsert_training_plan(conn, "personal-garmin", live)
        assert fetch_latest_training_plan(conn, "personal-garmin") == live
        conn.rollback()


def test_generating_a_demo_plan_is_refused(client: TestClient) -> None:
    with client_for(app_env="local") as local:
        response = local.post(
            "/api/v1/training-plan/generate", json={"user_id": "demo-optimo"}, headers=HEADERS
        )
    assert response.status_code == 403
    assert response.json()["detail"] == "DEMO_PLAN_READ_ONLY"
    assert (
        client.post(
            "/api/v1/training-plan/generate", json={"user_id": "demo-optimo"}, headers=HEADERS
        ).status_code
        == 403
    )  # live is off outside local


def test_generating_for_an_unknown_profile_is_404_before_any_provider_call() -> None:
    with client_for(app_env="local") as local:
        response = local.post(
            "/api/v1/training-plan/generate", json={"user_id": "no-such-user"}, headers=HEADERS
        )
    assert response.status_code == 404
    assert response.json()["detail"] == "PROFILE_NOT_FOUND"
