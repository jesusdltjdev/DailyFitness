"""Weekly plan advance contract (CU-08, ADR-012).

The browser sends the finished week, the 4-week outline and the weekly load summary; the API
returns the detailed next week and the slid outline as codes. Stateless: nothing is stored.
"""

from datetime import date, timedelta
from itertools import pairwise
from typing import Self

from pydantic import Field, field_validator, model_validator

from app.domain.models import AthleteLevel
from app.domain.periodization import BLOCK_WEEKS, Goal, WeekKind
from app.domain.training_load import AcwrStatus
from app.domain.weekly_advance import HISTORY_WEEKS, AdvanceReason
from app.schemas.base import StrictModel

# A week's run volume against the base (1.0); far above any real plan week [P].
MAX_VOLUME_FACTOR = 2.0
# Weekly systemic load ceiling (AU), far above any real week; rejects absurd numbers [P].
MAX_WEEKLY_LOAD_AU = 20_000.0
MAX_SESSIONS_PER_WEEK = 14


class AdvanceOutlineWeek(StrictModel):
    start: date
    kind: WeekKind
    volume_factor: float = Field(gt=0, le=MAX_VOLUME_FACTOR)


class AdvanceFinishedWeek(StrictModel):
    kind: WeekKind
    volume_factor: float = Field(gt=0, le=MAX_VOLUME_FACTOR)
    sessions_planned: int = Field(ge=0, le=MAX_SESSIONS_PER_WEEK)
    sessions_done: int = Field(ge=0, le=MAX_SESSIONS_PER_WEEK)
    # Load weeks in a row up to and including the finished one (0 after a deload or taper).
    consecutive_build_weeks: int = Field(ge=0, le=52)


class PlanAdvanceRequest(StrictModel):
    """CU-08 inputs: numbers and closed enums only (RF-05)."""

    goal: Goal
    race_date: date | None = None
    runner_level: AthleteLevel
    acwr_status: AcwrStatus
    finished: AdvanceFinishedWeek
    # The coming weeks, next week first, one week apart.
    outline: list[AdvanceOutlineWeek] = Field(min_length=1, max_length=BLOCK_WEEKS)
    # Weekly load (AU) of the last weeks, oldest first; 0 for a week without data.
    weekly_load_au: list[float] = Field(max_length=HISTORY_WEEKS)

    @field_validator("weekly_load_au")
    @classmethod
    def _loads_in_range(cls, loads: list[float]) -> list[float]:
        if any(not 0 <= load <= MAX_WEEKLY_LOAD_AU for load in loads):
            raise ValueError("WEEKLY_LOAD_OUT_OF_RANGE")
        return loads

    @model_validator(mode="after")
    def _consistent(self) -> Self:
        starts = [week.start for week in self.outline]
        if any(later - earlier != timedelta(weeks=1) for earlier, later in pairwise(starts)):
            raise ValueError("OUTLINE_NOT_CONSECUTIVE")
        if self.race_date is not None and self.goal == "general_fitness":
            raise ValueError("RACE_DATE_WITHOUT_RACE_GOAL")
        return self


class AdvanceNextWeek(StrictModel):
    start: date
    kind: WeekKind
    volume_factor: float
    # True for deload and taper weeks: volume drops, intensity stays.
    keep_intensity: bool
    reasons: list[AdvanceReason]


class PlanAdvance(StrictModel):
    next_week: AdvanceNextWeek
    # The weeks after next_week; fewer than 4 when the race falls inside them.
    outline: list[AdvanceOutlineWeek] = Field(max_length=BLOCK_WEEKS)
    history_weeks_used: int = Field(ge=0, le=HISTORY_WEEKS)
