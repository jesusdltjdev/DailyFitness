"""Privacy sweep: as deployed, the personal profile cannot be reached on any route.

`personal-garmin` holds canary rows here. Every route that takes a user id (in the path or in
the body) is requested for it and for an id that does not exist: both answers must be the
same and must not contain the canary. Routes come from the app's own OpenAPI schema, so a new
route is swept automatically; one that needs a sample the sweep does not have fails loudly.
"""

import os
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.api import strength as strength_api
from app.config import Settings
from app.main import create_app

OWNER_URL = os.environ.get("DATABASE_OWNER_URL")
if not OWNER_URL and os.environ.get("CI"):
    raise RuntimeError("DATABASE_OWNER_URL is required in CI")
pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

DB = Path(__file__).resolve().parents[2] / "db"
# Base rows, then the demo plans and prescriptions the canary copies (both idempotent).
SEEDS = [DB / "seed_base.sql", DB / "seed_demo_prescriptions.sql"]
PERSONAL = "personal-garmin"
UNKNOWN = "privacy-nobody"
MARKER = "PRIVACY-CANARY"
CANARY_DATE = "2099-01-04"
FIXED_NOW = datetime(2026, 3, 15, 12, 0, tzinfo=UTC)
CANARY_RUN = UUID("00000000-0000-4000-8000-00000000c0de")
SESSION_ID = "00000000-0000-4000-8000-00000000beef"
LOGGED_SET = {"exercise_id": "bench_press", "weight_kg": 60.0, "reps": 8}
# A request body for each schema that carries a user id or sits under one.
BODIES: dict[str, dict[str, Any]] = {
    "PrescribeRequest": {"user_id": "{user_id}"},
    "RecalculateRequest": {"user_id": "{user_id}", "plan_variant": "total_rest"},
    "StrengthSessionRequest": {
        "session_id": SESSION_ID,
        "started_at": "2020-01-04T10:00:00+00:00",
        "duration_min": 30,
        "srpe": 6,
        "sets": [LOGGED_SET],
    },
    "SessionSummaryRequest": {"sets": [LOGGED_SET]},
    "SetLevelRequest": {"level": "beginner"},
    "RateSessionRequest": {"srpe": 6},
    "RoutineRequest": {
        "exercises": [{"exercise_id": "bench_press", "sets": [{"weight_kg": 60, "reps": 8}]}]
    },
    "RoutineOrderRequest": {"routine_ids": [SESSION_ID]},
    "RunIntervalRequest": {"is_interval": True},
    "GoalRequest": {"goal_delta_kcal": -300},
    "WeightEntryRequest": {"measured_on": date.today().isoformat(), "weight_kg": 61.0},
    "TrainingGoalRequest": {
        "goal": "10k",
        "race_date": (date.today() + timedelta(days=90)).isoformat(),
        "weekdays": ["tuesday", "sunday"],
        "long_run_day": "sunday",
        "gym": True,
    },
    "ProfileUpdate": {
        "age_years": 40,
        "sex": "female",
        "weight_kg": 61.0,
        "measured_on": date.today().isoformat(),
        "height_cm": 165,
        "hr_max": None,
        "hr_rest": None,
        "target_sleep_hours": 8,
        "protein_g_per_kg": 1.8,
        "neat_factor": 1.25,
        "preferred_hrv_metric": "rmssd",
    },
}
PATH_SAMPLES = {
    "run_id": str(CANARY_RUN),
    "workout_id": str(CANARY_RUN),
    "discipline": "running",
    "routine_id": str(CANARY_RUN),
}
# Live routes check the key's presence before the profile; this one is invented.
LIVE_HEADERS = {"X-LLM-Provider": "gemini", "X-LLM-API-Key": "invented-privacy-key"}

