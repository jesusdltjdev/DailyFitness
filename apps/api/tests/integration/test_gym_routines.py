"""Gym routine builder against PostgreSQL as the runtime role (RF-16). Figures are invented."""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.db.session import bind_rls_context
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
NOW = datetime.now(UTC).replace(microsecond=0)


def url(resource: str = "routines", user_id: str = PERSONAL) -> str:
    return f"/api/v1/users/{user_id}/{resource}"


def exercise(exercise_id: str = "back_squat", *sets: dict[str, object]) -> dict[str, object]:
    return {"exercise_id": exercise_id, "sets": list(sets) or [{"weight_kg": 60, "reps": 8}]}


def routine(*exercises: dict[str, object], **extra: object) -> dict[str, object]:
    return {"exercises": list(exercises) or [exercise()], **extra}


@pytest.fixture(autouse=True)
def no_routines(seeded: None) -> Iterator[None]:  # noqa: F811
    reset()
    yield
    reset()


def reset() -> None:
    owner_query("DELETE FROM gym_routines WHERE user_id = %s", PERSONAL)
    owner_query("DELETE FROM daily_biometrics WHERE user_id = %s", PERSONAL)


def add_night(sleep_hours: float) -> None:
    owner_query(
        "INSERT INTO daily_biometrics (user_id, metric_date, sleep_hours, hrv_metric_type, "
        "source_device) SELECT %s, %s, %s, preferred_hrv_metric, 'Test Watch' FROM users "
        "WHERE user_id = %s",
        PERSONAL,
        NOW.date() - timedelta(days=1),
        sleep_hours,
        PERSONAL,
    )


def create(client: TestClient, body: dict[str, object] | None = None) -> dict[str, Any]:  # noqa: F811
    response = client.post(url(), json=body or routine())
    assert response.status_code == 201, response.text
    return response.json()


def listed(client: TestClient, user_id: str = PERSONAL) -> list[dict[str, Any]]:  # noqa: F811
    return client.get(url(user_id=user_id)).json()["routines"]


def names(client: TestClient) -> list[str]:  # noqa: F811
    return [r["name"] for r in listed(client)]


def log_from_routine(client: TestClient, **extra: object) -> dict[str, Any]:  # noqa: F811
    session_id = str(uuid4())
    body = {
        "session_id": session_id,
        "started_at": (NOW - timedelta(hours=1)).isoformat(),
        "duration_min": 45,
        "srpe": 9,
        "sets": [{"exercise_id": "back_squat", "weight_kg": 60, "reps": 8}],
        **extra,
    }
    assert client.post(url("strength-sessions"), json=body).status_code == 204
    return client.get(url("strength-sessions")).json()["sessions"][0]


def test_exercises_and_their_sets_are_stored_in_order(client: TestClient) -> None:  # noqa: F811
    sets = [
        {"weight_kg": 40, "reps": 12, "target_rpe": 6, "rest_s": 60},
        {"weight_kg": 62.5, "reps": 8, "target_rpe": None, "rest_s": None},
        {"weight_kg": 70, "reps": 5, "target_rpe": 9, "rest_s": 180},
    ]
    order = ["leg_press", "bench_press", "lat_pulldown", "dumbbell_curl"]

    created = create(client, routine(*(exercise(e, *sets) for e in order)))

    assert [e["exercise_id"] for e in created["exercises"]] == order
    assert created["exercises"][0]["sets"] == sets
    assert created["name"] == "Cuerpo completo · A"
    assert listed(client) == [created]


@pytest.mark.parametrize(
    "body",
    [
        routine(exercise("burpee_inventado")),
        routine(exercise("back_squat", *[{"weight_kg": 60, "reps": 8}] * 7)),
        routine(exercise("back_squat", {"weight_kg": 600, "reps": 8})),
        routine(exercise("back_squat", {"weight_kg": 60.3, "reps": 8})),
        routine(exercise("back_squat", {"weight_kg": 60, "reps": 51})),
        routine(exercise("back_squat", {"weight_kg": 60, "reps": 8, "rest_s": 75})),
        routine(*[exercise()] * 13),
        routine(fixed_name="Mi rutina"),
        routine(name="Mi rutina"),
        {"exercises": []},
    ],
)
def test_open_or_out_of_range_input_is_rejected(
    client: TestClient,  # noqa: F811
    body: dict[str, object],
) -> None:
    assert client.post(url(), json=body).status_code == 422
    assert listed(client) == []


def test_the_eleventh_routine_is_refused(client: TestClient) -> None:  # noqa: F811
    for _ in range(10):
        create(client)

    response = client.post(url(), json=routine())

    assert (response.status_code, response.json()["detail"]) == (409, "ROUTINE_LIMIT_REACHED")
    assert names(client)[-1] == "Pierna y glúteo · J"


