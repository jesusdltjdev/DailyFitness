from datetime import date
from typing import Literal

from app.schemas.base import StrictModel


class GarminSyncRequest(StrictModel):
    days: Literal[7, 14, 28] = 14


class SkippedWorkouts(StrictModel):
    running_without_speed_cv: int = 0
    without_rpe: int = 0
    unsupported_type: int = 0
    incomplete_data: int = 0


class GarminSyncResult(StrictModel):
    from_date: date
    to_date: date
    biometric_days_upserted: int
    biometric_days_without_data: int
    workouts_upserted: int
    workouts_skipped: SkippedWorkouts
    hr_max_updated: bool
