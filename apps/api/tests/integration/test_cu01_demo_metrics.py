"""CU-01: the dashboard endpoint over the demo seed, running as the least-privilege role.

KPI targets come from docs/core/02-REQUIREMENTS_AND_USE_CASES.md section 4.
"""

import os
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

OWNER_URL = os.environ.get("DATABASE_OWNER_URL")
if not OWNER_URL and os.environ.get("CI"):
    raise RuntimeError("DATABASE_OWNER_URL is required in CI")
pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

SEED = Path(__file__).resolve().parents[2] / "db" / "seed_base.sql"
# The three KPI scenarios, and every demo profile (demo-inicio is a beginner without KPI figures).
DEMOS = ["demo-doble", "demo-fatiga", "demo-optimo"]
PROFILES = ["demo-doble", "demo-fatiga", "demo-inicio", "demo-optimo"]


def app_role_url() -> str:
    """Owner credentials, but every session drops to dailyfitness_app so RLS applies."""
    separator = "&" if "?" in OWNER_URL else "?"
    return f"{OWNER_URL}{separator}options=-c%20role%3Ddailyfitness_app"


def client_for(**settings: Any) -> TestClient:
    return TestClient(create_app(Settings(database_url=app_role_url(), **settings)))


@pytest.fixture(scope="module", autouse=True)
def seeded() -> None:
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with client_for(app_env="production") as test_client:
        yield test_client


def dashboard(client: TestClient, user_id: str) -> dict[str, Any]:
    response = client.get(f"/api/v1/users/{user_id}/dashboard")
    assert response.status_code == 200, response.text
    return response.json()


@pytest.mark.parametrize("user_id", PROFILES)
def test_dashboard_returns_14_consecutive_days(client: TestClient, user_id: str) -> None:
    body = dashboard(client, user_id)

    assert (body["as_of"], body["load_through"]) == ("2026-12-05", "2026-12-04")
    assert [day["date"] for day in body["days"]] == sorted({day["date"] for day in body["days"]})
    assert len(body["days"]) == 14
    assert body["days"][0]["date"] == "2026-11-22"
    assert all(day["nutrition"] for day in body["days"])


@pytest.mark.parametrize(
    ("user_id", "sleep", "hrv_ms", "rhr", "rhr_delta", "acwr", "score"),
    [
        ("demo-optimo", 7.86, 62, 54, 0.0, 1.08, 88),
        ("demo-fatiga", 4.46, 32, 66, 9.4, 1.56, 45),
        ("demo-doble", 7.19, 83, 60, 0.1, 1.17, 82),
    ],
)
def test_day14_kpis_match_the_requirements(
    client: TestClient,
    user_id: str,
    sleep: float,
    hrv_ms: int,
    rhr: int,
    rhr_delta: float,
    acwr: float,
    score: int,
) -> None:
    body = dashboard(client, user_id)
    today = body["days"][-1]

    assert (today["sleep_hours"], today["hrv_ms"], today["hr_rest_bpm"]) == (sleep, hrv_ms, rhr)
    assert body["hrv"]["rhr_delta_bpm"] == rhr_delta
    assert body["load"]["acwr"] == acwr
    assert round(body["fitness"]["fitness_score"]) == score


@pytest.mark.parametrize(
    ("user_id", "hrv_status", "flags"),
    [
        ("demo-optimo", "optimal", []),
        ("demo-fatiga", "suppressed_critical", ["VETO_Z4_Z5", "OVERLOAD_SPIKE"]),
        ("demo-doble", "optimal", ["HYBRID_SPACING"]),
    ],
)
def test_day14_guardrails(
    client: TestClient, user_id: str, hrv_status: str, flags: list[str]
) -> None:
    body = dashboard(client, user_id)

    assert body["hrv"]["hrv_status"] == hrv_status
    assert body["safety"]["flags"] == flags


@pytest.mark.parametrize(
    ("user_id", "planned_kcal", "rest_kcal"),
    [
        ("demo-optimo", 2246.5, 1766.5),
        ("demo-fatiga", 2682.9, 2682.9),
        ("demo-doble", 2846.9, 2096.9),
    ],
)
def test_day14_calorie_budgets(
    client: TestClient, user_id: str, planned_kcal: float, rest_kcal: float
) -> None:
    nutrition = dashboard(client, user_id)["nutrition"]

    assert nutrition["planned"]["kcal_today"] == planned_kcal
    assert nutrition["rest"]["kcal_today"] == rest_kcal


def test_demo_athletes_are_four_different_people() -> None:
    """Invented figures: no two demos alike, and none of the profile they used to share."""
    columns = ("age_years", "weight_kg", "height_cm", "ffm_kg", "hr_max", "hr_rest")
    retired = ({30}, {72.0}, {178.0}, {60.5}, {190}, {49, 50})
    with psycopg.connect(OWNER_URL) as connection:
        rows = connection.execute(
            f"SELECT {', '.join(columns)} FROM users WHERE user_id LIKE 'demo-%'"
        ).fetchall()

    assert len(rows) == 4
    for column, values, old in zip(columns, zip(*rows, strict=True), retired, strict=True):
        assert not old & set(values), column
    assert len(set(rows)) == 4