def test_rename_edit_reorder_and_delete(client: TestClient) -> None:  # noqa: F811
    first, second, third = create(client), create(client), create(client)
    assert names(client) == ["Pierna y glúteo · A", "Pierna y glúteo · B", "Pierna y glúteo · C"]
    one = url(f"routines/{second['routine_id']}")

    renamed = client.put(one, json=routine(fixed_name="Pierna")).json()
    assert (renamed["name"], renamed["fixed_name"]) == ("Pierna", "Pierna")
    edited = client.put(one, json=routine(exercise("pull_up"))).json()
    assert (edited["name"], edited["exercises"][0]["exercise_id"]) == ("Espalda · A", "pull_up")

    order = [third["routine_id"], second["routine_id"], first["routine_id"]]
    response = client.put(url("routine-order"), json={"routine_ids": order})
    assert [r["routine_id"] for r in response.json()["routines"]] == order
    assert client.put(url("routine-order"), json={"routine_ids": order[:2]}).status_code == 409

    assert client.delete(one).status_code == 204
    assert [r["routine_id"] for r in listed(client)] == [order[0], order[2]]
    assert create(client)["name"] == "Pierna y glúteo · B"
    assert [r["routine_id"] for r in listed(client)][:2] == [order[0], order[2]]
    assert client.delete(one).status_code == 404


def test_starting_gives_the_targets_and_the_logged_session_outlives_the_routine(
    client: TestClient,  # noqa: F811
) -> None:
    add_night(sleep_hours=8)
    created = create(client)
    one = url(f"routines/{created['routine_id']}")

    start = client.get(f"{one}/start").json()

    assert start["routine"] == created
    assert (start["against_advice"], start["warning_reason"], start["safety_flags"]) == (
        False,
        None,
        [],
    )
    logged = log_from_routine(client, from_routine=True)
    assert (logged["against_advice"], logged["sets"][0]["weight_kg"]) == (False, 60)
    assert client.delete(one).status_code == 204
    assert len(client.get(url("strength-sessions")).json()["sessions"]) == 1


def test_a_rest_veto_day_warns_but_allows_and_marks_the_session(
    client: TestClient,  # noqa: F811
) -> None:
    add_night(sleep_hours=4)
    created = create(client)

    start = client.get(url(f"routines/{created['routine_id']}/start")).json()

    assert start["against_advice"] is True
    assert "VETO_Z4_Z5" in start["safety_flags"]
    assert start["warning_reason"]
    assert log_from_routine(client, from_routine=True)["against_advice"] is True
    history = client.get(url("exercise-history")).json()["exercises"]
    assert history[0]["exercise_id"] == "back_squat"


def test_a_session_outside_a_routine_is_not_marked(client: TestClient) -> None:  # noqa: F811
    add_night(sleep_hours=4)

    assert log_from_routine(client)["against_advice"] is False


def test_suggestions_cover_the_catalog_for_the_strength_level(client: TestClient) -> None:  # noqa: F811
    catalog = client.get("/api/v1/exercises").json()["exercises"]

    body = client.get(url("routine-suggestions")).json()

    assert [s["exercise_id"] for s in body["suggestions"]] == [e["exercise_id"] for e in catalog]
    assert body["strength_level"] == "experienced"


def test_demo_routines_are_listed_and_started_but_never_written(client: TestClient) -> None:  # noqa: F811
    examples = listed(client, DEMO)
    assert [r["name"] for r in examples] == ["Cuerpo completo", "Pierna y glúteo · A"]
    one = url(f"routines/{examples[0]['routine_id']}", DEMO)

    assert client.get(f"{one}/start").status_code == 200
    for response in (
        client.post(url(user_id=DEMO), json=routine()),
        client.put(one, json=routine()),
        client.delete(one),
        client.put(url("routine-order", DEMO), json={"routine_ids": [examples[0]["routine_id"]]}),
    ):
        assert (response.status_code, response.json()["detail"]) == (403, "DEMO_READ_ONLY")
    assert listed(client, DEMO) == examples


@pytest.mark.parametrize(
    "statement",
    [
        "UPDATE gym_routines SET name = 'Torso' WHERE user_id = 'demo-doble'",
        "DELETE FROM gym_routines WHERE user_id = 'demo-doble'",
    ],
)
def test_the_database_also_protects_demo_routines(statement: str) -> None:
    with psycopg.connect(OWNER_URL) as connection:
        connection.execute("SET ROLE dailyfitness_app")
        bind_rls_context(connection, user_id=DEMO, enable_personal_profile=True)

        assert connection.execute(statement).rowcount == 0
        connection.rollback()
