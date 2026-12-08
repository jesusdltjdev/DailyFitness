"""Grade-adjusted pace (GAP) of a recorded run: doc 13 §3.1.

Informative only. It never enters EF, Pa:Hr, load or any guardrail.
"""

from bisect import bisect_left
from dataclasses import dataclass

from app.domain.numeric import round_half_up
from app.domain.run_detail import RunSample

SEGMENT_M = 100.0
# A shorter tail joins the segment before it.
MIN_TAIL_M = 50.0
MIN_DISTANCE_M = 200.0
# Downhill credit stops at -10 %: steeper than that, street running is not the treadmill.
MIN_GRADE = -0.10
MAX_GRADE = 0.30


@dataclass(frozen=True, slots=True)
class Segment:
    start_m: float
    end_m: float
    # Flat metres that cost the same as one metre of this segment.
    factor: float


def _running_cost(grade: float) -> float:
    """Minetti et al. (2002), J/kg/m."""
    return (
        155.4 * grade**5 - 30.4 * grade**4 - 43.3 * grade**3 + 46.3 * grade**2 + 19.5 * grade + 3.6
    )


def adjustment_factor(grade: float) -> float:
    return _running_cost(min(max(grade, MIN_GRADE), MAX_GRADE)) / _running_cost(0.0)


def _edges(total_m: float) -> list[float]:
    edges = [i * SEGMENT_M for i in range(int(total_m // SEGMENT_M) + 1)]
    if total_m - edges[-1] < MIN_TAIL_M:
        edges[-1] = total_m
    else:
        edges.append(total_m)
    return edges


def _altitude_at(samples: list[RunSample], distances: list[float], metres: float) -> float | None:
    """Interpolated between the two records around `metres`."""
    index = bisect_left(distances, metres)
    if index == 0:
        return samples[0].altitude_m
    if index == len(samples):
        return samples[-1].altitude_m
    before, after = samples[index - 1], samples[index]
    if before.altitude_m is None or after.altitude_m is None:
        return None
    share = (metres - before.distance_m) / (after.distance_m - before.distance_m)
    return before.altitude_m + share * (after.altitude_m - before.altitude_m)


def graded_segments(samples: list[RunSample]) -> list[Segment] | None:
    """None when a boundary has no altitude or the run is too short to grade."""
    if not samples or samples[-1].distance_m < MIN_DISTANCE_M:
        return None
    distances = [sample.distance_m for sample in samples]
    edges = _edges(distances[-1])
    altitudes = [_altitude_at(samples, distances, edge) for edge in edges]
    segments = []
    for i in range(len(edges) - 1):
        low, high = altitudes[i], altitudes[i + 1]
        if low is None or high is None:
            return None
        grade = (high - low) / (edges[i + 1] - edges[i])
        segments.append(Segment(edges[i], edges[i + 1], adjustment_factor(grade)))
    return segments


def flat_distances(samples: list[RunSample], segments: list[Segment]) -> list[float]:
    """The flat-equivalent distance covered at every record."""
    starts = [segment.start_m for segment in segments]
    covered = [0.0]
    for segment in segments:
        covered.append(covered[-1] + (segment.end_m - segment.start_m) * segment.factor)
    result = []
    for sample in samples:
        i = max(bisect_left(starts, sample.distance_m) - 1, 0)
        result.append(covered[i] + (sample.distance_m - starts[i]) * segments[i].factor)
    return result


def grade_adjusted_pace(samples: list[RunSample]) -> float | None:
    """Seconds per kilometre of the whole run on flat ground; None without elevation."""
    segments = graded_segments(samples)
    if segments is None:
        return None
    flat_m = sum((s.end_m - s.start_m) * s.factor for s in segments)
    return round_half_up(samples[-1].timer_s / flat_m * 1000, 1)
