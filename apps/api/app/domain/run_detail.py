"""Per-kilometre splits and a size-bounded series of one recorded run."""

from dataclasses import dataclass
from statistics import median

from app.domain.numeric import round_half_up

SPLIT_M = 1000.0
MAX_SERIES_POINTS = 600
# A shorter tail after the last full kilometre is GPS noise, not a split.
MIN_PARTIAL_SPLIT_M = 50.0
# Doc 02 §2.2 excludes the first 5-10 minutes of warm-up from the Pa:Hr halves.
WARMUP_S = 600.0
# FIT lap intensities. Doc 13 §3.2, level 1: laps only, no speed thresholds.
WORK_LAPS = frozenset({"active", "interval"})
BREAK_LAPS = frozenset({"rest", "recovery"})
MIN_INTERVAL_REPS = 3
# DailyFitness conventions to read the length of the repetitions.
REP_TIME_STEP_S = 15
REP_TIME_TOLERANCE_S = 1.5
REP_DISTANCE_STEP_M = 100
REP_DISTANCE_TOLERANCE = 0.03


@dataclass(frozen=True, slots=True)
class RunSample:
    """One watch record. `timer_s` is the running time, without pauses."""

    timer_s: float
    distance_m: float
    lat: float | None = None
    lon: float | None = None
    hr_bpm: float | None = None
    speed_mps: float | None = None
    cadence_spm: float | None = None
    altitude_m: float | None = None
    power_w: float | None = None


@dataclass(frozen=True, slots=True)
class RunSplit:
    distance_m: float
    duration_s: float
    hr_avg_bpm: float | None


@dataclass(frozen=True, slots=True)
class RunTotals:
    ascent_m: float | None = None
    descent_m: float | None = None
    cadence_avg_spm: float | None = None
    cadence_max_spm: float | None = None
    power_avg_w: float | None = None
    power_max_w: float | None = None


@dataclass(frozen=True, slots=True)
class RunLap:
    """One watch lap. `intensity` is the FIT value."""

    intensity: str
    distance_m: float | None = None
    duration_s: float | None = None


@dataclass(frozen=True, slots=True)
class IntervalSet:
    """The repetitions of an interval run. At most one of the two lengths is set."""

    reps: int
    rep_distance_m: float | None = None
    rep_duration_s: float | None = None


@dataclass(frozen=True, slots=True)
class RunDetail:
    totals: RunTotals
    splits: list[RunSplit]
    series: list[RunSample]
    # None for steady runs and for recordings synced before it was stored.
    intervals: IntervalSet | None = None


def _split(distance_m: float, duration_s: float, heart_rates: list[float]) -> RunSplit:
    hr_avg = round_half_up(sum(heart_rates) / len(heart_rates), 1) if heart_rates else None
    return RunSplit(round_half_up(distance_m, 1), round_half_up(duration_s, 1), hr_avg)


def compute_splits(samples: list[RunSample]) -> list[RunSplit]:
    """Kilometre boundaries are interpolated between the two records around them."""
    splits: list[RunSplit] = []
    heart_rates: list[float] = []
    start_s = previous_s = previous_m = 0.0
    for sample in samples:
        while sample.distance_m >= SPLIT_M * (len(splits) + 1):
            boundary_m = SPLIT_M * (len(splits) + 1)
            share = (boundary_m - previous_m) / (sample.distance_m - previous_m)
            boundary_s = previous_s + share * (sample.timer_s - previous_s)
            splits.append(_split(SPLIT_M, boundary_s - start_s, heart_rates))
            start_s, heart_rates = boundary_s, []
        if sample.hr_bpm is not None:
            heart_rates.append(sample.hr_bpm)
        previous_s, previous_m = sample.timer_s, sample.distance_m
    remainder_m = previous_m - SPLIT_M * len(splits)
    if remainder_m >= MIN_PARTIAL_SPLIT_M:
        splits.append(_split(remainder_m, previous_s - start_s, heart_rates))
    return splits


@dataclass(frozen=True, slots=True)
class HalfSplits:
    """The run after the warm-up, cut in two halves of equal running time."""

    half1_distance_m: float
    half1_duration_min: float
    half1_hr_avg: float
    half2_distance_m: float
    half2_duration_min: float
    half2_hr_avg: float


