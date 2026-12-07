"""Neutral domain results that individual tests override."""

from dataclasses import replace

from app.domain.hrv_recovery import compute_hrv_recovery
from app.domain.models import (
    HRVMetricType,
    HRVRecoveryResult,
    HybridLoadResult,
    NutritionPlanResult,
    NutritionProfileInput,
    SafetyDecision,
    Sex,
)
from app.domain.nutrition_engine import compute_dynamic_nutrition
from app.domain.safety_guardrails import evaluate_safety_guardrails
from app.domain.training_load import compute_hybrid_load

NO_ZONES = {1: 0.0, 2: 0.0, 3: 0.0, 4: 0.0, 5: 0.0}


def hrv(**overrides: object) -> HRVRecoveryResult:
    result = compute_hrv_recovery(
        hrv_metric_type=HRVMetricType.RMSSD,
        series_metric_types=(),
        hrv_ms_history=(60.0,) * 14,
        hr_rest_today=50.0,
        hr_rest_baseline=50.0,
        sleep_hours_last_7d=(8.0,) * 7,
    )
    return replace(result, **overrides)


def load(loads: tuple[float, ...] = (300.0, 0.0) * 7, **inputs: object) -> HybridLoadResult:
    arguments = {
        "daily_systemic_loads": loads,
        "today_zone_minutes": NO_ZONES,
        "today_running_srpe": 0.0,
        "today_strength_srpe": 0.0,
        "strength_loads_last_7d": (),
        "has_leg_strength_24h": False,
        "has_high_or_long_run_24h": False,
    }
    return compute_hybrid_load(**(arguments | inputs))


def profile(**overrides: object) -> NutritionProfileInput:
    base = NutritionProfileInput(
        age_years=30,
        sex=Sex.MALE,
        weight_kg=75.0,
        height_cm=178.0,
        neat_factor=1.25,
        goal_delta_kcal=0.0,
        kcal_workout=0.0,
        weekly_bank_net_kcal=0.0,
        remaining_days_in_week=2,
        day_fueling_profile="rest",
    )
    return replace(base, **overrides)


def nutrition(**overrides: object) -> NutritionPlanResult:
    return compute_dynamic_nutrition(profile(**overrides))


def decide(**overrides: object) -> SafetyDecision:
    arguments = {
        "history_days": 14,
        "hrv": hrv(),
        "load": load(),
        "running_eff": None,
        "nutrition": nutrition(),
        "sleep_hours_today": 8.0,
        "sleep_3d_avg": 8.0,
        "last_session_rpe": 5,
        "post_session_rating": 4,
    }
    return evaluate_safety_guardrails(**(arguments | overrides))
