"""Recorded runs of one athlete."""

from datetime import date, datetime
from uuid import UUID

from app.domain.models import RunningEfficiencyResult
from app.domain.run_detail import RunDetail
from app.schemas.base import StrictModel


class RunSummary(StrictModel):
    run_id: UUID
    # Generated from zone, duration and interval laps; never typed by a person.
    name: str
    date: date
    started_at: datetime
    duration_min: float
    distance_m: float
    hr_avg_bpm: float
    hr_max_bpm: float | None
    estimated_kcal: float | None
    zone_minutes: dict[str, float]
    source_device: str


class RunList(StrictModel):
    runs: list[RunSummary]


class Run(StrictModel):
    summary: RunSummary
    efficiency: RunningEfficiencyResult
    # None when the run was not synced from a watch recording.
    detail: RunDetail | None
