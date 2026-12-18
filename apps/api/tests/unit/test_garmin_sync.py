from collections.abc import Callable
from datetime import date

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api import garmin as garmin_api
from app.api.garmin import get_transport
from app.api.users import get_pool
from app.config import Settings
from app.domain.run_detail import IntervalSet
from app.garmin import mapping
from app.garmin.client import PAGE_SIZE, TOKEN_PATH, GarminClient, GarminError
from app.garmin.fit import FitRun, _samples, read_run
from app.main import create_app
from app.services.garmin_sync import fetch_snapshot
from tests.garmin_fixtures import (
    API_KEY,
    BEARER,
    INTERVAL_LAPS,
    FakeGarmin,
    activity,
    fit_zip,
)

URL = "/api/v1/garmin/sync"
TODAY = date(2000, 3, 15)
BASE_URL = "https://garmin.test"


def client_with(fake: FakeGarmin, token: str = API_KEY) -> TestClient:
    settings = Settings(
        app_env="local",
        enable_personal_profile=True,
        garmin_personal_api_token=token,
        garmin_personal_api_base_url=BASE_URL,
    )
    app = create_app(settings)
    app.dependency_overrides[get_transport] = fake.transport
    app.dependency_overrides[get_pool] = lambda: None
    return TestClient(app)


@pytest.mark.parametrize(
    ("app_env", "enabled"), [("production", True), ("local", False), ("production", False)]
)
def test_endpoint_is_not_found_without_the_personal_profile(app_env: str, enabled: bool) -> None:
    client = TestClient(create_app(Settings(app_env=app_env, enable_personal_profile=enabled)))

    for response in (client.post(URL, json={}), client.get(URL)):
        assert response.status_code == 404
        assert response.json()["detail"] == "Not Found"


@pytest.mark.parametrize("body", [{"days": 15}, {"days": "all"}, {"note": "texto"}])
def test_only_closed_inputs(body: dict[str, object]) -> None:
    fake = FakeGarmin(TODAY)

    assert client_with(fake).post(URL, json=body).status_code == 422
    assert fake.requests == []


def test_missing_token_calls_nothing() -> None:
    fake = FakeGarmin(TODAY)

    response = client_with(fake, token="").post(URL, json={})

    assert response.status_code == 503
    assert response.json()["detail"] == "GARMIN_NOT_CONFIGURED"
    assert fake.requests == []


