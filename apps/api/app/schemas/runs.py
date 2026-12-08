"""Recorded runs of one athlete."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import StrictBool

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
    is_interval: bool
    # "manual" once the athlete marked or unmarked the run; a sync never changes it then.
    interval_origin: Literal["auto", "manual"]
    # Grade-adjusted pace, informative only. None without elevation data.
    gap_s_per_km: float | None


class RunIntervalRequest(StrictModel):
    is_interval: StrictBool
