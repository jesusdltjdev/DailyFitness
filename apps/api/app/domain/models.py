"""Immutable domain contracts (docs/core/02-DOMAIN_MATH_ENGINE.md section 5)."""

from dataclasses import dataclass
from enum import StrEnum
from typing import Literal

type Zone = Literal["Z1", "Z2", "Z3", "Z4", "Z5"]
type ZoneMinutes = dict[Literal[1, 2, 3, 4, 5], float]
# Training level per discipline (docs/core/11-ATHLETE_LEVELS_RESEARCH.md): chosen in Perfil
# or changed by app/domain/athlete_level.py. Not set means "experienced".
type AthleteLevel = Literal["beginner", "intermediate", "experienced"]
type LevelDiscipline = Literal["running", "strength"]
type LevelOrigin = Literal["manual", "auto"]


class DomainValidationError(ValueError):
    """Raised when a biometric or numeric input violates physical bounds."""


class MixedHRVMetricError(DomainValidationError):
    """Raised when RMSSD and SDNN readings are mixed in the same series."""


class Sex(StrEnum):
    MALE = "male"
    FEMALE = "female"
    UNSPECIFIED = "unspecified"


class HRVMetricType(StrEnum):
    RMSSD = "rmssd"
    SDNN = "sdnn"


class MuscleGroup(StrEnum):
    PECHO_HOMBRO = "pecho_hombro"
    ESPALDA = "espalda"
    PIERNA = "pierna"
    BRAZOS_CORE = "brazos_core"


class SafetyFlag(StrEnum):
    SEVERE_BIOMETRIC_ANOMALY = "SEVERE_BIOMETRIC_ANOMALY"
    VETO_Z4_Z5 = "VETO_Z4_Z5"
    OVERLOAD_SPIKE = "OVERLOAD_SPIKE"
    MODULATE_TO_Z2 = "MODULATE_TO_Z2"
    COLD_START_SAFE = "COLD_START_SAFE"
    HYBRID_SPACING = "HYBRID_SPACING"
    REDS_FLOOR = "REDS_FLOOR"


@dataclass(frozen=True, slots=True)
class HRZoneRange:
    zone: Literal["Z1", "Z2", "Z3", "Z4", "Z5"]
    min_bpm: float
    max_bpm: float


@dataclass(frozen=True, slots=True)
class HRZonesResult:
    method: Literal["karvonen_hrr", "percent_hr_max"]
    hr_max_used: float
    hr_max_source: Literal["observed", "tanaka_estimated", "gulati_estimated"]
    hr_rest_used: float | None
    zones: tuple[HRZoneRange, ...]


@dataclass(frozen=True, slots=True)
class RunningEfficiencyInput:
    duration_min: float
    distance_m: float
    hr_avg: float
    is_interval: bool
    primary_zone: Literal["Z1", "Z2", "Z3", "Z4", "Z5"]
    speed_cv: float
    half1_distance_m: float | None = None
    half1_duration_min: float | None = None
    half1_hr_avg: float | None = None
    half2_distance_m: float | None = None
    half2_duration_min: float | None = None
    half2_hr_avg: float | None = None


@dataclass(frozen=True, slots=True)
class RunningEfficiencyResult:
    speed_m_per_min: float
    ef_overall: float
    ef_half1: float | None
    ef_half2: float | None
    pa_hr_pct: float | None
    pa_hr_status: Literal["optimal", "moderate_drift", "drift_alert", "not_applicable"]


@dataclass(frozen=True, slots=True)
class HybridLoadResult:
    edwards_trimp_today: float
    srpe_running_today: float
    srpe_strength_today: float
    daily_systemic_load_au: float
    srpe_strength_7d: float
    ewma_7: float | None
    ewma_28: float | None
    acwr: float | None
    acwr_status: Literal["underloaded", "optimal", "caution", "spike", "cold_start"]
    monotony_7d: float | None
    strain_7d: float | None
    monotony_zero_variance: bool
    interference_high: bool


@dataclass(frozen=True, slots=True)
class HRVRecoveryResult:
    hrv_metric_type: HRVMetricType
    ln_hrv_today: float | None
    ln_hrv_7d_mean: float | None
    cv_7d_pct: float | None
    # Fewer than 4 readings in the last 7 days: the 7-day figures are weak.
    low_confidence: bool
    baseline_mean: float | None
    baseline_sd: float | None
    baseline_window_days: int
    swc1_range: tuple[float, float] | None
    swc2_range: tuple[float, float] | None
    z_score_today: float | None
    z_score_7d: float | None
    rhr_delta_bpm: float | None
    sleep_debt_7d_hours: float | None
    hrv_status: Literal[
        "calibrating",
        "optimal",
        "suppressed_moderate",
        "suppressed_critical",
        "parasympathetic_saturation_alert",
    ]


@dataclass(frozen=True, slots=True)
class StrengthSetInput:
    exercise_id: str
    primary_group: MuscleGroup
    secondary_groups: tuple[MuscleGroup, ...]
    weight_kg: float
    reps: int
    load_convention: Literal["total_load", "per_hand"] = "total_load"
    is_bilateral_pair: bool = False
    is_warmup: bool = False


@dataclass(frozen=True, slots=True)
class GroupStrengthProgression:
    muscle_group: MuscleGroup
    relative_progress_pct: float | None
    fractional_sets: float
    tonnage_kg: float
    compared_exercises: int


@dataclass(frozen=True, slots=True)
class NutritionProfileInput:
    age_years: int
    sex: Sex
    weight_kg: float
    height_cm: float
    neat_factor: float
    goal_delta_kcal: float
    kcal_workout: float
    weekly_bank_net_kcal: float
    remaining_days_in_week: int
    day_fueling_profile: Literal[
        "rest",
        "strength_or_easy_run",
        "moderate_endurance",
        "high_intensity_or_double",
        "long_run_over_150m",
    ]
    planned_run_duration_min: float = 0.0
    ffm_kg: float | None = None
    protein_g_per_kg: float = 1.8
    # None = no further session known: no post-session refuel.
    hours_to_next_session: float | None = None


@dataclass(frozen=True, slots=True)
class NutritionPlanResult:
    bmr_kcal: float
    kcal_base: float
    kcal_base_goal: float
    weekly_bank_adj_kcal: float
    kcal_reds_floor: float
    kcal_today: float
    reds_floor_triggered: bool
    protein_g: float
    carbs_g: float
    fat_g: float
    pre_workout_cho_g_range: tuple[float, float]
    planned_intra_cho_g_per_h_range: tuple[float, float]
    requires_glucose_fructose_mix: bool
    post_workout_cho_g_range: tuple[float, float]
    post_workout_pro_g: float
    delivery_mode: Literal["pre_session_plan_only"]


@dataclass(frozen=True, slots=True)
class FitnessScoreResult:
    rest_score: float | None
    nutrition_score: float | None
    activity_score: float | None
    fitness_score: float | None
    active_weights: dict[Literal["rest", "nutrition", "activity"], float]
    status: Literal["complete", "partial_renormalized", "insufficient_data"]


@dataclass(frozen=True, slots=True)
class SafetyDecision:
    flags: tuple[SafetyFlag, ...]
    allow_z4_z5: bool
    max_allowed_zone: Literal["REST", "Z1", "Z2", "Z3", "Z5"]
    max_allowed_rpe: int
    volume_reduction_pct: int
    medical_referral_advisory: bool