def _distance_at(samples: list[RunSample], timer_s: float) -> float:
    """Interpolated between the two records around `timer_s`."""
    previous_s = previous_m = 0.0
    for sample in samples:
        if sample.timer_s >= timer_s:
            span = sample.timer_s - previous_s
            share = (timer_s - previous_s) / span if span > 0 else 1.0
            return previous_m + share * (sample.distance_m - previous_m)
        previous_s, previous_m = sample.timer_s, sample.distance_m
    return previous_m


def compute_half_splits(samples: list[RunSample]) -> HalfSplits | None:
    """None when nothing follows the warm-up or a half lacks distance or heart rate."""
    if not samples or samples[-1].timer_s <= WARMUP_S:
        return None
    end_s = samples[-1].timer_s
    middle_s = (WARMUP_S + end_s) / 2
    halves: list[float] = []
    for start_s, stop_s in ((WARMUP_S, middle_s), (middle_s, end_s)):
        heart_rates = [
            s.hr_bpm for s in samples if s.hr_bpm is not None and start_s < s.timer_s <= stop_s
        ]
        distance_m = round_half_up(
            _distance_at(samples, stop_s) - _distance_at(samples, start_s), 1
        )
        duration_min = round_half_up((stop_s - start_s) / 60, 2)
        if not heart_rates or distance_m <= 0 or duration_min <= 0:
            return None
        halves += [distance_m, duration_min, round_half_up(sum(heart_rates) / len(heart_rates), 1)]
    return HalfSplits(*halves)


def _repetitions(laps: list[RunLap]) -> list[list[RunLap]]:
    """Consecutive work laps are one repetition; only a break lap closes it."""
    repetitions: list[list[RunLap]] = []
    recovered = True
    for lap in laps:
        if lap.intensity in BREAK_LAPS:
            recovered = True
        elif lap.intensity in WORK_LAPS:
            if recovered:
                repetitions.append([])
            repetitions[-1].append(lap)
            recovered = False
    return repetitions


def is_interval_run(laps: list[RunLap]) -> bool:
    """Whether the watch recorded repeated work laps separated by recovery laps.

    Auto and manual laps carry no recovery, so they never count.
    """
    return len(_repetitions(laps)) >= MIN_INTERVAL_REPS


def _rep_totals(repetitions: list[list[RunLap]], field: str) -> list[float]:
    """One total per repetition; empty when any lap lacks the value."""
    values = [[getattr(lap, field) for lap in laps] for laps in repetitions]
    if any(value is None or value <= 0 for group in values for value in group):
        return []
    return [sum(group) for group in values]


def _timed_length(durations: list[float]) -> float | None:
    """The watch ends a timed repetition on the exact second."""
    if not durations:
        return None
    length = int(round_half_up(median(durations) / REP_TIME_STEP_S, 0)) * REP_TIME_STEP_S
    exact = all(abs(value - length) <= REP_TIME_TOLERANCE_S for value in durations)
    return float(length) if length > 0 and exact else None


def _measured_length(distances: list[float]) -> float | None:
    """A distance repetition lands close to a round figure, within GPS error."""
    if not distances:
        return None
    length = int(round_half_up(median(distances) / REP_DISTANCE_STEP_M, 0)) * REP_DISTANCE_STEP_M
    close = all(abs(value - length) <= REP_DISTANCE_TOLERANCE * length for value in distances)
    return float(length) if length > 0 and close else None


def compute_intervals(laps: list[RunLap]) -> IntervalSet | None:
    """None when the laps are not an interval workout.

    Both lengths stay empty when the repetitions differ from each other (pyramids, hills).
    """
    repetitions = _repetitions(laps)
    if len(repetitions) < MIN_INTERVAL_REPS:
        return None
    seconds = _timed_length(_rep_totals(repetitions, "duration_s"))
    metres = None if seconds else _measured_length(_rep_totals(repetitions, "distance_m"))
    return IntervalSet(len(repetitions), metres, seconds)


def downsample(samples: list[RunSample]) -> list[RunSample]:
    """At most MAX_SERIES_POINTS evenly spaced records, keeping the first and the last."""
    if len(samples) <= MAX_SERIES_POINTS:
        return list(samples)
    step = (len(samples) - 1) / (MAX_SERIES_POINTS - 1)
    return [samples[round(index * step)] for index in range(MAX_SERIES_POINTS)]


def build_run_detail(
    samples: list[RunSample], totals: RunTotals, intervals: IntervalSet | None = None
) -> RunDetail | None:
    """None when the recording has no distance to describe."""
    if len(samples) < 2 or samples[-1].distance_m <= 0:
        return None
    return RunDetail(totals, compute_splits(samples), downsample(samples), intervals)
