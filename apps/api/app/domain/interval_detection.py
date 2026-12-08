"""Whether a run was an interval session: doc 13 §3.2. Pace only, never heart rate."""

from bisect import bisect_left
from itertools import groupby

from app.domain.grade_adjusted_pace import flat_distances, graded_segments
from app.domain.run_detail import BREAK_LAPS, MIN_INTERVAL_REPS, RunLap, RunSample, is_interval_run

BLOCK_S = 10
# The fast blocks must be on average this much faster than the slow ones.
MIN_SPEED_RATIO = 1.25
# Slower than this is standing: left out like a watch pause, so traffic stops are not rests.
STANDING_MPS = 0.5
MIN_REP_S = 30
MAX_REP_S = 600


def _moving(samples: list[RunSample], distances: list[float]) -> tuple[list[float], list[float]]:
    """Running time and distance at every record, without the stretches spent standing."""
    timers, covered = [0.0], [0.0]
    previous_s = previous_m = previous_d = 0.0
    for sample, distance in zip(samples, distances, strict=True):
        elapsed = sample.timer_s - previous_s
        if elapsed > 0 and (sample.distance_m - previous_m) / elapsed >= STANDING_MPS:
            timers.append(timers[-1] + elapsed)
            covered.append(covered[-1] + distance - previous_d)
        previous_s, previous_m, previous_d = sample.timer_s, sample.distance_m, distance
    return timers, covered


def _block_speeds(samples: list[RunSample]) -> list[float]:
    """Mean speed of every full block of running time, on flat-equivalent distance when
    the recording has altitude (so hills are not read as repetitions)."""
    segments = graded_segments(samples)
    distances = (
        flat_distances(samples, segments)
        if segments is not None
        else [sample.distance_m for sample in samples]
    )
    timers, distances = _moving(samples, distances)

    def distance_at(timer_s: float) -> float:
        i = bisect_left(timers, timer_s)
        if i == 0:
            return distances[0]
        share = (timer_s - timers[i - 1]) / (timers[i] - timers[i - 1])
        return distances[i - 1] + share * (distances[i] - distances[i - 1])

    blocks = int(timers[-1] // BLOCK_S)
    return [
        (distance_at((i + 1) * BLOCK_S) - distance_at(i * BLOCK_S)) / BLOCK_S for i in range(blocks)
    ]


def _otsu_threshold(speeds: list[float]) -> float | None:
    """The cut that separates two speed classes best (Otsu, 1979); None if all are equal."""
    ordered = sorted(speeds)
    total, count = sum(ordered), len(ordered)
    best, threshold, slow_sum = 0.0, None, 0.0
    for i in range(1, count):
        slow_sum += ordered[i - 1]
        if ordered[i] == ordered[i - 1]:
            continue
        gap = (total - slow_sum) / (count - i) - slow_sum / i
        between = i * (count - i) * gap**2
        if between > best:
            best, threshold = between, (ordered[i - 1] + ordered[i]) / 2
    return threshold


def speed_intervals(samples: list[RunSample]) -> bool:
    """At least three fast stretches of 30 s to 10 min, clearly faster than the rest."""
    speeds = _block_speeds(samples)
    threshold = _otsu_threshold(speeds)
    if threshold is None:
        return False
    fast = [speed for speed in speeds if speed > threshold]
    slow = [speed for speed in speeds if speed <= threshold]
    if sum(fast) / len(fast) < MIN_SPEED_RATIO * sum(slow) / len(slow):
        return False
    lengths = [
        sum(1 for _ in group) * BLOCK_S
        for is_fast, group in groupby(speed > threshold for speed in speeds)
        if is_fast
    ]
    return sum(MIN_REP_S <= length <= MAX_REP_S for length in lengths) >= MIN_INTERVAL_REPS


def detect_intervals(laps: list[RunLap], samples: list[RunSample]) -> bool:
    """Watch laps first; pace only when the watch recorded no recovery lap at all."""
    if is_interval_run(laps):
        return True
    if any(lap.intensity in BREAK_LAPS for lap in laps):
        return False
    return speed_intervals(samples)
