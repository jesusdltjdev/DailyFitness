"""Dashboard contracts. Computed blocks reuse the domain result types as they are."""

from datetime import date
from typing import Literal

from app.domain.models import (
    FitnessScoreResult,
    GroupStrengthProgression,
    HRVRecoveryResult,
    HRZonesResult,
    HybridLoadResult,
    NutritionPlanResult,
    RunningEfficiencyResult,
    SafetyDecision,
)
from app.schemas.base import StrictModel


class ProfileSummary(StrictModel):
    user_id: str
    display_label: str
    is_demo: bool


class ProfileList(StrictModel):
    profiles: list[ProfileSummary]


class NutritionIntake(StrictModel):
    intake_kcal: float
    protein_g: float
    carbs_g: float
    fat_g: float


class DayEntry(StrictModel):
    date: date
    sleep_hours: float | None
    sleep_efficiency_pct: float | None
    hrv_ms: float | None
    hr_rest_bpm: float | None
    source_device: str | None
    training_load_au: float
    nutrition: NutritionIntake | None


class WorkoutEntry(StrictModel):
    date: date
    discipline: Literal["running", "strength", "mobility", "other_cardio"]
    duration_min: float
    # None while the session is unrated.
    srpe: int | None
    post_session_rating: int | None
    estimated_kcal: float | None
    distance_m: float | None
    hr_avg_bpm: float | None
    primary_zone: Literal["Z1", "Z2", "Z3", "Z4", "Z5"] | None
    zone_minutes: dict[str, float] | None
    source_device: str


class DayBalance(StrictModel):
    date: date
    # Intake minus that day's goal (base goal plus logged exercise). Negative is saved.
    balance_kcal: float


class NutritionBudget(StrictModel):
    planned: NutritionPlanResult
    rest: NutritionPlanResult
    weekly_bank_net_kcal: float
    # Completed days of the current week with logged intake.
    week_balance: list[DayBalance]


class PlanWeekEntry(StrictModel):
    """One finished Monday-Sunday week: planned sessions against recorded ones (CU-08)."""

    week_start: date
    week_end: date
    sessions_planned: int
    sessions_done: int
    sessions_missed: int
    training_load_au: float


class Dashboard(StrictModel):
    profile: ProfileSummary
    as_of: date
    load_through: date
    days: list[DayEntry]
    workouts: list[WorkoutEntry]
    fitness: FitnessScoreResult
    hrv: HRVRecoveryResult
    load: HybridLoadResult
    safety: SafetyDecision
    nutrition: NutritionBudget
    hr_zones: HRZonesResult
    running_efficiency: RunningEfficiencyResult | None
    strength: list[GroupStrengthProgression]
    # Up to 12 finished weeks before the current one, oldest first.
    weekly_history: list[PlanWeekEntry]
