"""Salud screen contract. Computed blocks reuse the domain result types as they are."""

from datetime import date

from app.domain.health_trends import HealthTrends, MonthConsistency
from app.domain.models import HRVRecoveryResult
from app.schemas.base import StrictModel


class NightEntry(StrictModel):
    date: date
    sleep_hours: float | None
    sleep_efficiency_pct: float | None
    hrv_ms: float | None
    hr_rest_bpm: float | None


class BiometricsOverview(StrictModel):
    as_of: date
    target_sleep_hours: float
    nights: list[NightEntry]
    hrv: HRVRecoveryResult
    trends: HealthTrends
    consistency: MonthConsistency
