"""Doc 13 §3.2: laps first, then pace. Invented speed profiles only."""

import pytest

from app.domain.interval_detection import detect_intervals, speed_intervals
from app.domain.run_detail import RunLap, RunSample

type Profile = list[tuple[int, float]]


def samples(profile: Profile) -> list[RunSample]:
    """One record per second from (seconds, m/s) stretches."""
    speeds = [speed for seconds, speed in profile for _ in range(seconds)]
    distance, records = 0.0, [RunSample(0, 0)]
    for second, speed in enumerate(speeds, start=1):
        distance += speed
        records.append(RunSample(second, distance))
    return records


SERIES = [(600, 2.8), *[(120, 4.2), (90, 2.2)] * 6, (300, 2.6)]
FARTLEK = [(600, 2.7), (60, 4.0), (120, 2.7), (180, 3.7), (90, 2.6), (45, 4.2), (600, 2.7)]


@pytest.mark.parametrize(
    ("profile", "expected"),
    [
        pytest.param(SERIES, True, id="INT-01 series"),
        pytest.param(FARTLEK, True, id="fartlek"),
        pytest.param([(600, 2.7), *[(60, 3.0), (60, 3.1)] * 20], False, id="INT-02 steady"),
        pytest.param([(900, 2.6), (1200, 3.6), (600, 2.5)], False, id="INT-03 tempo"),
        pytest.param([(1800, 2.8), *[(20, 4.5), (60, 2.5)] * 6], False, id="INT-04 strides"),
        pytest.param(
            [(600, 2.8), *[(240, 4.0), (180, 2.2)] * 2, (300, 2.6)], False, id="INT-05 two reps"
        ),
        pytest.param([(300, 1.5), *[(60, 2.6), (90, 1.5)] * 8], True, id="INT-06 run-walk"),
        pytest.param([*[(300, 2.8), (40, 0.0)] * 5], False, id="easy run with traffic stops"),
        pytest.param([(900, 3.0)], False, id="one pace"),
        pytest.param([(5, 3.0)], False, id="too short"),
        pytest.param([], False, id="no records"),
    ],
)
def test_speed_intervals(profile: Profile, expected: bool) -> None:
    assert speed_intervals(samples(profile) if profile else []) is expected


def laps(*intensities: str) -> list[RunLap]:
    return [RunLap(intensity) for intensity in intensities]


@pytest.mark.parametrize(
    ("recorded", "profile", "expected"),
    [
        pytest.param(laps(*("active", "recovery") * 4), [(900, 3.0)], True, id="INT-07 laps"),
        pytest.param(laps(*["active"] * 8), SERIES, True, id="auto laps, fast blocks"),
        pytest.param(laps(*["active"] * 8), [(900, 3.0)], False, id="auto laps, steady"),
        pytest.param([], SERIES, True, id="no laps"),
        pytest.param(laps("active", "rest", "active"), SERIES, False, id="two recorded reps"),
    ],
)
def test_detect_intervals(recorded: list[RunLap], profile: Profile, expected: bool) -> None:
    assert detect_intervals(recorded, samples(profile)) is expected


def test_a_hill_run_at_even_effort_is_not_intervals() -> None:
    # Slower uphill and faster downhill: 800 m each way at +4 % and -4 %.
    flat_only, hilly = [RunSample(0, 0)], [RunSample(0, 0, altitude_m=100.0)]
    timer_s, distance, altitude = 0, 0.0, 100.0
    for speed, grade in [(2.43, 0.04), (3.73, -0.04)] * 4:
        for _ in range(int(800 / speed)):
            timer_s, distance, altitude = timer_s + 1, distance + speed, altitude + grade * speed
            flat_only.append(RunSample(timer_s, distance))
            hilly.append(RunSample(timer_s, distance, altitude_m=altitude))

    assert speed_intervals(flat_only)
    assert not speed_intervals(hilly)
