"""Weight log, goal and editable profile against PostgreSQL as the runtime role.

Owner decisions of 2026-12-08. Every figure here is invented.
"""

from collections.abc import Iterator
from datetime import date, timedelta
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.db.session import bind_rls_context
from tests.integration.test_cu01_demo_metrics import client_for
from tests.integration.test_rf03_garmin_sync import (
    OWNER_URL,
    PERSONAL,
    client,  # noqa: F401  (fixture)
    fake,  # noqa: F401  (fixture)
    owner_query,
    seeded,  # noqa: F401  (fixture)
)

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

TODAY = date.today()
NIGHT = TODAY - timedelta(days=1)
DEMO = "demo-doble"
BASELINE = """
UPDATE users SET age_years = 40, sex = 'female', weight_kg = 60, height_cm = 165, ffm_kg = NULL,
    hr_max = 180, hr_rest = 60, neat_factor = 1.25, goal_delta_kcal = 0, target_sleep_hours = 8,
    protein_g_per_kg = 1.8, preferred_hrv_metric = 'rmssd', hr_max_manual = false,
    profile_edited_at = NULL
WHERE user_id = 'personal-garmin'
"""
FORM: dict[str, object] = {
    "age_years": 40,
    "sex": "female",
    "weight_kg": 60.0,
    "measured_on": TODAY.isoformat(),
    "height_cm": 165.0,
    "hr_max": 180,
    "hr_rest": 60,
    "target_sleep_hours": 8.0,
    "protein_g_per_kg": 1.8,
    "neat_factor": 1.25,
    "preferred_hrv_metric": "rmssd",
}


def url(resource: str, user_id: str = PERSONAL) -> str:
    return f"/api/v1/users/{user_id}/{resource}"


def reset() -> None:
    """Test database only: the application itself never deletes."""
    owner_query("DELETE FROM weight_logs")
    owner_query("DELETE FROM daily_biometrics WHERE user_id = %s", PERSONAL)
    owner_query(BASELINE)


@pytest.fixture(autouse=True)
def baseline(seeded: None) -> Iterator[None]:  # noqa: F811
    reset()
    yield
    reset()


def add_night(*, hrv_ms: float | None = None, hr_rest_bpm: float | None = None) -> None:
    owner_query(
        "INSERT INTO daily_biometrics (user_id, metric_date, hrv_ms, hrv_metric_type, "
        "hr_rest_bpm, source_device) VALUES (%s, %s, %s, 'rmssd', %s, 'Test Watch')",
        PERSONAL,
        NIGHT,
        hrv_ms,
        hr_rest_bpm,
    )


def stored(columns: str, user_id: str = PERSONAL) -> tuple[object, ...]:
    [row] = owner_query(f"SELECT {columns} FROM users WHERE user_id = %s", user_id)
    return row


def log(client: TestClient, kg: float, day: date = TODAY, **extra: object) -> Any:  # noqa: F811
    body = {"measured_on": day.isoformat(), "weight_kg": kg, **extra}
    return client.put(url("weight-log"), json=body)


def entries(client: TestClient) -> list[dict[str, Any]]:  # noqa: F811
    return client.get(url("weight-log")).json()["entries"]


def save(client: TestClient, **changes: object) -> Any:  # noqa: F811
    return client.put(url("profile"), json={**FORM, **changes})


def zone_2(profile: dict[str, Any]) -> tuple[float, float]:
    zone = profile["hr_zones"]["zones"][1]
    return zone["min_bpm"], zone["max_bpm"]


def test_a_logged_weight_is_stored_and_recalculates_nutrition(client: TestClient) -> None:  # noqa: F811
    add_night()
    before = client.get(url("dashboard")).json()["nutrition"]["rest"]

    response = log(client, 72.4)

    assert response.status_code == 200, response.text
    assert [(e["measured_on"], e["weight_kg"]) for e in response.json()["entries"]] == [
        (TODAY.isoformat(), 72.4)
    ]
    assert client.get(url("profile")).json()["weight_kg"] == 72.4
    after = client.get(url("dashboard")).json()["nutrition"]["rest"]
    assert after["bmr_kcal"] == pytest.approx(before["bmr_kcal"] + 124.0)
    assert after["protein_g"] == pytest.approx(1.8 * 72.4, abs=0.1)


