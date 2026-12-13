"""Training goal against PostgreSQL as the runtime role (ADR-012, CU-06, migration 016).

Acceptance table A2 of the roadmap (2026-12-13). Every figure here is invented.
"""

from collections.abc import Iterator
from datetime import date, timedelta
from pathlib import Path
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

DEMO = "demo-doble"
MIGRATION = Path(__file__).resolve().parents[2] / "db" / "migrations" / "016_training_goal.sql"
COLUMNS = "training_goal, race_date, training_weekdays, long_run_day, gym_enabled"
UNSET = f"UPDATE users SET ({COLUMNS}) = (NULL, NULL, NULL, NULL, NULL) "
# The roadmap row: 10k, race in spring, Tue/Thu/Sat/Sun, long run on Sunday, gym on.
RACE = date.today() + timedelta(days=126)
PERSONAL_GOAL: dict[str, Any] = {
    "goal": "10k",
    "race_date": RACE.isoformat(),
    "weekdays": ["tuesday", "thursday", "saturday", "sunday"],
    "long_run_day": "sunday",
    "gym": True,
}


def url(user_id: str = PERSONAL) -> str:
    return f"/api/v1/users/{user_id}/training-goal"


def stored(user_id: str = PERSONAL) -> tuple[object, ...]:
    [row] = owner_query(f"SELECT {COLUMNS}, xmin::text FROM users WHERE user_id = %s", user_id)
    return row


@pytest.fixture(autouse=True)
def unset(seeded: None) -> Iterator[None]:  # noqa: F811
    """Test database only: back to "not set" around every test."""
    owner_query(UNSET + "WHERE user_id = %s", PERSONAL)
    yield
    owner_query(UNSET + "WHERE user_id = %s", PERSONAL)


def test_the_personal_profile_stores_the_goal_and_reads_it_back_equal(
    client: TestClient,  # noqa: F811
) -> None:
    response = client.put(url(), json=PERSONAL_GOAL)

    assert response.status_code == 200, response.text
    assert response.json()["training_goal"] == PERSONAL_GOAL
    read = client.get(url())
    assert read.json() == {"user_id": PERSONAL, "is_demo": False, "training_goal": PERSONAL_GOAL}
    assert stored()[:5] == (
        "10k",
        RACE,
        ["tuesday", "thursday", "saturday", "sunday"],
        "sunday",
        True,
    )


def test_a_profile_without_a_goal_reads_none(client: TestClient) -> None:  # noqa: F811
    assert client.get(url()).json()["training_goal"] is None


def test_a_demo_profile_reads_the_goal_of_its_seed(client: TestClient) -> None:  # noqa: F811
    assert client.get(url(DEMO)).json() == {
        "user_id": DEMO,
        "is_demo": True,
        "training_goal": {
            "goal": "hyrox",
            "race_date": "2027-05-09",
            "weekdays": ["monday", "tuesday", "thursday", "friday", "saturday", "sunday"],
            "long_run_day": "saturday",
            "gym": True,
        },
    }


def test_a_goal_without_race_date_or_long_run_is_stored(client: TestClient) -> None:  # noqa: F811
    body = {
        "goal": "general_fitness",
        "race_date": None,
        "weekdays": ["monday", "wednesday", "friday"],
        "long_run_day": None,
        "gym": True,
    }

    assert client.put(url(), json=body).json()["training_goal"] == body


def test_setting_a_goal_again_replaces_the_first(client: TestClient) -> None:  # noqa: F811
    client.put(url(), json=PERSONAL_GOAL)
    second = {**PERSONAL_GOAL, "goal": "half", "gym": False, "weekdays": ["sunday"]}

    assert client.put(url(), json=second).json()["training_goal"] == second


