"""Epley e1RM, fractional sets, tonnage and relative progress per muscle group."""

from statistics import fmean

from app.domain.models import GroupStrengthProgression, MuscleGroup, StrengthSetInput
from app.domain.numeric import require_non_negative, require_positive, round_half_up


def _raw_e1rm(weight_kg: float, reps: int) -> float | None:
    require_non_negative(weight_kg=weight_kg)
    require_positive(reps=reps)
    if reps == 1:
        return weight_kg
    return weight_kg * (1.0 + reps / 30.0) if reps <= 10 else None


def compute_epley_e1rm(*, weight_kg: float, reps: int) -> float | None:
    e1rm = _raw_e1rm(weight_kg, reps)
    return None if e1rm is None else round_half_up(e1rm, 2)


def _best_by_exercise(sets: tuple[StrengthSetInput, ...], group: MuscleGroup) -> dict[str, float]:
    best: dict[str, float] = {}
    for item in sets:
        if item.primary_group is not group:
            continue
        e1rm = _raw_e1rm(item.weight_kg, item.reps)
        if e1rm is not None:
            best[item.exercise_id] = max(e1rm, best.get(item.exercise_id, 0.0))
    return best


def _tonnage(item: StrengthSetInput) -> float:
    paired = item.load_convention == "per_hand" and item.is_bilateral_pair
    return item.weight_kg * item.reps * (2.0 if paired else 1.0)


def _group_progression(
    group: MuscleGroup,
    baseline: tuple[StrengthSetInput, ...],
    current: tuple[StrengthSetInput, ...],
) -> GroupStrengthProgression:
    before, after = _best_by_exercise(baseline, group), _best_by_exercise(current, group)
    # Unloaded (0 kg) baselines have no relative progress and are not compared.
    changes = [
        (after[exercise] - before[exercise]) / before[exercise] * 100.0
        for exercise in sorted(before.keys() & after.keys())
        if before[exercise] > 0
    ]
    direct = [item for item in current if item.primary_group is group]
    indirect = sum(group in item.secondary_groups for item in current)
    return GroupStrengthProgression(
        muscle_group=group,
        relative_progress_pct=round_half_up(fmean(changes), 2) if changes else None,
        fractional_sets=len(direct) + 0.5 * indirect,
        tonnage_kg=round_half_up(float(sum(map(_tonnage, direct))), 1),
        compared_exercises=len(changes),
    )


def compute_strength_progression(
    *,
    baseline_sets: tuple[StrengthSetInput, ...],
    current_sets: tuple[StrengthSetInput, ...],
) -> dict[MuscleGroup, GroupStrengthProgression]:
    baseline = tuple(item for item in baseline_sets if not item.is_warmup)
    current = tuple(item for item in current_sets if not item.is_warmup)
    return {group: _group_progression(group, baseline, current) for group in MuscleGroup}


def compute_session_volume(sets: tuple[StrengthSetInput, ...]) -> tuple[float, int]:
    """(tonnage in kg, working sets) of one session; warm-ups count in neither."""
    working = [item for item in sets if not item.is_warmup]
    return round_half_up(float(sum(map(_tonnage, working))), 1), len(working)