def test_a_second_entry_on_the_same_day_replaces_the_first(client: TestClient) -> None:  # noqa: F811
    log(client, 72.4)
    log(client, 71.9)

    assert [e["weight_kg"] for e in entries(client)] == [71.9]
    assert stored("weight_kg::float8") == (71.9,)


def test_an_older_entry_does_not_move_the_current_weight(client: TestClient) -> None:  # noqa: F811
    log(client, 72.4)
    log(client, 80.0, TODAY - timedelta(days=30))

    assert [e["weight_kg"] for e in entries(client)] == [80.0, 72.4]
    assert stored("weight_kg::float8") == (72.4,)


def test_body_fat_sets_the_fat_free_mass_until_it_is_replaced(client: TestClient) -> None:  # noqa: F811
    logged = log(client, 70.0, body_fat_pct=20.0)

    assert logged.json()["entries"][0]["fat_free_mass_kg"] == 56.0
    assert stored("ffm_kg::float8") == (56.0,)
    log(client, 70.0)
    assert stored("ffm_kg::float8") == (None,)


@pytest.mark.parametrize(
    "body",
    [
        {"weight_kg": 500},
        {"weight_kg": 20},
        {"weight_kg": 72, "body_fat_pct": 70},
        {"weight_kg": 72, "note": "after lunch"},
        {"weight_kg": 72, "measured_on": (TODAY + timedelta(days=5)).isoformat()},
        {"weight_kg": 72, "measured_on": (TODAY - timedelta(days=800)).isoformat()},
    ],
)
def test_an_invalid_entry_stores_nothing(client: TestClient, body: dict[str, object]) -> None:  # noqa: F811
    response = client.put(url("weight-log"), json={"measured_on": TODAY.isoformat(), **body})

    assert response.status_code == 422
    assert entries(client) == []
    assert stored("weight_kg::float8, profile_edited_at") == (60.0, None)


def test_a_new_hr_max_changes_the_zones_and_survives_a_garmin_sync(client: TestClient) -> None:  # noqa: F811
    before = zone_2(client.get(url("profile")).json())

    response = save(client, hr_max=188)

    assert response.status_code == 200, response.text
    assert response.json()["hr_zones"]["hr_max_used"] == 188
    assert zone_2(response.json()) != before
    assert client.post("/api/v1/garmin/sync", json={}).status_code == 200
    assert stored("hr_max, hr_max_manual") == (188, True)


def test_an_untouched_hr_max_still_follows_garmin(client: TestClient) -> None:  # noqa: F811
    assert save(client, height_cm=166).status_code == 200

    assert stored("hr_max_manual") == (False,)


def test_resting_hr_of_the_profile_applies_only_without_nightly_readings(
    client: TestClient,  # noqa: F811
) -> None:
    assert save(client, hr_rest=50).json()["hr_zones"]["hr_rest_used"] == 50

    add_night(hr_rest_bpm=55)

    assert client.get(url("profile")).json()["hr_zones"]["hr_rest_used"] == 55


def test_every_field_of_the_form_is_stored(client: TestClient) -> None:  # noqa: F811
    response = save(
        client,
        age_years=31,
        sex="male",
        weight_kg=72.4,
        height_cm=180,
        hr_max=None,
        hr_rest=None,
        target_sleep_hours=7.5,
        protein_g_per_kg=2.0,
        neat_factor=1.4,
        preferred_hrv_metric="sdnn",
    )

    assert response.status_code == 200, response.text
    assert stored(
        "age_years, sex::text, weight_kg::float8, height_cm::float8, hr_max, hr_rest, "
        "target_sleep_hours::float8, protein_g_per_kg::float8, neat_factor::float8, "
        "preferred_hrv_metric::text"
    ) == (31, "male", 72.4, 180.0, None, None, 7.5, 2.0, 1.4, "sdnn")
    assert response.json()["hr_zones"]["hr_max_source"] == "tanaka_estimated"
    assert [e["weight_kg"] for e in entries(client)] == [72.4]


