"""Salud screen contract. Computed blocks reuse the domain result types as they are."""

from datetime import date, datetime

from app.domain.health_bands import HealthBand
from app.domain.health_trends import HealthTrends, MonthConsistency
from app.domain.models import HRVRecoveryResult
from app.schemas.base import StrictModel


class NightEntry(StrictModel):
    date: date
    sleep_hours: float | None
    # Range against the person's target; None without a reading.
    sleep_band: HealthBand | None = None
    sleep_efficiency_pct: float | None
    hrv_ms: float | None
    hr_rest_bpm: float | None
    # Reported by the watch and shown as is.
    sleep_score: int | None = None
    sleep_deep_min: int | None = None
    sleep_light_min: int | None = None
    sleep_rem_min: int | None = None
    sleep_awake_min: int | None = None
    sleep_start_local: datetime | None = None
    sleep_end_local: datetime | None = None
    sleep_hr_avg_bpm: float | None = None
    sleep_respiration: float | None = None
    sleep_spo2_pct: float | None = None
    steps: int | None = None
    step_goal: int | None = None
    steps_distance_m: float | None = None
    fitness_age: float | None = None


class BiometricsOverview(StrictModel):
    as_of: date
    target_sleep_hours: float
    # Below this a night is in the red range.
    short_sleep_hours: float
    nights: list[NightEntry]
    hrv: HRVRecoveryResult
    trends: HealthTrends
    consistency: MonthConsistency
