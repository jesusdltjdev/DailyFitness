"""Watch gym sessions without RPE: stored unrated, rated in the app, kept on re-sync."""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.schemas.strength import LoggedSet
from app.services import garmin_sync
from tests.garmin_fixtures import FakeGarmin, activity
from tests.integration.test_rf03_garmin_sync import (
    OWNER_URL,
    PERSONAL,
    TODAY,
    clean_personal_rows,
    client,  # noqa: F401  (fixture)
    owner_query,
    seeded,  # noqa: F401  (fixture)
)

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

SYNC = "/api/v1/garmin/sync"
USER = f"/api/v1/users/{PERSONAL}"
SESSIONS = f"{USER}/strength-sessions"
STORED = "SELECT srpe, srpe_rated_in_app FROM workouts WHERE user_id = %s"


@pytest.fixture
def fake() -> FakeGarmin:
    """The invented gym session, with no effort recorded in the watch."""
    watch = FakeGarmin(TODAY)
    watch.rpe = {}
    return watch


@pytest.fixture(autouse=True)
def clean() -> Iterator[None]:
    yield
    clean_personal_rows()


def rate(client: TestClient, srpe: int = 7, workout_id: str = "") -> int:  # noqa: F811
    if not workout_id:
        [stored] = client.get(SESSIONS).json()["sessions"]
        workout_id = stored["workout_id"]
    return client.put(f"{SESSIONS}/{workout_id}/rpe", json={"srpe": srpe}).status_code


def history_row(client: TestClient) -> dict[str, object]:  # noqa: F811
    [row] = client.get(f"{USER}/history").json()["activities"]
    return row


def test_it_is_stored_unrated_with_its_sets_and_adds_no_load(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    watch = (LoggedSet(exercise_id="back_squat", weight_kg=60, reps=5),)
    monkeypatch.setattr(garmin_sync, "read_strength_sets", lambda _: watch)

    result = client.post(SYNC, json={}).json()

    # Only the yoga session, which also has no RPE, is still left out.
    assert (result["workouts_upserted"], result["workouts_skipped"]["without_rpe"]) == (1, 1)
    assert owner_query(STORED, PERSONAL) == [(None, False)]
    [stored] = client.get(SESSIONS).json()["sessions"]
    assert (stored["srpe"], len(stored["sets"])) == (None, 1)
    assert (history_row(client)["srpe"], history_row(client)["load_au"]) == (None, None)
    assert client.get(f"{USER}/history").json()["week"]["training_load_au"] == 0
    dashboard = client.get(f"{USER}/dashboard").json()
    assert dashboard["days"][-1]["training_load_au"] == 0
    assert dashboard["load"]["edwards_trimp_today"] == 0


def test_once_rated_it_counts_and_a_re_sync_keeps_the_rating(
    client: TestClient,  # noqa: F811
    fake: FakeGarmin,
) -> None:
    client.post(SYNC, json={})

    assert rate(client, 7) == 204

    assert (history_row(client)["srpe"], history_row(client)["load_au"]) == (7, 420)
    assert client.get(f"{USER}/dashboard").json()["days"][-1]["training_load_au"] == 420

    client.post(SYNC, json={})
    assert owner_query(STORED, PERSONAL) == [(7, True)]
    # Rated later in the watch too: the rating given here still wins.
    fake.rpe = {1: 30}
    client.post(SYNC, json={})
    assert owner_query(STORED, PERSONAL) == [(7, True)]
    # A mistake made here can be corrected.
    assert rate(client, 8) == 204
    assert owner_query(STORED, PERSONAL) == [(8, True)]


def test_a_watch_rating_that_arrives_first_is_taken_and_stays_closed(
    client: TestClient,  # noqa: F811
    fake: FakeGarmin,
) -> None:
    client.post(SYNC, json={})
    fake.rpe = {1: 60}
    client.post(SYNC, json={})

    assert owner_query(STORED, PERSONAL) == [(6, False)]
    assert rate(client, 9) == 409
    # Garmin no longer reporting it does not erase it.
    fake.rpe = {}
    client.post(SYNC, json={})
    assert owner_query(STORED, PERSONAL) == [(6, False)]


@pytest.mark.parametrize("user", ["demo-optimo", "demo-doble"])
def test_a_demo_session_cannot_be_rated(client: TestClient, user: str) -> None:  # noqa: F811
    url = f"/api/v1/users/{user}/strength-sessions"
    [first, *_] = client.get(url).json()["sessions"]

    response = client.put(f"{url}/{first['workout_id']}/rpe", json={"srpe": 7})

    assert (response.status_code, response.json()) == (403, {"detail": "DEMO_READ_ONLY"})


def test_unknown_sessions_and_other_disciplines_are_not_found(
    client: TestClient,  # noqa: F811
    fake: FakeGarmin,
) -> None:
    assert rate(client, workout_id=str(uuid4())) == 404
    fake.activities = [activity(3, "yoga", TODAY)]
    fake.rpe = {3: 40}
    client.post(SYNC, json={})
    assert rate(client, workout_id=str(history_row(client)["workout_id"])) == 404


@pytest.mark.parametrize("body", [{"srpe": 0}, {"srpe": 11}, {"srpe": 7, "note": "texto"}, {}])
def test_only_a_closed_rating_is_accepted(
    client: TestClient,  # noqa: F811
    body: dict[str, object],
) -> None:
    client.post(SYNC, json={})
    [stored] = client.get(SESSIONS).json()["sessions"]

    response = client.put(f"{SESSIONS}/{stored['workout_id']}/rpe", json=body)

    assert response.status_code == 422
    assert owner_query(STORED, PERSONAL) == [(None, False)]


@pytest.mark.parametrize("discipline", ["running", "mobility"])
def test_only_gym_sessions_may_be_stored_without_rpe(discipline: str) -> None:
    with pytest.raises(Exception, match="chk_workouts_unrated_strength"):
        owner_query(
            "INSERT INTO workouts (user_id, workout_date, started_at, discipline, duration_min,"
            " source_device, distance_m, hr_avg_bpm, primary_zone, speed_cv, zone_minutes)"
            " VALUES (%s, '2026-03-15', now(), %s, 30, 'test', 5000, 140, 'Z2', 0.1,"
            ' \'{"z1":0,"z2":30,"z3":0,"z4":0,"z5":0}\')',
            PERSONAL,
            discipline,
        )
