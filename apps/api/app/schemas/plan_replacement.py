"""Missed run re-placement contract (CU-10, ADR-012 §3.2).

The browser sends the week, the missed day, the available and vetoed days and the volume cap;
the API returns whether the run moved or was dropped, and the week after it. Stateless.
"""

from typing import Literal, Self

from pydantic import Field, field_validator, model_validator

from app.agent.contracts import PlannedSessionKind
from app.domain.replacement import DropReason
from app.schemas.base import UNIQUE_ITEMS, StrictModel
from app.schemas.training_goal import WEEK, Weekday

# Longest single session and weekly run volume the contract accepts [P].
MAX_SESSION_MINUTES = 360.0
MAX_WEEK_MINUTES = 7 * MAX_SESSION_MINUTES


class ReplacementSession(StrictModel):
    weekday: Weekday
    kind: PlannedSessionKind
    # Run minutes of the session; 0 for rest and pure gym days.
    minutes: float = Field(default=0.0, ge=0, le=MAX_SESSION_MINUTES)


class ReplaceMissedRequest(StrictModel):
    """CU-10 inputs: weekdays, closed session kinds and minutes only (RF-05)."""

    sessions: list[ReplacementSession] = Field(min_length=1, max_length=7)
    missed_day: Weekday
    available_days: list[Weekday] = Field(max_length=7, json_schema_extra=UNIQUE_ITEMS)
    vetoed_days: list[Weekday] = Field(
        default_factory=list, max_length=7, json_schema_extra=UNIQUE_ITEMS
    )
    volume_cap_minutes: float = Field(ge=0, le=MAX_WEEK_MINUTES)

    @field_validator("available_days", "vetoed_days")
    @classmethod
    def _week_order(cls, days: list[Weekday]) -> list[Weekday]:
        if len(set(days)) != len(days):
            raise ValueError("WEEKDAYS_REPEATED")
        return sorted(days, key=WEEK.index)

    @model_validator(mode="after")
    def _consistent(self) -> Self:
        days = [session.weekday for session in self.sessions]
        if len(set(days)) != len(days):
            raise ValueError("SESSION_DAYS_REPEATED")
        if self.missed_day not in days:
            raise ValueError("MISSED_DAY_HAS_NO_SESSION")
        return self


class ReplaceMissed(StrictModel):
    action: Literal["moved", "dropped"]
    missed: ReplacementSession
    new_day: Weekday | None
    # Why the run was dropped; null when it moved.
    reason: DropReason | None
    # The week after the decision: gym and other sessions untouched, never crammed.
    sessions: list[ReplacementSession]
