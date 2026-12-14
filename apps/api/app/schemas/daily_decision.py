"""Daily suggestion decision contract (CU-09, decisions B4/B5).

The browser sends today's saved session kind, today's safety flags and the closed answer of
the user; the API returns the proposed day and the alternative log as codes. Stateless: the
stored plan never changes and the log stays in the browser.
"""

from typing import Self

from pydantic import Field, field_validator, model_validator

from app.agent.contracts import PlannedSessionKind
from app.domain.daily_decision import (
    DURATION_STEP_MIN,
    MAX_DURATION_MIN,
    MIN_DURATION_MIN,
    Alternative,
    Decision,
    Effort,
)
from app.domain.models import SafetyFlag
from app.schemas.base import UNIQUE_ITEMS, StrictModel


class DailyDecisionRequest(StrictModel):
    """CU-09 inputs: closed options only (RF-05); there is no keep_plan."""

    saved_kind: PlannedSessionKind
    safety_flags: list[SafetyFlag] = Field(
        default_factory=list, max_length=len(SafetyFlag), json_schema_extra=UNIQUE_ITEMS
    )
    decision: Decision
    alternative: Alternative | None = None
    duration_min: int | None = Field(
        default=None, ge=MIN_DURATION_MIN, le=MAX_DURATION_MIN, multiple_of=DURATION_STEP_MIN
    )
    effort: Effort | None = None

    @field_validator("safety_flags")
    @classmethod
    def _unique_flags(cls, flags: list[SafetyFlag]) -> list[SafetyFlag]:
        if len(set(flags)) != len(flags):
            raise ValueError("SAFETY_FLAGS_REPEATED")
        return flags

    @model_validator(mode="after")
    def _consistent(self) -> Self:
        details = (self.alternative, self.duration_min, self.effort)
        if self.decision is Decision.ACCEPT and any(item is not None for item in details):
            raise ValueError("ACCEPT_TAKES_NO_ALTERNATIVE")
        if any(item is not None for item in details) and None in details:
            raise ValueError("ALTERNATIVE_INCOMPLETE")
        return self


class AlternativeLogEntry(StrictModel):
    alternative: Alternative
    duration_min: int = Field(ge=MIN_DURATION_MIN, le=MAX_DURATION_MIN)
    effort: Effort
    # «Hecho contra la recomendación»: the alternative reaches above today's limit.
    against_recommendation: bool


class DailyDecision(StrictModel):
    saved_kind: PlannedSessionKind
    # Never above today's safety limit.
    proposed_kind: PlannedSessionKind
    # «Ajustado por seguridad»: the proposal differs from the saved kind.
    adjusted_by_safety: bool
    against_recommendation: bool
    log: AlternativeLogEntry | None
    # Always false: the stored plan is never touched by a daily decision.
    stored_plan_changed: bool
