"""RF-03 against PostgreSQL as the runtime role, with an invented Garmin transport."""

from collections.abc import Iterator
from datetime import date, timedelta

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.api import garmin as garmin_api
from app.api.garmin import get_transport
from app.db.history import fetch_history
from app.services.training_plan import build_plan_inputs
from tests.garmin_fixtures import API_KEY, INTERVAL_LAPS, FakeGarmin, activity
from tests.integration.test_cu01_demo_metrics import OWNER_URL, SEED, client_for

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

URL = "/api/v1/garmin/sync"
PERSONAL = "personal-garmin"
TODAY = date(2026, 3, 15)
DISPLAY_VALUES = {
    "sleep_score": 81,
    "sleep_deep_min": 90,
    "sleep_start_local": "2026-01-01T23:00:00",
    "sleep_spo2_pct": 96.0,
    "steps": 8000,
    "step_goal": 10000,
    "fitness_age": 27.5,
}
TABLES = ("daily_biometrics", "workouts")


def owner_query(query: str, *params: object) -> list[tuple[object, ...]]:
    with psycopg.connect(OWNER_URL) as connection:
        cursor = connection.execute(query, params)
        return cursor.fetchall() if cursor.description else []


def clean_personal_rows() -> None:
    """Test database only: the application itself never deletes."""
    for table in TABLES:
        owner_query(f"DELETE FROM {table} WHERE user_id = %s", PERSONAL)
    owner_query("UPDATE users SET hr_max = 190 WHERE user_id = %s", PERSONAL)


def other_profile_versions() -> list[object]:
    """Any insert, update or delete outside the personal profile changes this."""
    return [
        owner_query(
            f"SELECT count(*), sum(xmin::text::bigint) FROM {table} WHERE user_id <> '{PERSONAL}'"
        )
        for table in ("users", *TABLES)
    ]


@pytest.fixture(autouse=True)
def seeded() -> Iterator[None]:
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))
    clean_personal_rows()
    yield
    clean_personal_rows()


@pytest.fixture
def fake() -> FakeGarmin:
    return FakeGarmin(TODAY)


@pytest.fixture
def client(fake: FakeGarmin, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    class FrozenDate(date):
        @classmethod
        def today(cls) -> date:
            return fake.today

    monkeypatch.setattr(garmin_api, "date", FrozenDate)
    with client_for(
        app_env="local", enable_personal_profile=True, garmin_personal_api_token=API_KEY
    ) as test_client:
        test_client.app.dependency_overrides[get_transport] = fake.transport
        yield test_client


def test_sync_is_idempotent_and_touches_only_the_personal_profile(client: TestClient) -> None:
    others_before = other_profile_versions()

    first = client.post(URL, json={})
    second = client.post(URL, json={})

    assert first.status_code == 200, first.text
    assert second.json() == first.json()
    assert first.json()["biometric_days_upserted"] == 2
    assert first.json()["biometric_days_without_data"] == 12
    assert first.json()["workouts_upserted"] == 1
    assert first.json()["hr_max_updated"] is True
    assert owner_query("SELECT count(*) FROM daily_biometrics WHERE user_id = %s", PERSONAL) == [
        (2,)
    ]
    assert owner_query(
        "SELECT external_activity_id, srpe, source_device FROM workouts WHERE user_id = %s",
        PERSONAL,
    ) == [("garmin:1", 7, "GARMIN")]
    assert owner_query("SELECT hr_max FROM users WHERE user_id = %s", PERSONAL) == [(188,)]
    night = client.get(f"/api/v1/users/{PERSONAL}/biometrics").json()["nights"][-1]
    assert {key: night[key] for key in DISPLAY_VALUES} == DISPLAY_VALUES
    assert other_profile_versions() == others_before
    assert client.get(f"/api/v1/users/{PERSONAL}/dashboard").status_code == 200


def test_values_missing_in_a_later_sync_do_not_erase_stored_ones(
    client: TestClient, fake: FakeGarmin
) -> None:
    client.post(URL, json={})
    fake.activities = [fake.activities[0] | {"calories": None}]
    fake.hr_max = None

    result = client.post(URL, json={"days": 7}).json()

    assert result["hr_max_updated"] is False
    assert owner_query("SELECT estimated_kcal::int FROM workouts WHERE user_id = %s", PERSONAL) == [
        (300,)
    ]
    assert owner_query("SELECT hr_max FROM users WHERE user_id = %s", PERSONAL) == [(188,)]
    night = client.get(f"/api/v1/users/{PERSONAL}/biometrics").json()["nights"][-1]
    assert {key: night[key] for key in DISPLAY_VALUES} == DISPLAY_VALUES


def test_run_is_stored_with_its_speed_cv(client: TestClient, fake: FakeGarmin) -> None:
    zones = {f"hrTimeInZone_{zone}": 60.0 for zone in range(1, 6)}
    fake.activities = [activity(9, "running", TODAY, distance=10000.0, averageHR=140.0, **zones)]
    fake.rpe = {9: 50}

    response = client.post(URL, json={})

    assert response.json()["workouts_upserted"] == 1, response.text
    assert owner_query(
        "SELECT discipline::text, speed_cv::float8 FROM workouts WHERE user_id = %s", PERSONAL
    ) == [("running", 0.3333)]
    assert client.get(f"/api/v1/users/{PERSONAL}/dashboard").status_code == 200


def test_run_detail_is_served_only_to_its_owner(client: TestClient, fake: FakeGarmin) -> None:
    zones = {f"hrTimeInZone_{zone}": 60.0 for zone in range(1, 6)}
    fake.activities = [activity(9, "running", TODAY, distance=10000.0, averageHR=140.0, **zones)]
    fake.rpe = {9: 60}

    assert client.post(URL, json={}).status_code == 200

    runs = f"/api/v1/users/{PERSONAL}/runs"
    [run] = client.get(runs).json()["runs"]
    detail = client.get(f"{runs}/{run['run_id']}").json()["detail"]
    assert detail["totals"]["ascent_m"] == 12
    assert len(detail["series"]) == 2
    assert client.get(f"/api/v1/users/demo-optimo/runs/{run['run_id']}").status_code == 404


def planned_kind_of(day: date) -> str:
    """The plan kind that the sessions stored for a past day count as."""
    with psycopg.connect(OWNER_URL) as connection:
        inputs = build_plan_inputs(fetch_history(connection, PERSONAL))
    if day in inputs.fixed:
        return inputs.fixed[day].kind
    # On a Monday, yesterday is before the plan and only counts as hard or not.
    return "interval_run" if inputs.hard_before_start else "easy_run"


def test_a_re_sync_corrects_the_interval_mark_of_the_same_row(
    client: TestClient, fake: FakeGarmin
) -> None:
    yesterday = date.today() - timedelta(days=1)
    zones = {f"hrTimeInZone_{zone}": 60.0 for zone in range(1, 6)}
    fake.activities = [
        activity(9, "running", yesterday, distance=10000.0, averageHR=140.0, **zones)
    ]
    fake.rpe = {9: 80}
    stored = "SELECT id, is_interval FROM workouts WHERE user_id = %s"

    assert client.post(URL, json={}).status_code == 200
    [(row_id, before)] = owner_query(stored, PERSONAL)
    kind_before = planned_kind_of(yesterday)
    fake.laps = INTERVAL_LAPS
    assert client.post(URL, json={}).status_code == 200

    assert (before, kind_before) == (False, "easy_run")
    assert owner_query(stored, PERSONAL) == [(row_id, True)]
    assert planned_kind_of(yesterday) == "interval_run"
