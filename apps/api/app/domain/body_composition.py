"""Fat-free mass from a logged body fat percentage (spec 02 §2.6)."""

from app.domain.numeric import require_positive, require_range, round_half_up

# Same lower bound as the `users.ffm_kg` column: below it the value is not usable.
MIN_FAT_FREE_MASS_KG = 20.0


def fat_free_mass_kg(weight_kg: float, body_fat_pct: float) -> float:
    require_positive(weight_kg=weight_kg)
    require_range("body_fat_pct", body_fat_pct, 0.0, 100.0)
    return round_half_up(weight_kg * (1.0 - body_fat_pct / 100.0), 2)


def current_fat_free_mass_kg(
    *, weight_kg: float, latest_body_fat_pct: float | None, stored_ffm_kg: float | None
) -> float | None:
    """Fat-free mass that goes with the current weight.

    The latest logged body fat wins; without one, a stored value is kept only while it
    still fits under the weight. None makes the RED-S floor fall back to body weight.
    """
    if latest_body_fat_pct is None:
        ffm = stored_ffm_kg
    else:
        ffm = fat_free_mass_kg(weight_kg, latest_body_fat_pct)
    if ffm is None or not MIN_FAT_FREE_MASS_KG < ffm < weight_kg:
        return None
    return ffm
