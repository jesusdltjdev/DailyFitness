"""Personal records, previous performance and the end-of-session summary of the gym screen."""

from dataclasses import dataclass
from datetime import date

from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.numeric import round_half_up
from app.domain.strength_progression import compute_epley_e1rm, compute_strength_progression


@dataclass(frozen=True, slots=True)
class DatedSet:
    workout_date: date
    session_key: str
    item: StrengthSetInput


@dataclass(frozen=True, slots=True)
class ExerciseHistory:
    exercise_id: str
    last_date: date
    last_sets: tuple[StrengthSetInput, ...]
    best_weight_kg: float | None
    best_e1rm_kg: float | None


@dataclass(frozen=True, slots=True)
class LiftRecord:
    """The set with the best estimated 1RM of one exercise, and where it happened."""

    exercise_id: str
    e1rm_kg: float
    weight_kg: float
    reps: int
    workout_date: date
    session_key: str


@dataclass(frozen=True, slots=True)
class PersonalRecord:
    exercise_id: str
    weight_kg: float
    reps: int
    e1rm_kg: float | None
    # Gain over the previous best; None when that kind of record was not beaten.
    weight_gain_kg: float | None
    e1rm_gain_kg: float | None


@dataclass(frozen=True, slots=True)
class SessionSummary:
    effective_sets: int
    tonnage_kg: float
    fractional_sets: dict[MuscleGroup, float]
    records: tuple[PersonalRecord, ...]


def _working(sets: tuple[StrengthSetInput, ...] | list[StrengthSetInput]) -> list[StrengthSetInput]:
    return [s for s in sets if not s.is_warmup]


def _e1rm(item: StrengthSetInput) -> float | None:
    return compute_epley_e1rm(weight_kg=item.weight_kg, reps=item.reps)


def _best_weight(sets: tuple[StrengthSetInput, ...] | list[StrengthSetInput]) -> float | None:
    return max((s.weight_kg for s in sets), default=None)


def _best_e1rm(sets: tuple[StrengthSetInput, ...] | list[StrengthSetInput]) -> float | None:
    return max((value for s in sets if (value := _e1rm(s)) is not None), default=None)


def compute_exercise_history(
    history: tuple[DatedSet, ...] | list[DatedSet],
) -> tuple[ExerciseHistory, ...]:
    """`history` is ordered oldest first. Warm-ups never count as a best."""
    by_exercise: dict[str, list[DatedSet]] = {}
    for entry in history:
        by_exercise.setdefault(entry.item.exercise_id, []).append(entry)
    result = []
    for exercise_id, entries in by_exercise.items():
        last = entries[-1]
        working = _working([e.item for e in entries])
        result.append(
            ExerciseHistory(
                exercise_id=exercise_id,
                last_date=last.workout_date,
                last_sets=tuple(e.item for e in entries if e.session_key == last.session_key),
                best_weight_kg=_best_weight(working),
                best_e1rm_kg=_best_e1rm(working),
            )
        )
    return tuple(result)


def compute_lift_records(
    history: tuple[DatedSet, ...] | list[DatedSet],
) -> tuple[LiftRecord, ...]:
    """`history` is ordered oldest first, so an equalled best keeps its first date.

    Warm-ups, unloaded sets and sets above 10 repetitions give no estimate.
    """
    best: dict[str, LiftRecord] = {}
    for entry in history:
        item = entry.item
        e1rm = None if item.is_warmup else _e1rm(item)
        held = best.get(item.exercise_id)
        if e1rm and (held is None or e1rm > held.e1rm_kg):
            best[item.exercise_id] = LiftRecord(
                item.exercise_id,
                e1rm,
                item.weight_kg,
                item.reps,
                entry.workout_date,
                entry.session_key,
            )
    return tuple(best.values())


def _gain(now: float | None, before: float | None) -> float | None:
    if now is None or before is None or now <= before:
        return None
    return round_half_up(now - before, 2)


def _record(current: list[StrengthSetInput], past: ExerciseHistory) -> PersonalRecord | None:
    weight_gain = _gain(_best_weight(current), past.best_weight_kg)
    e1rm_gain = _gain(_best_e1rm(current), past.best_e1rm_kg)
    if weight_gain is None and e1rm_gain is None:
        return None
    if e1rm_gain is not None:
        best = max(current, key=lambda s: (_e1rm(s) or 0.0, s.weight_kg))
    else:
        best = max(current, key=lambda s: (s.weight_kg, s.reps))
    return PersonalRecord(
        best.exercise_id, best.weight_kg, best.reps, _e1rm(best), weight_gain, e1rm_gain
    )


def compute_session_summary(
    *,
    history: tuple[DatedSet, ...] | list[DatedSet],
    current: tuple[StrengthSetInput, ...] | list[StrengthSetInput],
) -> SessionSummary:
    """The first time an exercise is done there is nothing to beat, so it is not a record."""
    working = _working(current)
    groups = compute_strength_progression(baseline_sets=(), current_sets=tuple(working))
    past = {h.exercise_id: h for h in compute_exercise_history(history)}
    by_exercise: dict[str, list[StrengthSetInput]] = {}
    for item in working:
        by_exercise.setdefault(item.exercise_id, []).append(item)
    records = [
        record
        for exercise_id, sets in by_exercise.items()
        if exercise_id in past and (record := _record(sets, past[exercise_id]))
    ]
    return SessionSummary(
        effective_sets=len(working),
        tonnage_kg=round_half_up(sum(g.tonnage_kg for g in groups.values()), 1),
        fractional_sets={group: g.fractional_sets for group, g in groups.items()},
        records=tuple(records),
    )
