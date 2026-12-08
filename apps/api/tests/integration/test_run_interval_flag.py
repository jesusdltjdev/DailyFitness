"""Interval mark of a run: detected on sync, set by hand for good, closed on demo profiles."""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from tests.garmin_fixtures import INTERVAL_LAPS, FakeGarmin, activity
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
RUNS = f"/api/v1/users/{PERSONAL}/runs"
LAPS = ("warmup", *("active", "recovery") * 4, "cooldown")
FARTLEK = [2.7] * 300 + ([4.0] * 60 + [2.6] * 90) * 3 + [2.7] * 300


@pytest.fixture
def fake() -> FakeGarmin:
    watch = FakeGarmin(TODAY)
    zones = {f"hrTimeInZone_{zone}": 60.0 for zone in range(1, 6)}
    watch.activities = [activity(9, "running", TODAY, distance=10000.0, averageHR=140.0, **zones)]
    watch.rpe = {9: 60}
    return watch


@pytest.fixture(autouse=True)
def clean() -> Iterator[None]:
    yield
    clean_personal_rows()


def synced_run(client: TestClient) -> dict:  # noqa: F811
    assert client.post(SYNC, json={}).status_code == 200
    [run] = client.get(RUNS).json()["runs"]
    return client.get(f"{RUNS}/{run['run_id']}").json()


def mark(client: TestClient, run_id: str, body: object, base: str = RUNS) -> int:  # noqa: F811
    return client.put(f"{base}/{run_id}/interval", json=body).status_code


@pytest.mark.parametrize(
    ("laps", "speeds", "expected"),
    [
        pytest.param(LAPS, [3.0] * 600, True, id="laps"),
        pytest.param((), FARTLEK, True, id="fartlek"),
        pytest.param((), [3.0, 3.1] * 600, False, id="steady"),
    ],
)
def test_the_sync_detects_intervals(
    client: TestClient,  # noqa: F811
    fake: FakeGarmin,
    laps: tuple[str, ...],
    speeds: list[float],
    expected: bool,
) -> None:
    fake.laps, fake.speeds = laps, speeds

    run = synced_run(client)

    assert (run["is_interval"], run["interval_origin"]) == (expected, "auto")
    # The invented recording has no elevation.
    assert run["gap_s_per_km"] is None


@pytest.mark.parametrize("manual", [False, True])
def test_a_manual_mark_survives_a_re_sync(
    client: TestClient,  # noqa: F811
    fake: FakeGarmin,
    manual: bool,
) -> None:
    fake.laps = () if manual else INTERVAL_LAPS
    run_id = synced_run(client)["summary"]["run_id"]

    assert mark(client, run_id, {"is_interval": manual}) == 204
    run = synced_run(client)

    assert (run["is_interval"], run["interval_origin"]) == (manual, "manual")


def clear(client: TestClient, run_id: str, base: str = RUNS) -> int:  # noqa: F811
    return client.delete(f"{base}/{run_id}/interval").status_code


@pytest.mark.parametrize("detected", [False, True])
def test_clearing_a_mark_restores_the_automatic_result(
    client: TestClient,  # noqa: F811
    fake: FakeGarmin,
    detected: bool,
) -> None:
    fake.laps = INTERVAL_LAPS if detected else ()
    run_id = synced_run(client)["summary"]["run_id"]
    # Marked twice: the second mark must not overwrite the kept automatic result.
    assert mark(client, run_id, {"is_interval": not detected}) == 204
    assert mark(client, run_id, {"is_interval": not detected}) == 204

    assert clear(client, run_id) == 204
    run = client.get(f"{RUNS}/{run_id}").json()

    assert (run["is_interval"], run["interval_origin"]) == (detected, "auto")


def test_clearing_restores_what_the_latest_sync_detected(
    client: TestClient,  # noqa: F811
    fake: FakeGarmin,
) -> None:
    fake.laps = ()
    run_id = synced_run(client)["summary"]["run_id"]
    assert mark(client, run_id, {"is_interval": False}) == 204
    fake.laps = INTERVAL_LAPS
    synced_run(client)

    assert clear(client, run_id) == 204

    assert client.get(f"{RUNS}/{run_id}").json()["is_interval"] is True


def test_clearing_an_unknown_run_is_not_found(client: TestClient) -> None:  # noqa: F811
    synced_run(client)

    assert clear(client, str(uuid4())) == 404


def test_only_a_boolean_for_an_existing_run_is_accepted(client: TestClient) -> None:  # noqa: F811
    run_id = synced_run(client)["summary"]["run_id"]

    for body in ({"is_interval": "yes"}, {"is_interval": True, "note": "x"}, {}):
        assert mark(client, run_id, body) == 422
    assert mark(client, str(uuid4()), {"is_interval": True}) == 404


def test_a_demo_run_cannot_be_marked(client: TestClient) -> None:  # noqa: F811
    demo = "/api/v1/users/demo-optimo/runs"
    run_id = client.get(demo).json()["runs"][0]["run_id"]
    stored = "SELECT is_interval, interval_origin FROM workouts WHERE id = %s"
    before = owner_query(stored, run_id)

    assert mark(client, run_id, {"is_interval": not before[0][0]}, demo) == 403
    assert mark(client, run_id, {"is_interval": True}) == 404
    assert clear(client, run_id, demo) == 403
    assert clear(client, run_id) == 404
    assert owner_query(stored, run_id) == before
