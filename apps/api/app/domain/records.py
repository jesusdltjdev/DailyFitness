"""Running personal bests over every recorded run. Ties keep the earliest one."""

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

from app.domain.history import pace_s_per_km
from app.domain.numeric import require_positive, round_half_up

type RunRecordKind = Literal[
    "longest_distance", "longest_duration", "best_pace_5k", "best_pace_10k"
]


@dataclass(frozen=True, slots=True)
class RecordedRun:
    key: str
    date: date
    duration_min: float
    distance_m: float


@dataclass(frozen=True, slots=True)
class RunRecord:
    kind: RunRecordKind
    run: RecordedRun
    pace_s_per_km: float


@dataclass(frozen=True, slots=True)
class RunningWeek:
    start: date
    end: date
    distance_m: float
    runs: int


# (kind, shortest run that qualifies). The paces are whole-run averages: a faster stretch
# inside a longer run does not count.
_RULES: tuple[tuple[RunRecordKind, float], ...] = (
    ("longest_distance", 0.0),
    ("longest_duration", 0.0),
    ("best_pace_5k", 5_000.0),
    ("best_pace_10k", 10_000.0),
)


def _score(kind: RunRecordKind, run: RecordedRun) -> float:
    """The value each record maximises."""
    if kind == "longest_distance":
        return run.distance_m
    if kind == "longest_duration":
        return run.duration_min
    return run.distance_m / run.duration_min


def _record(kind: RunRecordKind, run: RecordedRun) -> RunRecord:
    pace = pace_s_per_km(duration_min=run.duration_min, distance_m=run.distance_m)
    return RunRecord(kind, run, pace)


def compute_run_records(runs: list[RecordedRun] | tuple[RecordedRun, ...]) -> tuple[RunRecord, ...]:
    """Only the kinds that some run qualifies for."""
    for run in runs:
        require_positive(duration_min=run.duration_min, distance_m=run.distance_m)
    # max() keeps the first of equals, so the oldest run goes first.
    oldest_first = sorted(runs, key=lambda run: (run.date, run.key))
    return tuple(
        _record(kind, max(eligible, key=lambda run: _score(kind, run)))
        for kind, shortest_m in _RULES
        if (eligible := [run for run in oldest_first if run.distance_m >= shortest_m])
    )


def compute_longest_week(runs: list[RecordedRun] | tuple[RecordedRun, ...]) -> RunningWeek | None:
    """The Monday-Sunday week with most running distance."""
    weeks: dict[date, list[float]] = {}
    for run in runs:
        require_positive(distance_m=run.distance_m)
        monday = run.date - timedelta(days=run.date.weekday())
        weeks.setdefault(monday, []).append(run.distance_m)
    if not weeks:
        return None
    start = max(sorted(weeks), key=lambda monday: sum(weeks[monday]))
    return RunningWeek(
        start=start,
        end=start + timedelta(days=6),
        distance_m=round_half_up(sum(weeks[start]), 1),
        runs=len(weeks[start]),
    )
