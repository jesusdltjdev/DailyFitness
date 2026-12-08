"""Recorded sessions and the current week of one athlete."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from app.domain.history import WeekSummary
from app.domain.records import RunningWeek, RunRecordKind
from app.schemas.base import StrictModel


class HistoryActivity(StrictModel):
    workout_id: UUID
    name: str
    date: date
    started_at: datetime
    discipline: Literal["running", "strength", "mobility", "other_cardio"]
    duration_min: float
    # Both None while the session is unrated.
    srpe: int | None
    load_au: float | None
    distance_m: float | None
    pace_s_per_km: float | None
    hr_avg_bpm: float | None
    # Both None for a session without logged sets; warm-ups are excluded.
    tonnage_kg: float | None
    working_sets: int | None
    source_device: str


class RunRecordItem(StrictModel):
    kind: RunRecordKind
    workout_id: UUID
    name: str
    date: date
    distance_m: float
    duration_min: float
    # Average of the whole run, not of a stretch inside it.
    pace_s_per_km: float


class LiftRecordItem(StrictModel):
    exercise_id: str
    exercise_name: str
    # Epley estimate from one working set.
    e1rm_kg: float
    weight_kg: float
    reps: int
    workout_id: UUID
    name: str
    date: date


class Records(StrictModel):
    runs: list[RunRecordItem]
    # None while no run is recorded.
    longest_week: RunningWeek | None
    lifts: list[LiftRecordItem]


class History(StrictModel):
    # None while nothing at all is recorded.
    as_of: date | None
    month_sessions: int
    week: WeekSummary | None
    activities: list[HistoryActivity]
    records: Records
