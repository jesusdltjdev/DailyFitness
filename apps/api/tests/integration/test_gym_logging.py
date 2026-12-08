"""Gym logging and its merge with the watch recording, against PostgreSQL as the runtime role."""

from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.api import strength as strength_api
from app.schemas.strength import LoggedSet
from app.services import garmin_sync
from tests.garmin_fixtures import FakeGarmin
from tests.integration.test_rf03_garmin_sync import (
    OWNER_URL,
    PERSONAL,
    clean_personal_rows,
    client,  # noqa: F401  (fixture)
    owner_query,
    seeded,  # noqa: F401  (fixture)
)

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

SYNC = "/api/v1/garmin/sync"
URL = f"/api/v1/users/{PERSONAL}/strength-sessions"
SESSION_DAY = date(2026, 3, 15)
NOW = datetime(2026, 3, 15, 12, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def frozen_clock(monkeypatch: pytest.MonkeyPatch) -> None:
    class FrozenDateTime(datetime):
        @classmethod
        def now(cls, tz=None) -> datetime:
            return NOW if tz is None else NOW.astimezone(tz)

    monkeypatch.setattr(strength_api, "datetime", FrozenDateTime)


@pytest.fixture
def fake() -> FakeGarmin:
    """The invented watch session happens on the same day as the app one."""
    return FakeGarmin(SESSION_DAY)


@pytest.fixture(autouse=True)
def clean() -> Iterator[None]:
    yield
    clean_personal_rows()


def session(**changes: object) -> dict[str, object]:
    """Overlaps the invented watch session, which starts on SESSION_DAY at 07:30 UTC."""
    return {
        "session_id": str(uuid4()),
        "started_at": f"{SESSION_DAY.isoformat()}T07:25:00+00:00",
        "duration_min": 55,
        "srpe": 8,
        "sets": [{"exercise_id": "bench_press", "weight_kg": 80, "reps": 8}],
    } | changes


def stored() -> list[tuple[object, ...]]:
    return owner_query(
        "SELECT srpe, duration_min::int, hr_avg_bpm::int, "
        "(SELECT count(*)::int FROM strength_sets s WHERE s.workout_id = w.id) "
        "FROM workouts w WHERE user_id = %s",
        PERSONAL,
    )


def test_saving_twice_stores_one_session(client: TestClient) -> None:  # noqa: F811
    body = session()

    assert client.post(URL, json=body).status_code == 204
    assert client.post(URL, json=body).status_code == 204

    assert stored() == [(8, 55, None, 1)]
    [saved] = client.get(URL).json()["sessions"]
    assert saved["sets"] == [
        {"exercise_id": "bench_press", "weight_kg": 80.0, "reps": 8, "is_warmup": False}
    ]


@pytest.mark.parametrize("watch_first", [True, False])
def test_watch_and_app_become_one_session_with_the_app_values(
    client: TestClient,  # noqa: F811
    watch_first: bool,
) -> None:
    steps = [lambda: client.post(SYNC, json={}), lambda: client.post(URL, json=session())]
    for step in steps if watch_first else reversed(steps):
        assert step().is_success
    client.post(SYNC, json={})

    assert stored() == [(8, 55, 120, 1)]


def test_watch_session_without_rpe_still_completes_the_app_one(
    client: TestClient,  # noqa: F811
    fake,
) -> None:
    fake.rpe = {}
    client.post(URL, json=session())

    client.post(SYNC, json={})

    assert stored() == [(8, 55, 120, 1)]


def test_demo_profiles_are_read_only(client: TestClient) -> None:  # noqa: F811
    response = client.post("/api/v1/users/demo-optimo/strength-sessions", json=session())

    assert response.status_code == 403
    assert response.json() == {"detail": "DEMO_READ_ONLY"}


@pytest.mark.parametrize(
    "changes",
    [
        {"note": "texto"},
        {"sets": [{"exercise_id": "my_lift", "weight_kg": 10, "reps": 5}]},
        {"started_at": (NOW + timedelta(minutes=15)).isoformat()},
        {"srpe": 11},
        {"sets": []},
    ],
)
def test_only_closed_inputs(client: TestClient, changes: dict[str, object]) -> None:  # noqa: F811
    assert client.post(URL, json=session(**changes)).status_code == 422
    assert stored() == []


def test_history_and_summary_are_read_only(client: TestClient) -> None:  # noqa: F811
    client.post(URL, json=session())
    user = f"/api/v1/users/{PERSONAL}"

    [history] = client.get(f"{user}/exercise-history").json()["exercises"]
    summary = client.post(
        f"{user}/strength-summary",
        json={"sets": [{"exercise_id": "bench_press", "weight_kg": 85, "reps": 8}]},
    ).json()

    assert (history["best_weight_kg"], history["best_e1rm_kg"]) == (80, 101.33)
    assert summary["records"][0]["weight_gain_kg"] == 5
    assert len(stored()) == 1


def test_a_demo_profile_gets_a_summary(client: TestClient) -> None:  # noqa: F811
    response = client.post(
        "/api/v1/users/demo-optimo/strength-summary",
        json={"sets": [{"exercise_id": "bench_press", "weight_kg": 80, "reps": 8}]},
    )

    assert response.status_code == 200
    assert response.json()["effective_sets"] == 1


def test_watch_sets_are_imported_once_and_the_app_log_replaces_them(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    watch = (LoggedSet(exercise_id="back_squat", weight_kg=60, reps=5),) * 2
    monkeypatch.setattr(garmin_sync, "read_strength_sets", lambda _: watch)

    client.post(SYNC, json={})
    client.post(SYNC, json={})
    assert [row[3] for row in stored()] == [2]

    client.post(URL, json=session())
    assert [row[3] for row in stored()] == [1]