def test_a_sync_without_the_personal_profile_row_is_404(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(garmin_api, "store_snapshot", lambda pool, snapshot: None)

    response = client_with(FakeGarmin(TODAY)).post(URL, json={})

    assert response.status_code == 404
    assert response.json()["detail"] == "PROFILE_NOT_FOUND"


@pytest.mark.parametrize(("failing_path", "status"), [(TOKEN_PATH, 401), ("/hrv-service/", 429)])
def test_upstream_errors_expose_only_the_status_code(
    failing_path: str, status: int, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level("DEBUG")
    fake = FakeGarmin(TODAY, failing_path=failing_path, status=status)

    response = client_with(fake).post(URL, json={})

    assert response.status_code == 502
    assert response.json()["detail"] == f"GARMIN_UPSTREAM_{status}"
    assert API_KEY not in caplog.text
    assert BEARER not in caplog.text


def unreachable(_: httpx.Request) -> httpx.Response:
    raise httpx.ConnectError("no network")


@pytest.mark.parametrize(
    ("handler", "detail"),
    [
        (lambda _: httpx.Response(200, text=""), "GARMIN_INVALID_RESPONSE"),
        (unreachable, "GARMIN_UNREACHABLE"),
    ],
)
def test_token_exchange_failures(
    handler: Callable[[httpx.Request], httpx.Response], detail: str
) -> None:
    client = GarminClient(API_KEY, BASE_URL, httpx.MockTransport(handler))

    with pytest.raises(GarminError, match=detail), client:
        pass


def test_unexpected_payload_is_rejected_without_quoting_it() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text=BEARER if request.method == "POST" else '"secret-value"')

    transport = httpx.MockTransport(handler)

    with (
        GarminClient(API_KEY, BASE_URL, transport) as client,
        pytest.raises(GarminError) as failure,
    ):
        client.daily_sleep(TODAY)

    assert failure.value.detail == "GARMIN_INVALID_RESPONSE"
    assert failure.value.__suppress_context__


def test_snapshot_maps_values_and_never_invents_missing_ones() -> None:
    fake = FakeGarmin(TODAY)

    with GarminClient(API_KEY, BASE_URL, fake.transport()) as client:
        snapshot = fetch_snapshot(client, 7, TODAY)

    yesterday, today = snapshot.biometrics
    assert (today.sleep_hours, today.hrv_ms, today.hr_rest_bpm) == (7.5, 64, 48)
    assert (yesterday.sleep_hours, yesterday.hrv_ms, yesterday.hr_rest_bpm) == (None, None, 50)
    [strength] = snapshot.workouts
    assert strength.external_activity_id == "garmin:1"
    assert (strength.discipline, strength.srpe, strength.duration_min) == ("strength", 7, 60)
    assert strength.zone_minutes == {"z1": 1, "z2": 2, "z3": 3, "z4": 4, "z5": 5}
    assert (strength.primary_zone, strength.source_device) == ("Z5", "GARMIN")
    assert strength.started_at.isoformat() == "2000-03-15T07:30:00+00:00"
    assert snapshot.skipped.model_dump() == {
        "running_without_speed_cv": 0,
        "without_rpe": 1,
        "unsupported_type": 1,
        "incomplete_data": 2,
    }
    assert snapshot.hr_max == 188
    assert (snapshot.start, snapshot.end) == (date(2000, 3, 9), TODAY)
    assert fake.requests[0].headers["Authorization"] == f"ApiKey {API_KEY}"
    assert {r.headers["Authorization"] for r in fake.requests[1:]} == {f"Bearer {BEARER}"}


def test_activity_search_reads_every_page() -> None:
    fake = FakeGarmin(TODAY)
    fake.activities = [activity(i, "golf", TODAY) for i in range(1, PAGE_SIZE + 2)]

    with GarminClient(API_KEY, BASE_URL, fake.transport()) as client:
        assert len(client.activities(TODAY, TODAY)) == PAGE_SIZE + 1


@pytest.mark.parametrize(
    ("raw", "rpe"), [(None, None), (0, None), (7, None), (10, 1), (100, 10), (110, None)]
)
def test_session_rpe(raw: int | None, rpe: int | None) -> None:
    assert mapping.session_rpe(raw) == rpe


def run_snapshot(fake: FakeGarmin):
    zones = {f"hrTimeInZone_{zone}": 60.0 for zone in range(1, 6)}
    fake.activities = [activity(9, "running", TODAY, distance=10000.0, averageHR=140.0, **zones)]
    fake.rpe = {9: 50}
    with GarminClient(API_KEY, BASE_URL, fake.transport()) as client:
        return fetch_snapshot(client, 7, TODAY)


def test_run_is_stored_with_the_speed_cv_of_its_fit_file() -> None:
    [run] = run_snapshot(FakeGarmin(TODAY)).workouts

    assert (run.discipline, run.speed_cv) == ("running", 0.3333)


@pytest.mark.parametrize(
    ("laps", "is_interval"),
    [(INTERVAL_LAPS, True), ((), False), (("active",) * 8, False)],
    ids=["interval workout", "no laps", "auto laps"],
)
def test_run_is_marked_as_intervals_from_its_fit_laps(
    laps: tuple[str, ...], is_interval: bool
) -> None:
    fake = FakeGarmin(TODAY)
    fake.laps = laps

    [run] = run_snapshot(fake).workouts

    assert run.is_interval is is_interval
    # The repetitions are stored too, for the generated session name.
    assert run.run_detail.intervals == (IntervalSet(3, 400.0) if is_interval else None)


@pytest.mark.parametrize("speeds", [[], [3.0], [0.0, 0.0]])
def test_run_without_a_derivable_speed_cv_is_not_stored(speeds: list[float]) -> None:
    fake = FakeGarmin(TODAY)
    fake.speeds = speeds

    snapshot = run_snapshot(fake)

    assert snapshot.workouts == []
    assert snapshot.skipped.running_without_speed_cv == 1


@pytest.mark.parametrize("content", [b"", b"not a zip", fit_zip([2.0, 4.0])[:40]])
def test_unreadable_activity_file_has_no_speeds(content: bytes) -> None:
    assert read_run(content) == FitRun()


def test_fit_file_gives_positions_totals_and_time_without_pauses() -> None:
    run = read_run(fit_zip([3.0, 3.0, 3.0], pause_s=100))

    assert [sample.timer_s for sample in run.samples] == [0, 1, 2]
    last = run.samples[-1]
    assert (last.distance_m, last.hr_bpm, last.cadence_spm) == (9.0, 150, 170)
    assert 0 < last.lat < 1
    assert (run.totals.ascent_m, run.totals.descent_m) == (12, 9)


def test_fit_timer_stays_monotonic_during_pauses_and_after_final_stop() -> None:
    from datetime import UTC, datetime, timedelta

    t0 = datetime(2026, 12, 7, 8, 0, 0, tzinfo=UTC)
    events = [
        {"event": "timer", "event_type": "stop_all", "timestamp": t0 + timedelta(seconds=100)},
        {"event": "timer", "event_type": "start", "timestamp": t0 + timedelta(seconds=160)},
        {"event": "timer", "event_type": "stop_all", "timestamp": t0 + timedelta(seconds=260)},
    ]
    records = [
        {"timestamp": t0, "distance": 0.0, "heart_rate": 120},
        {"timestamp": t0 + timedelta(seconds=100), "distance": 300.0, "heart_rate": 150},
        {"timestamp": t0 + timedelta(seconds=125), "distance": 300.0, "heart_rate": 130},
        {"timestamp": t0 + timedelta(seconds=161), "distance": 303.0, "heart_rate": 135},
        {"timestamp": t0 + timedelta(seconds=260), "distance": 600.0, "heart_rate": 155},
        {"timestamp": t0 + timedelta(seconds=305), "distance": 602.0, "heart_rate": 115},
    ]

    assert [s.timer_s for s in _samples(records, events)] == [
        0.0,
        100.0,
        100.0,
        101.0,
        200.0,
        200.0,
    ]
