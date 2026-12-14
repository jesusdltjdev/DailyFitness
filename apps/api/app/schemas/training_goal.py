"""Training goal contract (ADR-012, CU-06). Every input is a closed choice or a date."""

from datetime import date
from typing import Literal, Self, get_args

from pydantic import Field, field_validator, model_validator

from app.schemas.base import UNIQUE_ITEMS, StrictModel

type Goal = Literal["5k", "10k", "half", "marathon", "hyrox", "general_fitness"]
type Weekday = Literal["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]

WEEK: tuple[str, ...] = get_args(Weekday.__value__)


class TrainingGoal(StrictModel):
    """What the athlete trains for and when. The same rules as the database checks."""

    goal: Goal
    # Only for race goals.
    race_date: date | None = None
    # Days the athlete can train, in week order. At least one.
    weekdays: list[Weekday] = Field(min_length=1, max_length=7, json_schema_extra=UNIQUE_ITEMS)
    # One of the weekdays; None when there is no long run (no running goal).
    long_run_day: Weekday | None = None
    gym: bool

    @field_validator("weekdays")
    @classmethod
    def _week_order(cls, days: list[Weekday]) -> list[Weekday]:
        if len(set(days)) != len(days):
            raise ValueError("WEEKDAYS_REPEATED")
        return sorted(days, key=WEEK.index)

    @model_validator(mode="after")
    def _consistent(self) -> Self:
        if self.long_run_day is not None and self.long_run_day not in self.weekdays:
            raise ValueError("LONG_RUN_DAY_NOT_OFFERED")
        if self.race_date is not None and self.goal == "general_fitness":
            raise ValueError("RACE_DATE_WITHOUT_RACE_GOAL")
        return self


class TrainingGoalRequest(TrainingGoal):
    """A goal being set: a stored race date may later pass, a new one may not be in the past."""

    @model_validator(mode="after")
    def _race_in_the_future(self) -> Self:
        if self.race_date is not None and self.race_date <= date.today():
            raise ValueError("RACE_DATE_NOT_FUTURE")
        return self


class TrainingGoalSettings(StrictModel):
    """The stored goal; None until the athlete sets one (profiles that predate it)."""

    user_id: str
    is_demo: bool
    training_goal: TrainingGoal | None
