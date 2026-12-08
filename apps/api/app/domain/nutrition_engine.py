"""Mifflin-St Jeor budget, bounded weekly bank, RED-S floor and planned fueling."""

from dataclasses import dataclass

from app.domain.models import NutritionPlanResult, NutritionProfileInput, Sex
from app.domain.numeric import (
    clamp,
    require_non_negative,
    require_positive,
    require_range,
    round_half_up,
)

SEX_CONSTANT = {Sex.MALE: 5.0, Sex.FEMALE: -161.0, Sex.UNSPECIFIED: -78.0}
FAT_FLOOR_G_PER_KG = 0.7
PROTEIN_MIN_G_PER_KG = 1.6
PROTEIN_MAX_G_PER_KG = 2.2
PROTEIN_MAX_IN_DEFICIT_G_PER_KG = 2.4
# Post-session refuel only matters when the next session comes before this.
REFUEL_WINDOW_H = 24.0


@dataclass(frozen=True, slots=True)
class _Fueling:
    """Carbohydrate and protein per kg, plus in-session grams per hour."""

    daily_cho: float
    pre_cho: tuple[float, float]
    intra_g_per_h: tuple[float, float]
    post_cho: tuple[float, float]
    post_protein: float
    glucose_fructose_mix: bool = False


FUELING = {
    "rest": _Fueling(3.5, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0), 0.0),
    "strength_or_easy_run": _Fueling(5.0, (0.0, 1.0), (0.0, 0.0), (0.0, 0.0), 0.3),
    "moderate_endurance": _Fueling(6.0, (1.0, 2.0), (30.0, 30.0), (1.0, 1.0), 0.3),
    "high_intensity_or_double": _Fueling(7.5, (1.0, 4.0), (30.0, 60.0), (1.0, 1.2), 0.3),
    "long_run_over_150m": _Fueling(9.0, (1.0, 4.0), (60.0, 90.0), (1.0, 1.2), 0.3, True),
}


def protein_max_g_per_kg(goal_delta_kcal: float) -> float:
    return PROTEIN_MAX_IN_DEFICIT_G_PER_KG if goal_delta_kcal < 0 else PROTEIN_MAX_G_PER_KG


def _validate(payload: NutritionProfileInput) -> None:
    require_range("age_years", payload.age_years, 14, 90)
    require_positive(weight_kg=payload.weight_kg, height_cm=payload.height_cm)
    require_range("neat_factor", payload.neat_factor, 1.15, 1.55)
    protein_max = protein_max_g_per_kg(payload.goal_delta_kcal)
    require_range("protein_g_per_kg", payload.protein_g_per_kg, PROTEIN_MIN_G_PER_KG, protein_max)
    require_range("remaining_days_in_week", payload.remaining_days_in_week, 0, 6)
    require_non_negative(
        kcal_workout=payload.kcal_workout,
        planned_run_duration_min=payload.planned_run_duration_min,
    )
    if payload.ffm_kg is not None:
        require_positive(ffm_kg=payload.ffm_kg)
    if payload.hours_to_next_session is not None:
        require_non_negative(hours_to_next_session=payload.hours_to_next_session)


def _bank_adjustment(payload: NutritionProfileInput, base_goal: float) -> float:
    if payload.remaining_days_in_week == 0:
        return 0.0
    limit = 0.15 * base_goal
    raw = payload.weekly_bank_net_kcal / payload.remaining_days_in_week
    return clamp(raw, -limit, limit)


def _intra_range(payload: NutritionProfileInput, fueling: _Fueling) -> tuple[float, float]:
    short_session = payload.planned_run_duration_min <= 75.0
    if payload.day_fueling_profile == "high_intensity_or_double" and short_session:
        return 0.0, 0.0
    return fueling.intra_g_per_h


def compute_dynamic_nutrition(payload: NutritionProfileInput) -> NutritionPlanResult:
    _validate(payload)
    weight = payload.weight_kg
    bmr = (
        10.0 * weight
        + 6.25 * payload.height_cm
        - 5.0 * payload.age_years
        + SEX_CONSTANT[payload.sex]
    )
    base = bmr * payload.neat_factor
    base_goal = base + payload.goal_delta_kcal
    require_positive(kcal_base_goal=base_goal)
    adjustment = _bank_adjustment(payload, base_goal)
    floor_per_kg = 27.0 * weight if payload.ffm_kg is None else 30.0 * payload.ffm_kg
    reds_floor = floor_per_kg + payload.kcal_workout
    raw = base_goal + payload.kcal_workout + adjustment
    today = max(reds_floor, raw)

    fueling = FUELING[payload.day_fueling_profile]
    protein = payload.protein_g_per_kg * weight
    fat_floor = FAT_FLOOR_G_PER_KG * weight
    max_carbs = max(0.0, (today - 4.0 * protein - 9.0 * fat_floor) / 4.0)
    carbs = min(fueling.daily_cho * weight, max_carbs)
    fat = max(fat_floor, (today - 4.0 * protein - 4.0 * carbs) / 9.0)

    def per_kg(bounds: tuple[float, float]) -> tuple[float, float]:
        return round_half_up(bounds[0] * weight, 1), round_half_up(bounds[1] * weight, 1)

    hours = payload.hours_to_next_session
    refuel = hours is not None and hours < REFUEL_WINDOW_H
    return NutritionPlanResult(
        bmr_kcal=round_half_up(bmr, 1),
        kcal_base=round_half_up(base, 1),
        kcal_base_goal=round_half_up(base_goal, 1),
        weekly_bank_adj_kcal=round_half_up(adjustment, 1),
        kcal_reds_floor=round_half_up(reds_floor, 1),
        kcal_today=round_half_up(today, 1),
        reds_floor_triggered=raw < reds_floor,
        protein_g=round_half_up(protein, 1),
        carbs_g=round_half_up(carbs, 1),
        fat_g=round_half_up(fat, 1),
        pre_workout_cho_g_range=per_kg(fueling.pre_cho),
        planned_intra_cho_g_per_h_range=_intra_range(payload, fueling),
        requires_glucose_fructose_mix=fueling.glucose_fructose_mix,
        post_workout_cho_g_range=per_kg(fueling.post_cho) if refuel else (0.0, 0.0),
        post_workout_pro_g=round_half_up(fueling.post_protein * weight, 1) if refuel else 0.0,
        delivery_mode="pre_session_plan_only",
    )