CANARY_ROWS = """
INSERT INTO workouts (
    id, user_id, workout_date, started_at, discipline, duration_min, srpe, post_session_rating,
    estimated_kcal, distance_m, hr_avg_bpm, hr_max_bpm, is_interval, primary_zone, speed_cv,
    zone_minutes, half_splits, source_device, external_activity_id, run_detail)
SELECT %(run)s, %(user)s, %(day)s, %(day)s::date + time '07:00', discipline, duration_min, srpe,
    post_session_rating, estimated_kcal, distance_m, hr_avg_bpm, hr_max_bpm, is_interval,
    primary_zone, speed_cv, zone_minutes, half_splits, %(marker)s, %(marker)s, run_detail
FROM workouts WHERE user_id = 'demo-optimo' AND discipline = 'running'
ORDER BY workout_date DESC LIMIT 1;

INSERT INTO strength_sets (
    workout_id, user_id, set_order, exercise_id, primary_group, weight_kg, reps)
VALUES (%(run)s, %(user)s, 1, 'bench_press', 'pecho_hombro', 61.5, 7);

INSERT INTO daily_biometrics (
    user_id, metric_date, sleep_hours, sleep_efficiency_pct, hrv_ms, hrv_metric_type,
    hr_rest_bpm, source_device)
SELECT %(user)s, %(day)s, 7.1, 88, 61, preferred_hrv_metric, 47, %(marker)s
FROM users WHERE user_id = %(user)s;

INSERT INTO daily_nutrition_logs (
    user_id, log_date, intake_kcal, protein_g, carbs_g, fat_g, source_device)
VALUES (%(user)s, %(day)s, 2400, 150, 280, 70, %(marker)s);

INSERT INTO daily_prescriptions (
    user_id, prescription_date, plan_variant, source_mode, decision_status, discipline,
    session_title, duration_min, target_intensity, max_allowed_zone, safety_flags,
    workout_blocks, nutrition_snapshot, physiology_snapshot, citations, coach_rationale,
    llm_provider, llm_model, template_keys, training_session)
SELECT %(user)s, %(day)s, plan_variant, 'live_byok', decision_status, discipline, %(marker)s,
    duration_min, target_intensity, max_allowed_zone, safety_flags, workout_blocks,
    nutrition_snapshot, physiology_snapshot, citations, coach_rationale, llm_provider,
    %(marker)s, template_keys, training_session
FROM daily_prescriptions WHERE user_id = 'demo-optimo' LIMIT 1;

INSERT INTO training_plans (
    user_id, start_date, source_mode, weeks, citations, template_keys, llm_provider, llm_model)
SELECT %(user)s, date_trunc('week', %(day)s::date)::date, 'live_byok', weeks, citations,
    template_keys, llm_provider, %(marker)s
FROM training_plans WHERE user_id = 'demo-optimo' LIMIT 1;

INSERT INTO weight_logs (user_id, measured_on, weight_kg) VALUES (%(user)s, %(day)s, 61.5);

INSERT INTO gym_routines (id, user_id, position, name, is_fixed_name, exercises)
SELECT %(run)s, %(user)s, 10, %(marker)s, false, exercises
FROM gym_routines WHERE user_id = 'demo-optimo' LIMIT 1;
"""

REMOVE_CANARY = """
DELETE FROM workouts WHERE user_id = %(user)s AND id = %(run)s;
-- Only written if the sweep ever fails open.
DELETE FROM workouts WHERE user_id = %(user)s AND external_activity_id = %(logged)s;
DELETE FROM daily_biometrics WHERE user_id = %(user)s AND source_device = %(marker)s;
DELETE FROM daily_nutrition_logs WHERE user_id = %(user)s AND source_device = %(marker)s;
DELETE FROM daily_prescriptions WHERE user_id = %(user)s AND session_title = %(marker)s;
DELETE FROM training_plans WHERE user_id = %(user)s AND llm_model = %(marker)s;
DELETE FROM weight_logs WHERE user_id = %(user)s AND measured_on = %(day)s;
DELETE FROM gym_routines WHERE user_id = %(user)s AND id = %(run)s;
"""

CANARY_PARAMS = {
    "user": PERSONAL,
    "run": CANARY_RUN,
    "day": CANARY_DATE,
    "marker": MARKER,
    "logged": f"app:{SESSION_ID}",
}

# As deployed (only APP_ENV), and with every flag switched on by mistake in production.
DEPLOYMENTS = {
    "deployed-defaults": {"app_env": "production"},
    "production-flags-on": {
        "app_env": "production",
        "enable_personal_profile": True,
        "enable_live_coach": True,
    },
}


def run_script(connection: psycopg.Connection, script: str) -> None:
    """Parameters need one statement per call."""
    for statement in script.split(";\n"):
        if statement.strip():
            connection.execute(statement, CANARY_PARAMS)


def app_role_url() -> str:
    """Owner credentials, but every session drops to dailyfitness_app so RLS applies."""
    separator = "&" if "?" in OWNER_URL else "?"
    return f"{OWNER_URL}{separator}options=-c%20role%3Ddailyfitness_app"


@pytest.fixture(scope="module", autouse=True)
def canary_rows() -> Iterator[None]:
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        for seed in SEEDS:
            connection.execute(seed.read_text(encoding="utf-8"))
        run_script(connection, REMOVE_CANARY)
        run_script(connection, CANARY_ROWS)
    yield
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        run_script(connection, REMOVE_CANARY)


