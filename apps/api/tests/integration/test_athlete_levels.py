"""Athlete levels against PostgreSQL as the runtime role (owner decisions of 2026-12-08):
read, manual choice per discipline, undo of an automatic change and the demo guard."""

from collections.abc import Iterator

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.services.athlete_levels import refresh_levels
from tests.integration.test_cu01_demo_metrics import SEED, client_for
from tests.integration.test_rf03_garmin_sync import (
    OWNER_URL,
    PERSONAL,
    TODAY,
    client,  # noqa: F401  (fixture)
    fake,  # noqa: F401  (fixture)
    owner_query,
    seeded,  # noqa: F401  (fixture)
)

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

LEVEL_COLUMNS = """
    runner_level, runner_level_origin, runner_level_changed_on, runner_level_previous,
    strength_level, strength_level_origin, strength_level_changed_on, strength_level_previous
"""
RESET = f"UPDATE users SET ({LEVEL_COLUMNS}) = (NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL) "


def url(user_id: str = PERSONAL, discipline: str = "running") -> str:
    return f"/api/v1/users/{user_id}/levels/{discipline}"


def stored(user_id: str = PERSONAL) -> tuple[object, ...]:
    [row] = owner_query(f"SELECT {LEVEL_COLUMNS} FROM users WHERE user_id = %s", user_id)
    return row


@pytest.fixture(autouse=True)
def unset() -> Iterator[None]:
    """Test database only: back to "not set" around every test."""
    owner_query(RESET + "WHERE user_id = %s", PERSONAL)
    yield
    owner_query(RESET + "WHERE user_id = %s", PERSONAL)


def levels(client: TestClient, user_id: str = PERSONAL) -> dict[str, dict[str, object]]:  # noqa: F811
    response = client.get(f"/api/v1/users/{user_id}/levels")
    assert response.status_code == 200, response.text
    return response.json()


def test_unset_levels_read_as_experienced(client: TestClient) -> None:  # noqa: F811
    unchanged = {
        "level": "experienced",
        "origin": None,
        "changed_on": None,
        "previous_level": None,
        "can_undo": False,
    }
    assert levels(client) == {"running": unchanged, "strength": unchanged}
    assert client.get(f"/api/v1/users/{PERSONAL}/profile").json()["runner_level"] == "experienced"


@pytest.mark.parametrize("discipline", ["running", "strength"])
@pytest.mark.parametrize("level", ["beginner", "intermediate", "experienced"])
def test_the_personal_profile_sets_each_level_per_discipline(
    client: TestClient,  # noqa: F811
    discipline: str,
    level: str,
) -> None:
    response = client.put(url(discipline=discipline), json={"level": level})

    assert response.status_code == 200, response.text
    chosen = response.json()[discipline]
    assert (chosen["level"], chosen["origin"], chosen["can_undo"]) == (level, "manual", False)
    assert chosen["changed_on"] is not None
    other = "strength" if discipline == "running" else "running"
    assert response.json()[other]["origin"] is None
    assert levels(client) == response.json()


def test_a_demo_profile_is_read_only(client: TestClient) -> None:  # noqa: F811
    before = stored("demo-optimo")

    put = client.put(url("demo-optimo"), json={"level": "beginner"})
    undo = client.post(url("demo-optimo") + "/undo")

    assert (put.status_code, put.json()["detail"]) == (403, "DEMO_READ_ONLY")
    assert (undo.status_code, undo.json()["detail"]) == (403, "DEMO_READ_ONLY")
    assert stored("demo-optimo") == before
    assert levels(client, "demo-optimo")["running"]["level"] == "experienced"
    assert levels(client, "demo-doble")["strength"]["level"] == "intermediate"


