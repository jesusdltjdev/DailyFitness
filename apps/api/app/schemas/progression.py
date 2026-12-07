"""Training progression of one athlete (PC_04)."""

from datetime import date

from app.domain.models import MuscleGroup
from app.domain.progression import WeekBest, WeekVolume
from app.schemas.base import StrictModel


class StrengthGroup(StrictModel):
    muscle_group: MuscleGroup
    relative_progress_pct: float | None
    compared_exercises: int
    fractional_sets_7d: float
    sessions_30d: int
    top_exercise_name: str | None
    top_e1rm_kg: float | None
    trend: list[WeekBest]


class Progression(StrictModel):
    # None while nothing at all is recorded.
    as_of: date | None
    running_weeks: list[WeekVolume]
    strength: list[StrengthGroup]
