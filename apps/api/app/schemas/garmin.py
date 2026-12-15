from datetime import date
from typing import Literal

from pydantic import Field

from app.schemas.base import StrictModel


class GarminSyncRequest(StrictModel):
    days: Literal[7, 14, 28] = Field(
        default=14, description="Days of history to sync.", examples=[14]
    )


class SkippedWorkouts(StrictModel):
    running_without_speed_cv: int = 0
    without_rpe: int = 0
    unsupported_type: int = 0
    incomplete_data: int = 0


class GarminSyncResult(StrictModel):
    from_date: date = Field(description="First synced day.", examples=["2026-12-01"])
    to_date: date = Field(description="Last synced day.", examples=["2026-12-14"])
    biometric_days_upserted: int
    biometric_days_without_data: int
    workouts_upserted: int = Field(description="Workouts inserted or updated.", examples=[9])
    workouts_skipped: SkippedWorkouts
    hr_max_updated: bool = Field(
        description="True if the maximum heart rate was raised.", examples=[False]
    )
