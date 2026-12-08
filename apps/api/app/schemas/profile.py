"""Profile, goal and weight log contracts. Every input is a bounded number or a closed choice."""

from datetime import date, timedelta
from typing import Annotated, Literal

from pydantic import AfterValidator, Field

from app.domain.models import AthleteLevel, HRZonesResult
from app.domain.nutrition_engine import PROTEIN_MAX_IN_DEFICIT_G_PER_KG, PROTEIN_MIN_G_PER_KG
from app.schemas.base import StrictModel

# How far back a weight can be logged.
LOG_HISTORY_DAYS = 730

type ProfileSex = Literal["male", "female"]
type HrvMetric = Literal["rmssd", "sdnn"]


def _recent_day(value: date) -> date:
    # One day of slack: the browser's date can be ahead of the server's.
    today = date.today()
    if not today - timedelta(days=LOG_HISTORY_DAYS) <= value <= today + timedelta(days=1):
        raise ValueError("DATE_OUT_OF_RANGE")
    return value


MeasuredOn = Annotated[date, AfterValidator(_recent_day)]
# Same bounds as the database checks.
WeightKg = Annotated[float, Field(gt=30, lt=250)]


class ProfileDetail(StrictModel):
    """Stored profile parameters plus the zones derived from them."""

    user_id: str
    display_label: str
    is_demo: bool
    age_years: int
    sex: ProfileSex
    weight_kg: float
    height_cm: float
    target_sleep_hours: float
    protein_g_per_kg: float
    goal_delta_kcal: int
    neat_factor: float
    # None means "estimated by age" (maximum) or "not set" (resting).
    hr_max: int | None
    hr_rest: int | None
    preferred_hrv_metric: HrvMetric
    # Stored nights already carry the current metric, so it can no longer change.
    hrv_metric_locked: bool
    # Running level (GET /levels has both disciplines and the last change). Not set reads
    # as "experienced", so the heart-rate drift guardrail stays on.
    runner_level: AthleteLevel
    last_data_date: date | None
    hr_zones: HRZonesResult


class ProfileUpdate(StrictModel):
    """The whole Perfil form (RF-05: no free text)."""

    age_years: int = Field(ge=14, le=90)
    sex: ProfileSex
    weight_kg: WeightKg
    # The browser's today: a changed weight is logged on this date.
    measured_on: MeasuredOn
    height_cm: float = Field(gt=100, lt=250)
    hr_max: int | None = Field(ge=120, le=230)
    hr_rest: int | None = Field(ge=30, le=110)
    target_sleep_hours: float = Field(ge=5, le=12)
    protein_g_per_kg: float = Field(ge=PROTEIN_MIN_G_PER_KG, le=PROTEIN_MAX_IN_DEFICIT_G_PER_KG)
    neat_factor: float = Field(ge=1.15, le=1.55)
    preferred_hrv_metric: HrvMetric


class GoalRequest(StrictModel):
    """Daily energy adjustment: negative is a deficit (math engine section 2.6)."""

    goal_delta_kcal: int = Field(ge=-1000, le=1000)


class WeightEntryRequest(StrictModel):
    measured_on: MeasuredOn
    weight_kg: WeightKg
    body_fat_pct: float | None = Field(default=None, ge=3, le=60)


class WeightEntry(StrictModel):
    measured_on: date
    weight_kg: float
    body_fat_pct: float | None
    fat_free_mass_kg: float | None


class WeightHistory(StrictModel):
    is_demo: bool
    goal_delta_kcal: int
    # Chronological.
    entries: list[WeightEntry]
