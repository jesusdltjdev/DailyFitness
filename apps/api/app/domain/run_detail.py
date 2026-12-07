"""Per-kilometre splits and a size-bounded series of one recorded run."""

from dataclasses import dataclass

SPLIT_M = 1000.0
MAX_SERIES_POINTS = 600
# A shorter tail after the last full kilometre is GPS noise, not a split.
MIN_PARTIAL_SPLIT_M = 50.0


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
class RunDetail:
    totals: RunTotals
    splits: list[RunSplit]
    series: list[RunSample]


def _split(distance_m: float, duration_s: float, heart_rates: list[float]) -> RunSplit:
    hr_avg = round(sum(heart_rates) / len(heart_rates), 1) if heart_rates else None
    return RunSplit(round(distance_m, 1), round(duration_s, 1), hr_avg)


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


def downsample(samples: list[RunSample]) -> list[RunSample]:
    """At most MAX_SERIES_POINTS evenly spaced records, keeping the first and the last."""
    if len(samples) <= MAX_SERIES_POINTS:
        return list(samples)
    step = (len(samples) - 1) / (MAX_SERIES_POINTS - 1)
    return [samples[round(index * step)] for index in range(MAX_SERIES_POINTS)]


def build_run_detail(samples: list[RunSample], totals: RunTotals) -> RunDetail | None:
    """None when the recording has no distance to describe."""
    if len(samples) < 2 or samples[-1].distance_m <= 0:
        return None
    return RunDetail(totals, compute_splits(samples), downsample(samples))
