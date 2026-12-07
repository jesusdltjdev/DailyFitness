"""Recorded sessions and the current week of one athlete."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from app.domain.history import WeekSummary
from app.schemas.base import StrictModel


class HistoryActivity(StrictModel):
    workout_id: UUID
    date: date
    started_at: datetime
    discipline: Literal["running", "strength", "mobility", "other_cardio"]
    duration_min: float
    srpe: int
    load_au: float
    distance_m: float | None
    pace_s_per_km: float | None
    hr_avg_bpm: float | None
    # Both None for a session without logged sets; warm-ups are excluded.
    tonnage_kg: float | None
    working_sets: int | None
    source_device: str


class History(StrictModel):
    # None while nothing at all is recorded.
    as_of: date | None
    month_sessions: int
    week: WeekSummary | None
    activities: list[HistoryActivity]