@pytest.fixture(scope="module", params=sorted(DEPLOYMENTS))
def client(request: pytest.FixtureRequest) -> Iterator[TestClient]:
    class FrozenDateTime(datetime):
        @classmethod
        def now(cls, tz=None) -> datetime:
            return FIXED_NOW if tz is None else FIXED_NOW.astimezone(tz)

    monkeypatch = pytest.MonkeyPatch()
    monkeypatch.setattr(strength_api, "datetime", FrozenDateTime)
    settings = Settings(database_url=app_role_url(), **DEPLOYMENTS[request.param])
    try:
        with TestClient(create_app(settings)) as test_client:
            yield test_client
    finally:
        monkeypatch.undo()


def body_schema_name(operation: dict[str, Any]) -> str | None:
    schema = operation.get("requestBody", {}).get("content", {}).get("application/json", {})
    ref = schema.get("schema", {}).get("$ref", "")
    return ref.rsplit("/", 1)[-1] or None


def fill(value: Any, user_id: str) -> Any:
    if isinstance(value, dict):
        return {key: fill(item, user_id) for key, item in value.items()}
    if isinstance(value, list):
        return [fill(item, user_id) for item in value]
    return value.replace("{user_id}", user_id) if isinstance(value, str) else value


def user_routes(client: TestClient) -> list[tuple[str, str, dict[str, Any]]]:
    schema = client.app.openapi()
    routes = []
    for path, operations in schema["paths"].items():
        for method, operation in operations.items():
            body = body_schema_name(operation)
            body_has_user = body is not None and "user_id" in (
                schema["components"]["schemas"][body].get("properties", {})
            )
            if "{user_id}" in path or body_has_user:
                routes.append((method, path, operation))
    return routes


def request_as(
    client: TestClient, method: str, path: str, operation: dict[str, Any], user_id: str
) -> tuple[int, str]:
    url = path.replace("{user_id}", user_id)
    for parameter in operation.get("parameters", []):
        name, place = parameter["name"], parameter["in"]
        if place == "path" and name != "user_id":
            assert name in PATH_SAMPLES, f"add a sample for path parameter {name} of {path}"
            url = url.replace(f"{{{name}}}", PATH_SAMPLES[name])
        if place == "query" and parameter.get("required"):
            pytest.fail(f"add a sample for required query parameter {name} of {path}")
    body = body_schema_name(operation)
    if body is not None:
        assert body in BODIES, f"add a sample body for {body} ({method.upper()} {path})"
    response = client.request(
        method,
        url,
        json=fill(BODIES[body], user_id) if body else None,
        headers={**LIVE_HEADERS, "X-Request-ID": "sweep"},  # same id, so bodies compare
    )
    return response.status_code, response.text.replace(user_id, "<user>")


def test_the_sweep_reaches_every_user_route(client: TestClient) -> None:
    operations = {operation["operationId"] for _, _, operation in user_routes(client)}

    assert {"getDashboard", "getHistory", "getProgression", "getTrainingPlan", "getRun"} <= (
        operations
    )
    assert {"prescribeLive", "generateTrainingPlan", "logStrengthSession"} <= operations
    assert {"getWeightLog", "logWeight", "setGoal", "updateProfile"} <= operations
    assert {"listRoutines", "createRoutine", "startRoutine", "deleteRoutine"} <= operations
    assert "syncGarmin" not in operations


def test_personal_profile_answers_exactly_like_an_unknown_one(client: TestClient) -> None:
    for method, path, operation in user_routes(client):
        personal = request_as(client, method, path, operation, PERSONAL)
        unknown = request_as(client, method, path, operation, UNKNOWN)

        assert personal == unknown, f"{method.upper()} {path}"
        assert personal[0] >= 400 or personal[1] == '{"runs":[]}', f"{method.upper()} {path}"
        assert MARKER not in personal[1]
        assert str(CANARY_RUN) not in personal[1]


def test_profile_list_does_not_reveal_the_personal_profile(client: TestClient) -> None:
    body = client.get("/api/v1/users").text

    assert PERSONAL not in body
    assert MARKER not in body


def test_canary_rows_are_really_there() -> None:
    """Guards the sweep itself: it must hide rows that exist, not rows that were never written."""
    tables = ["workouts", "strength_sets", "daily_biometrics", "daily_nutrition_logs"]
    tables += ["daily_prescriptions", "training_plans", "weight_logs", "gym_routines"]
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        counts = {
            table: connection.execute(
                f"SELECT count(*) FROM {table} WHERE user_id = %s", (PERSONAL,)
            ).fetchone()[0]
            for table in tables
        }

    assert all(counts.values()), counts
