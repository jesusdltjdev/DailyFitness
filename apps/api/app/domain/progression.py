"""Training progression windows (PC_04). Reuses the e1RM rules of math engine section 2.5."""

from dataclasses import dataclass
from datetime import date, timedelta

from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.numeric import round_half_up
from app.domain.strength_progression import compute_epley_e1rm, compute_strength_progression

VOLUME_WEEKS = 6
COMPARISON_DAYS = 30
STIMULUS_DAYS = 7


@dataclass(frozen=True, slots=True)
class DatedSet:
    date: date
    workout_id: str
    set: StrengthSetInput


@dataclass(frozen=True, slots=True)
class WeekVolume:
    week_start: date
    distance_km: float
    runs: int


@dataclass(frozen=True, slots=True)
class WeekBest:
    week_start: date
    e1rm_kg: float


@dataclass(frozen=True, slots=True)
class GroupProgress:
    muscle_group: MuscleGroup
    # Last 30 days against the 30 before; None without an exercise present in both.
    relative_progress_pct: float | None
    compared_exercises: int
    # Working sets of the last 7 days (secondary groups count half).
    fractional_sets_7d: float
    sessions_30d: int
    top_exercise_id: str | None
    top_e1rm_kg: float | None
    # Weekly best e1RM of the top exercise; weeks without it are absent.
    trend: tuple[WeekBest, ...]


def _week_starts(as_of: date) -> list[date]:
    monday = as_of - timedelta(days=as_of.weekday())
    return [monday - timedelta(weeks=back) for back in range(VOLUME_WEEKS - 1, -1, -1)]


def weekly_running_volume(
    runs: tuple[tuple[date, float | None], ...], as_of: date
) -> tuple[WeekVolume, ...]:
    """`runs` are (day, metres) pairs; Monday-Sunday weeks ending with the one of `as_of`."""
    weeks = []
    for start in _week_starts(as_of):
        inside = [m for day, m in runs if start <= day <= min(start + timedelta(days=6), as_of)]
        km = round_half_up(sum(m or 0.0 for m in inside) / 1000.0, 1)
        weeks.append(WeekVolume(start, km, len(inside)))
    return tuple(weeks)


def _e1rm(item: StrengthSetInput) -> float | None:
    return None if item.is_warmup else compute_epley_e1rm(weight_kg=item.weight_kg, reps=item.reps)


def _best(sets: list[DatedSet]) -> tuple[str, float] | None:
    values = [(e, s.set.exercise_id) for s in sets if (e := _e1rm(s.set)) is not None]
    if not values:
        return None
    e1rm, exercise_id = max(values)
    return exercise_id, e1rm


def _trend(sets: tuple[DatedSet, ...], exercise_id: str, as_of: date) -> tuple[WeekBest, ...]:
    points = []
    for start in _week_starts(as_of):
        week = [
            s
            for s in sets
            if s.set.exercise_id == exercise_id
            and start <= s.date <= min(start + timedelta(days=6), as_of)
        ]
        if best := _best(week):
            points.append(WeekBest(start, best[1]))
    return tuple(points)


def strength_progress(sets: tuple[DatedSet, ...], as_of: date) -> tuple[GroupProgress, ...]:
    def between(newest_back: int, days: int) -> list[DatedSet]:
        end = as_of - timedelta(days=newest_back)
        return [s for s in sets if end - timedelta(days=days) < s.date <= end]

    current = between(0, COMPARISON_DAYS)
    baseline = between(COMPARISON_DAYS, COMPARISON_DAYS)
    compared = compute_strength_progression(
        baseline_sets=tuple(s.set for s in baseline), current_sets=tuple(s.set for s in current)
    )
    recent = compute_strength_progression(
        baseline_sets=(), current_sets=tuple(s.set for s in between(0, STIMULUS_DAYS))
    )
    groups = []
    for group in MuscleGroup:
        own = [s for s in current if s.set.primary_group is group and not s.set.is_warmup]
        top = _best(own)
        groups.append(
            GroupProgress(
                muscle_group=group,
                relative_progress_pct=compared[group].relative_progress_pct,
                compared_exercises=compared[group].compared_exercises,
                fractional_sets_7d=recent[group].fractional_sets,
                sessions_30d=len({s.workout_id for s in own}),
                top_exercise_id=top[0] if top else None,
                top_e1rm_kg=top[1] if top else None,
                trend=_trend(sets, top[0], as_of) if top else (),
            )
        )
    return tuple(groups)
