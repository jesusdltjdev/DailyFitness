"""Mutation-testing additions for strength_progression: tonnage rules and tiny baselines."""

import pytest

from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.strength_progression import compute_session_volume, compute_strength_progression


def lift(
    weight: float, reps: int, *, convention: str = "total_load", pair: bool = False
) -> StrengthSetInput:
    return StrengthSetInput(
        exercise_id="row",
        primary_group=MuscleGroup.ESPALDA,
        secondary_groups=(),
        weight_kg=weight,
        reps=reps,
        load_convention=convention,  # type: ignore[arg-type]
        is_bilateral_pair=pair,
    )


@pytest.mark.parametrize(
    ("convention", "pair", "tonnage"),
    [("per_hand", True, 100.0), ("per_hand", False, 50.0), ("total_load", True, 50.0)],
)
def test_only_a_bilateral_per_hand_load_is_doubled(
    convention: str, pair: bool, tonnage: float
) -> None:
    """Kills strength_progression #22 (and -> or)."""
    assert compute_session_volume((lift(10.0, 5, convention=convention, pair=pair),))[0] == tonnage


def test_tonnage_is_rounded_to_one_decimal() -> None:
    """Kills #42 (group tonnage) and #46 (session volume): 22.25 kg x 3 = 66.75 -> 66.8."""
    assert compute_session_volume((lift(22.25, 3),)) == (66.8, 1)
    result = compute_strength_progression(baseline_sets=(), current_sets=(lift(22.25, 3),))
    assert result[MuscleGroup.ESPALDA].tonnage_kg == 66.8


def test_a_baseline_of_half_a_kilo_is_still_compared() -> None:
    """Kills #32 (baseline > 0 -> > 1)."""
    result = compute_strength_progression(
        baseline_sets=(lift(0.5, 1),), current_sets=(lift(1.0, 1),)
    )
    assert result[MuscleGroup.ESPALDA].relative_progress_pct == 100.0