@pytest.mark.parametrize(
    "body",
    [{"level": "pro"}, {"level": "beginner", "note": "x"}, {"runner_level": "beginner"}, {}],
)
def test_only_the_closed_choice_is_accepted(
    client: TestClient,  # noqa: F811
    body: dict[str, object],
) -> None:
    assert client.put(url(), json=body).status_code == 422
    assert client.put(url(discipline="swimming"), json={"level": "beginner"}).status_code == 422
    assert stored() == (None,) * 8


def test_a_hidden_personal_profile_is_not_found() -> None:
    with client_for(app_env="production") as hidden:
        assert hidden.put(url(), json={"level": "beginner"}).status_code == 404
        assert hidden.get(f"/api/v1/users/{PERSONAL}/levels").status_code == 404
        assert hidden.post(url() + "/undo").status_code == 404
    assert stored() == (None,) * 8


def test_only_an_automatic_change_can_be_undone(client: TestClient) -> None:  # noqa: F811
    assert client.put(url(), json={"level": "beginner"}).status_code == 200

    response = client.post(url() + "/undo")

    assert (response.status_code, response.json()["detail"]) == (409, "NO_AUTOMATIC_CHANGE")
    assert stored()[0] == "beginner"


def test_a_long_break_with_data_lowers_the_level_and_undo_restores_it(
    client: TestClient,  # noqa: F811
) -> None:
    """26 weeks without runs and biometrics every night: experienced -> intermediate,
    announced as automatic; strength (beginner) cannot go lower."""
    owner_query(
        "INSERT INTO daily_biometrics (user_id, metric_date, sleep_hours, hrv_ms, hr_rest_bpm, "
        "hrv_metric_type, source_device) "
        "SELECT %s, d::date, 7.5, 60, 55, 'rmssd', 'test' "
        "FROM generate_series(%s::date - 181, %s::date, interval '1 day') AS d",
        PERSONAL,
        TODAY,
        TODAY,
    )
    owner_query("UPDATE users SET strength_level = 'beginner' WHERE user_id = %s", PERSONAL)
    with psycopg.connect(OWNER_URL) as conn:
        changes = refresh_levels(conn, PERSONAL)

    assert [(c.discipline, c.from_level, c.to_level) for c in changes] == [
        ("running", "experienced", "intermediate")
    ]
    running = levels(client)["running"]
    assert running == {
        "level": "intermediate",
        "origin": "auto",
        "changed_on": TODAY.isoformat(),
        "previous_level": "experienced",
        "can_undo": True,
    }
    assert levels(client)["strength"]["level"] == "beginner"

    undone = client.post(url() + "/undo")

    assert undone.status_code == 200, undone.text
    assert (undone.json()["running"]["level"], undone.json()["running"]["origin"]) == (
        "experienced",
        "manual",
    )
    assert undone.json()["running"]["can_undo"] is False
    # The undo is a manual choice: no automatic change for 12 weeks.
    with psycopg.connect(OWNER_URL) as conn:
        assert refresh_levels(conn, PERSONAL) == []
    assert stored()[0] == "experienced"


def test_without_biometrics_nothing_is_evaluated() -> None:
    with psycopg.connect(OWNER_URL) as conn:
        assert refresh_levels(conn, PERSONAL) == []
        assert refresh_levels(conn, "demo-optimo") == []
    assert stored() == (None,) * 8


def test_garmin_sync_and_seeds_keep_the_chosen_level(client: TestClient) -> None:  # noqa: F811
    assert client.put(url(), json={"level": "beginner"}).status_code == 200

    assert client.post("/api/v1/garmin/sync", json={}).status_code == 200
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))

    assert stored()[:2] == ("beginner", "manual")


def test_the_database_rejects_values_outside_the_choice() -> None:
    for assignment in (
        "runner_level = 'pro'",
        "strength_level = 'novice'",
        "runner_level_origin = 'coach'",
        "strength_level_origin = 'auto'",  # automatic without a previous level
    ):
        with pytest.raises(psycopg.errors.CheckViolation):
            owner_query(f"UPDATE users SET {assignment} WHERE user_id = %s", PERSONAL)
