"""Fat-free mass behind the weight log, and the protein ceiling the profile form reuses."""

import pytest

from app.domain.body_composition import current_fat_free_mass_kg, fat_free_mass_kg
from app.domain.models import DomainValidationError
from app.domain.nutrition_engine import protein_max_g_per_kg


@pytest.mark.parametrize(
    ("goal_delta_kcal", "expected"), [(-1000, 2.4), (-1, 2.4), (0, 2.2), (300, 2.2)]
)
def test_protein_reaches_2_4_only_in_a_deficit(goal_delta_kcal: int, expected: float) -> None:
    assert protein_max_g_per_kg(goal_delta_kcal) == expected


def test_fat_free_mass_is_the_weight_without_the_fat() -> None:
    assert fat_free_mass_kg(72.4, 20.0) == 57.92


def test_body_fat_outside_a_percentage_is_rejected() -> None:
    with pytest.raises(DomainValidationError):
        fat_free_mass_kg(72.4, 101.0)


@pytest.mark.parametrize(
    ("weight", "body_fat", "stored", "expected"),
    [
        (72.4, 20.0, 50.0, 57.92),  # the logged body fat wins over the stored value
        (72.4, None, 50.0, 50.0),  # without one the stored value stays
        (48.0, None, 50.0, None),  # unless it no longer fits under the weight
        (72.4, None, None, None),
        (31.0, 60.0, None, None),  # 12.4 kg is below what the column accepts
    ],
)
def test_current_fat_free_mass(
    weight: float, body_fat: float | None, stored: float | None, expected: float | None
) -> None:
    ffm = current_fat_free_mass_kg(
        weight_kg=weight, latest_body_fat_pct=body_fat, stored_ffm_kg=stored
    )

    assert ffm == expected