@pytest.mark.parametrize(
    "changes",
    [
        {"goal": "sub 50"},
        {"goal": "hybrid"},
        {"long_run_day": "monday", "weekdays": ["tuesday", "thursday"]},
        {"race_date": "2026-12-01"},
        {"race_date": date.today().isoformat()},
        {"goal": "general_fitness"},
        {"weekdays": []},
        {"notes": "free text"},
    ],
)
def test_a_goal_outside_the_rules_stores_nothing(
    client: TestClient,  # noqa: F811
    changes: dict[str, object],
) -> None:
    before = stored()

    response = client.put(url(), json={**PERSONAL_GOAL, **changes})

    assert response.status_code == 422, response.text
    assert stored() == before


def test_a_demo_profile_is_read_only(client: TestClient) -> None:  # noqa: F811
    before = stored(DEMO)

    response = client.put(url(DEMO), json=PERSONAL_GOAL)

    assert (response.status_code, response.json()["detail"]) == (403, "DEMO_READ_ONLY")
    assert stored(DEMO) == before


def test_the_database_itself_refuses_a_demo_goal() -> None:
    before = stored(DEMO)
    with psycopg.connect(OWNER_URL) as connection:
        connection.execute("SET ROLE dailyfitness_app")
        bind_rls_context(connection, user_id=DEMO, enable_personal_profile=True)
        # The demo row is filtered out of the update policy, or the trigger raises.
        try:
            updated = connection.execute(
                "UPDATE users SET training_goal = 'marathon', training_weekdays = '{monday}', "
                "gym_enabled = false WHERE user_id = %s",
                (DEMO,),
            ).rowcount
        except psycopg.errors.Error:
            updated = 0
    assert updated == 0
    assert stored(DEMO) == before


def test_a_hidden_personal_profile_is_not_found() -> None:
    with client_for(app_env="production") as hidden:
        assert hidden.put(url(), json=PERSONAL_GOAL).status_code == 404
        assert hidden.get(url()).status_code == 404


@pytest.mark.parametrize(
    "values",
    [
        "('sub 50', NULL, '{monday}', NULL, true)",
        "('10k', NULL, '{}', NULL, true)",
        "('10k', NULL, '{funday}', NULL, true)",
        "('10k', NULL, '{monday}', 'tuesday', true)",
        "('10k', NULL, NULL, NULL, true)",
        "('10k', NULL, '{monday}', NULL, NULL)",
        "('general_fitness', '2030-01-01', '{monday}', NULL, true)",
        "(NULL, NULL, '{monday}', NULL, NULL)",
        "(NULL, NULL, NULL, NULL, true)",
    ],
)
def test_the_database_refuses_an_inconsistent_goal(values: str) -> None:
    with pytest.raises(psycopg.errors.CheckViolation):
        owner_query(f"UPDATE users SET ({COLUMNS}) = {values} WHERE user_id = %s", PERSONAL)


def test_migrating_015_to_016_keeps_old_rows_and_leaves_the_new_fields_null() -> None:
    with psycopg.connect(OWNER_URL) as connection:
        users_before = connection.execute("SELECT count(*) FROM users").fetchone()
        # Back to the 015 shape, then forward again.
        connection.execute(
            "ALTER TABLE users DROP CONSTRAINT chk_users_training_goal, "
            "DROP CONSTRAINT chk_users_training_goal_unset, DROP COLUMN training_goal, "
            "DROP COLUMN race_date, DROP COLUMN training_weekdays, DROP COLUMN long_run_day, "
            "DROP COLUMN gym_enabled"
        )
        connection.execute(MIGRATION.read_text(encoding="utf-8"))
        users_after = connection.execute("SELECT count(*) FROM users").fetchone()
        unset_rows = connection.execute(
            "SELECT count(*) FROM users WHERE training_goal IS NULL AND race_date IS NULL "
            "AND training_weekdays IS NULL AND long_run_day IS NULL AND gym_enabled IS NULL"
        ).fetchone()
        connection.rollback()

    assert users_before == users_after
    assert users_after is not None and unset_rows == users_after