@pytest.mark.parametrize("user_id", DEMOS)
def test_strength_progresses_week_over_week(client: TestClient, user_id: str) -> None:
    compared = [g for g in dashboard(client, user_id)["strength"] if g["compared_exercises"]]

    assert compared
    assert all(group["relative_progress_pct"] > 0 for group in compared)


@pytest.mark.parametrize(
    ("app_env", "enabled", "expected"),
    [
        ("production", False, PROFILES),
        ("production", True, PROFILES),
        ("local", False, PROFILES),
        ("local", True, [*PROFILES, "personal-garmin"]),
    ],
)
def test_personal_profile_is_listed_only_when_enabled_locally(
    app_env: str, enabled: bool, expected: list[str]
) -> None:
    with client_for(app_env=app_env, enable_personal_profile=enabled) as client:
        profiles = client.get("/api/v1/users").json()["profiles"]

    assert [profile["user_id"] for profile in profiles] == expected


@pytest.mark.parametrize(
    ("user_id", "status", "detail"),
    [("personal-garmin", 404, "PROFILE_NOT_FOUND"), ("nobody-here", 404, "PROFILE_NOT_FOUND")],
)
def test_hidden_and_unknown_profiles_look_the_same(
    client: TestClient, user_id: str, status: int, detail: str
) -> None:
    response = client.get(f"/api/v1/users/{user_id}/dashboard")

    assert (response.status_code, response.json()["detail"]) == (status, detail)


def test_user_id_must_be_a_slug(client: TestClient) -> None:
    assert client.get("/api/v1/users/Robert';--/dashboard").status_code == 422


def test_reading_dashboards_changes_no_rows(client: TestClient) -> None:
    query = "SELECT md5(string_agg(t::text, '|' ORDER BY t::text)) FROM workouts t"
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        before = connection.execute(query).fetchone()
        for user_id in PROFILES:
            dashboard(client, user_id)

        assert connection.execute(query).fetchone() == before


@pytest.mark.parametrize("user_id", PROFILES)
def test_biometrics_returns_30_nights_ending_on_the_dashboard_day(
    client: TestClient, user_id: str
) -> None:
    body = client.get(f"/api/v1/users/{user_id}/biometrics").json()
    summary = dashboard(client, user_id)

    assert len(body["nights"]) == 30
    assert body["nights"][-1]["date"] == body["as_of"] == summary["as_of"]
    assert body["hrv"] == summary["hrv"]
    assert body["consistency"]["sessions"] >= len(body["consistency"]["active_dates"])


def test_biometrics_hides_the_personal_profile(client: TestClient) -> None:
    assert client.get("/api/v1/users/unknown-user/biometrics").status_code == 404


@pytest.mark.parametrize("user_id", PROFILES)
def test_profile_serves_the_same_zones_as_the_dashboard(client: TestClient, user_id: str) -> None:
    response = client.get(f"/api/v1/users/{user_id}/profile")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["is_demo"] is True
    assert body["hr_zones"] == dashboard(client, user_id)["hr_zones"]


def test_profile_of_the_hidden_personal_user_is_404(client: TestClient) -> None:
    assert client.get("/api/v1/users/personal-garmin/profile").status_code == 404


@pytest.mark.parametrize(
    ("user_id", "planned", "done", "missed"),
    [
        ("demo-optimo", [6, 6, 6, 6, 6], [6, 5, 6, 6, 6], [0, 1, 0, 0, 0]),
        ("demo-fatiga", [5, 5, 5, 5, 7], [5, 5, 4, 5, 7], [0, 0, 1, 0, 0]),
        ("demo-doble", [6, 6, 6, 6, 6], [5, 6, 6, 6, 6], [1, 0, 0, 0, 0]),
        ("demo-inicio", [4, 4, 4, 3, 4], [4, 2, 4, 2, 4], [0, 2, 0, 1, 0]),
    ],
)
def test_weekly_history_holds_the_finished_weeks_of_the_plan(
    client: TestClient, user_id: str, planned: list[int], done: list[int], missed: list[int]
) -> None:
    """CU-08: 4 seeded past weeks plus the first week of the 14 days; the current week is out."""
    weeks = dashboard(client, user_id)["weekly_history"]

    assert [week["week_start"] for week in weeks] == [
        "2026-10-26",
        "2026-11-02",
        "2026-11-09",
        "2026-11-16",
        "2026-11-23",
    ]
    assert [week["sessions_planned"] for week in weeks] == planned
    assert [week["sessions_done"] for week in weeks] == done
    assert [week["sessions_missed"] for week in weeks] == missed
    assert all(week["training_load_au"] > 0 for week in weeks)