def test_saving_the_same_weight_adds_no_log_entry(client: TestClient) -> None:  # noqa: F811
    assert save(client, height_cm=170).status_code == 200

    assert entries(client) == []


@pytest.mark.parametrize(
    ("changes", "detail"),
    [
        ({"hr_max": 130, "hr_rest": 100}, "HR_RESERVE_TOO_LOW"),
        ({"protein_g_per_kg": 2.4}, "PROTEIN_ABOVE_GOAL_LIMIT"),
    ],
)
def test_a_combination_outside_the_rules_stores_nothing(
    client: TestClient,  # noqa: F811
    changes: dict[str, object],
    detail: str,
) -> None:
    response = save(client, weight_kg=72.4, **changes)

    assert (response.status_code, response.json()["detail"]) == (422, detail)
    assert stored("weight_kg::float8, hr_max") == (60.0, 180)
    assert entries(client) == []


@pytest.mark.parametrize(
    "changes",
    [{"protein_g_per_kg": 1.5}, {"sex": "unspecified"}, {"hr_max": 250}, {"name": "x"}],
)
def test_only_closed_values_in_range_are_accepted(
    client: TestClient,  # noqa: F811
    changes: dict[str, object],
) -> None:
    assert save(client, **changes).status_code == 422


def test_the_hrv_metric_is_locked_once_nights_carry_it(client: TestClient) -> None:  # noqa: F811
    add_night(hrv_ms=45)
    assert client.get(url("profile")).json()["hrv_metric_locked"] is True

    response = save(client, preferred_hrv_metric="sdnn")

    assert (response.status_code, response.json()["detail"]) == (422, "HRV_METRIC_LOCKED")
    assert owner_query(
        "SELECT hrv_metric_type::text FROM daily_biometrics WHERE user_id = %s", PERSONAL
    ) == [("rmssd",)]


def test_a_deficit_goal_allows_2_4_protein_and_holds_it(client: TestClient) -> None:  # noqa: F811
    assert client.put(url("goal"), json={"goal_delta_kcal": -300}).status_code == 204
    assert save(client, protein_g_per_kg=2.4).status_code == 200

    response = client.put(url("goal"), json={"goal_delta_kcal": 0})

    assert (response.status_code, response.json()["detail"]) == (422, "PROTEIN_ABOVE_GOAL_LIMIT")
    assert stored("goal_delta_kcal") == (-300,)
    assert client.get(url("weight-log")).json()["goal_delta_kcal"] == -300


def test_a_goal_outside_the_range_is_rejected(client: TestClient) -> None:  # noqa: F811
    assert client.put(url("goal"), json={"goal_delta_kcal": -1500}).status_code == 422


@pytest.mark.parametrize(
    ("resource", "body"),
    [
        ("profile", FORM),
        ("goal", {"goal_delta_kcal": -300}),
        ("weight-log", {"measured_on": TODAY.isoformat(), "weight_kg": 72.4}),
    ],
)
def test_a_demo_profile_is_read_only(
    client: TestClient,  # noqa: F811
    resource: str,
    body: dict[str, object],
) -> None:
    columns = "weight_kg::float8, age_years, goal_delta_kcal, xmin::text"
    before = stored(columns, DEMO)

    response = client.put(url(resource, DEMO), json=body)

    assert (response.status_code, response.json()["detail"]) == (403, "DEMO_READ_ONLY")
    assert stored(columns, DEMO) == before
    assert client.get(url("weight-log", DEMO)).json()["entries"] == []


def test_the_database_itself_refuses_a_demo_weight() -> None:
    with psycopg.connect(OWNER_URL) as connection:
        connection.execute("SET ROLE dailyfitness_app")
        bind_rls_context(connection, user_id=DEMO, enable_personal_profile=True)
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            connection.execute(
                "INSERT INTO weight_logs (user_id, measured_on, weight_kg) VALUES (%s, %s, 70)",
                (DEMO, TODAY),
            )


def test_a_hidden_personal_profile_is_not_found() -> None:
    with client_for(app_env="production") as hidden:
        assert log(hidden, 72.4).status_code == 404
        assert hidden.get(url("weight-log")).status_code == 404
