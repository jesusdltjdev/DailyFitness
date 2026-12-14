"""Mutation-testing additions for fitness_score: clamps, HRV blend, protein ratio, rounding."""

import pytest

from app.domain.fitness_score import compute_fitness_score


def score(**overrides):
    args = {
        "sleep_hours": 8.0,
        "target_sleep_hours": 8.0,
        "hrv_z_score_today": None,
        "actual_kcal": None,
        "target_kcal": None,
        "actual_protein_g": None,
        "target_protein_g": None,
        "acwr": None,
        "session_adherence_pct": None,
    }
    return compute_fitness_score(**(args | overrides))


@pytest.mark.parametrize(("z", "expected"), [(0.0, 75.0), (1.0, 87.5), (-2.0, 50.0)])
def test_hrv_z_score_blends_half_and_half_around_fifty(z: float, expected: float) -> None:
    """Kills fitness_score #18 (offset 50) and #19 (25 points per z); z=-2 clamps to 0."""
    assert score(hrv_z_score_today=z).rest_score == expected


def test_adherence_above_one_hundred_is_clamped() -> None:
    """Kills #7 (upper clamp 100 -> 101)."""
    assert score(session_adherence_pct=100.5).activity_score == 100.0


def test_protein_is_the_ratio_of_actual_to_target() -> None:
    """Kills #36 (div -> mult) and #37 (x100): 120 of 150 g is 80; kcal on target is 100."""
    result = score(
        actual_kcal=2000.0, target_kcal=2000.0, actual_protein_g=120.0, target_protein_g=150.0
    )
    assert result.nutrition_score == 92.0
    over = score(
        actual_kcal=2000.0, target_kcal=2000.0, actual_protein_g=151.0, target_protein_g=150.0
    )
    assert over.nutrition_score == 100.0


def test_pillar_scores_are_rounded_to_one_decimal() -> None:
    """Kills #81: 7.777 h of 8 h is 97.2125 -> 97.2."""
    assert score(sleep_hours=7.777).rest_score == 97.2
