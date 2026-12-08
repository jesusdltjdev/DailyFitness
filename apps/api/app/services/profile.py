"""Perfil and weight log: maps stored rows to contracts and applies edits.

An edit is checked by running the domain engine on the edited profile, so nothing is
stored that would later break the zones or the nutrition budget.
"""

from dataclasses import replace

from app.db.history import AthleteHistory, UserRow
from app.db.profile import WeightRow
from app.domain.body_composition import current_fat_free_mass_kg, fat_free_mass_kg
from app.domain.hr_zones import compute_hr_zones
from app.domain.models import DomainValidationError, NutritionProfileInput, Sex
from app.domain.nutrition_engine import compute_dynamic_nutrition, protein_max_g_per_kg
from app.schemas.profile import (
    ProfileDetail,
    ProfileUpdate,
    WeightEntry,
    WeightEntryRequest,
    WeightHistory,
)
from app.services.dashboard import hr_zones


class ProfileRuleError(ValueError):
    """An edit that breaks a rule. The message is the error code the web translates."""


def build_profile(history: AthleteHistory, *, hrv_metric_locked: bool) -> ProfileDetail:
    user = history.user
    return ProfileDetail(
        user_id=user.user_id,
        display_label=user.display_label,
        is_demo=user.is_demo,
        age_years=user.age_years,
        sex=user.sex,
        weight_kg=user.weight_kg,
        height_cm=user.height_cm,
        target_sleep_hours=user.target_sleep_hours,
        protein_g_per_kg=user.protein_g_per_kg,
        goal_delta_kcal=user.goal_delta_kcal,
        neat_factor=user.neat_factor,
        hr_max=user.hr_max,
        hr_rest=user.hr_rest,
        preferred_hrv_metric=user.preferred_hrv_metric,
        hrv_metric_locked=hrv_metric_locked,
        runner_level=user.runner_level,
        last_data_date=history.biometrics[-1].metric_date if history.biometrics else None,
        hr_zones=hr_zones(history),
    )


def _check_energy(user: UserRow) -> None:
    try:
        compute_dynamic_nutrition(
            NutritionProfileInput(
                age_years=user.age_years,
                sex=Sex(user.sex),
                weight_kg=user.weight_kg,
                height_cm=user.height_cm,
                ffm_kg=user.ffm_kg,
                neat_factor=user.neat_factor,
                goal_delta_kcal=user.goal_delta_kcal,
                protein_g_per_kg=user.protein_g_per_kg,
                kcal_workout=0,
                weekly_bank_net_kcal=0,
                remaining_days_in_week=0,
                day_fueling_profile="rest",
            )
        )
    except DomainValidationError as error:
        raise ProfileRuleError("ENERGY_TARGET_TOO_LOW") from error


def _check_heart_rate(history: AthleteHistory) -> None:
    user = history.user
    try:
        # The stored pair (database rule), then what the zones will really use.
        compute_hr_zones(
            age_years=user.age_years,
            sex=Sex(user.sex),
            hr_max=user.hr_max,
            hr_rest_7d_mean=user.hr_rest,
        )
        hr_zones(history)
    except DomainValidationError as error:
        raise ProfileRuleError("HR_RESERVE_TOO_LOW") from error


def check_goal(history: AthleteHistory, goal_delta_kcal: int) -> None:
    user = history.user
    if user.protein_g_per_kg > protein_max_g_per_kg(goal_delta_kcal):
        raise ProfileRuleError("PROTEIN_ABOVE_GOAL_LIMIT")
    _check_energy(replace(user, goal_delta_kcal=goal_delta_kcal))


def check_profile_update(
    history: AthleteHistory, update: ProfileUpdate, *, hrv_metric_locked: bool
) -> None:
    user = history.user
    if update.protein_g_per_kg > protein_max_g_per_kg(user.goal_delta_kcal):
        raise ProfileRuleError("PROTEIN_ABOVE_GOAL_LIMIT")
    if hrv_metric_locked and update.preferred_hrv_metric != user.preferred_hrv_metric:
        raise ProfileRuleError("HRV_METRIC_LOCKED")
    values = update.model_dump(exclude={"measured_on"})
    # A lighter weight can leave the stored fat-free mass above it.
    ffm = current_fat_free_mass_kg(
        weight_kg=update.weight_kg, latest_body_fat_pct=None, stored_ffm_kg=user.ffm_kg
    )
    edited = replace(user, **values, ffm_kg=ffm)
    _check_energy(edited)
    _check_heart_rate(replace(history, user=edited))


def weight_entry_for(update: ProfileUpdate, log: list[WeightRow]) -> WeightEntryRequest:
    """The log entry for a weight changed in Perfil; keeps that day's body fat."""
    same_day = next((row for row in log if row.measured_on == update.measured_on), None)
    return WeightEntryRequest(
        measured_on=update.measured_on,
        weight_kg=update.weight_kg,
        body_fat_pct=same_day.body_fat_pct if same_day else None,
    )


def current_body(
    before: list[WeightRow], after: list[WeightRow], stored_ffm_kg: float | None
) -> tuple[float, float | None]:
    """Weight and fat-free mass of the profile once the log reads `after` (never empty)."""
    weight = after[-1].weight_kg
    body_fat = next(
        (row.body_fat_pct for row in reversed(after) if row.body_fat_pct is not None), None
    )
    # A stored value that came from a body fat since replaced must not survive it.
    if body_fat is None and any(row.body_fat_pct is not None for row in before):
        stored_ffm_kg = None
    return weight, current_fat_free_mass_kg(
        weight_kg=weight, latest_body_fat_pct=body_fat, stored_ffm_kg=stored_ffm_kg
    )


def check_weight(history: AthleteHistory, *, weight_kg: float, ffm_kg: float | None) -> None:
    _check_energy(replace(history.user, weight_kg=weight_kg, ffm_kg=ffm_kg))


def build_weight_history(user: UserRow, log: list[WeightRow]) -> WeightHistory:
    return WeightHistory(
        is_demo=user.is_demo,
        goal_delta_kcal=user.goal_delta_kcal,
        entries=[
            WeightEntry(
                measured_on=row.measured_on,
                weight_kg=row.weight_kg,
                body_fat_pct=row.body_fat_pct,
                fat_free_mass_kg=None
                if row.body_fat_pct is None
                else fat_free_mass_kg(row.weight_kg, row.body_fat_pct),
            )
            for row in log
        ],
    )
