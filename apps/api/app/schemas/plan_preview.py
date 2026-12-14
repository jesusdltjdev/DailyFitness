"""Cold-start plan preview contract (CU-06, CU-07, ADR-011, ADR-012).

The request holds the closed onboarding answers plus the browser's today; the response is the
4-week outline and the 7 detailed days as codes (the web owns the Spanish copy). Stateless: the
API computes and writes nothing.
"""

from datetime import date, timedelta
from typing import Annotated, Literal, Self

from pydantic import AfterValidator, Field, field_validator, model_validator

from app.domain.cold_start_plan import (
    RACE_FOCUSES,
    DayKind,
    Focus,
    GymRoutine,
    WeeklyVolume,
)
from app.domain.models import AthleteLevel, SafetyFlag, Zone
from app.schemas.base import UNIQUE_ITEMS, StrictModel
from app.schemas.training_goal import WEEK, Goal, Weekday

# A race further ahead than this is not a cold-start plan (and keeps the skeleton small) [P].
MAX_RACE_LEAD_DAYS = 2 * 365

# The values of the domain WeekFocus; its own name would clash with the Coach plan contract.
type PlanWeekFocus = Literal["calibration", "build", "deload", "taper"]


def _client_today(value: date) -> date:
    # One day of slack either way: the browser's time zone can differ from the server's.
    server_today = date.today()
    if abs((value - server_today).days) > 1:
        raise ValueError("TODAY_OUT_OF_RANGE")
    return value


ClientToday = Annotated[date, AfterValidator(_client_today)]


class PlanPreviewRequest(StrictModel):
    """CU-06 answers, all closed choices or dates (RF-05)."""

    today: ClientToday
    focus: Focus
    goal: Goal
    race_date: date | None = None
    available_days: list[Weekday] = Field(
        min_length=1, max_length=7, json_schema_extra=UNIQUE_ITEMS
    )
    long_run_day: Weekday | None = None
    gym: bool
    runner_level: AthleteLevel
    weekly_volume: WeeklyVolume
    # Today's safety flags, if the client has a decision; a P0 flag makes today rest.
    safety_flags: list[SafetyFlag] = Field(
        default_factory=list, max_length=len(SafetyFlag), json_schema_extra=UNIQUE_ITEMS
    )

    @field_validator("available_days")
    @classmethod
    def _week_order(cls, days: list[Weekday]) -> list[Weekday]:
        if len(set(days)) != len(days):
            raise ValueError("WEEKDAYS_REPEATED")
        return sorted(days, key=WEEK.index)

    @field_validator("safety_flags")
    @classmethod
    def _unique_flags(cls, flags: list[SafetyFlag]) -> list[SafetyFlag]:
        if len(set(flags)) != len(flags):
            raise ValueError("SAFETY_FLAGS_REPEATED")
        return flags

    @model_validator(mode="after")
    def _consistent(self) -> Self:
        if self.focus not in RACE_FOCUSES and self.goal != "general_fitness":
            raise ValueError("GOAL_NEEDS_RUN_FOCUS")
        if self.focus in RACE_FOCUSES and self.long_run_day is None:
            raise ValueError("LONG_RUN_DAY_REQUIRED")
        if self.long_run_day is not None and self.long_run_day not in self.available_days:
            raise ValueError("LONG_RUN_DAY_NOT_OFFERED")
        if self.race_date is not None:
            self._check_race_date(self.race_date)
        return self

    def _check_race_date(self, race_date: date) -> None:
        if self.goal == "general_fitness":
            raise ValueError("RACE_DATE_WITHOUT_RACE_GOAL")
        if race_date <= self.today:
            raise ValueError("RACE_DATE_NOT_FUTURE")
        if race_date > self.today + timedelta(days=MAX_RACE_LEAD_DAYS):
            raise ValueError("RACE_DATE_TOO_FAR")


class PreviewWeek(StrictModel):
    index: int = Field(ge=0, le=3)
    start: date
    focus: PlanWeekFocus
    # Run volume against the base (1.0); a short notice keeps every week at or below 1.1.
    volume_factor: float
    # Block of the whole plan this week belongs to, counted from 1 («Bloque 2 de 4»).
    block: int = Field(ge=1)


class PreviewDay(StrictModel):
    day: date
    weekday: Weekday
    kind: DayKind
    zone: Zone | None
    run_minutes: float = Field(ge=0)
    routine: GymRoutine | None
    # True when today's safety flags replaced the planned session.
    safety_adjusted: bool


class PlanPreviewFlags(StrictModel):
    # «Plazo corto»: the race date is under the goal's minimum lead time.
    short_notice: bool
    # «Pocos días»: fewer than 3 available days.
    few_days: bool
    safety_adjusted_today: bool


class PlanPreview(StrictModel):
    start: date
    goal: Goal
    race_date: date | None
    # Blocks of 4 weeks up to the race (1 without a race date).
    block_count: int = Field(ge=1)
    weeks: list[PreviewWeek] = Field(min_length=1, max_length=4)
    days: list[PreviewDay] = Field(min_length=7, max_length=7)
    # The gym split that stays the same for the whole block; empty without gym days.
    gym_routines: list[GymRoutine]
    flags: PlanPreviewFlags
