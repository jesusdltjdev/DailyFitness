"""CU-09: accept or decline today's suggestion under the safety decision.

Pure and deterministic. The proposed day never rises above today's safety limit; what the
user logs as done instead is recorded as given (closed options only) and flagged when it
exceeds that limit. The stored plan is never touched: the result only carries the proposal.
"""

from dataclasses import dataclass
from enum import StrEnum

from app.domain.models import SafetyDecision
from app.domain.plan_rules import SAFE_SWAPS, blocked_kinds_today
from app.domain.safety_guardrails import ZONE_ORDER, ZoneCeiling

MIN_DURATION_MIN = 0
MAX_DURATION_MIN = 120
DURATION_STEP_MIN = 5


class Decision(StrEnum):
    ACCEPT = "accept"
    DECLINE = "decline"


class Alternative(StrEnum):
    REST = "rest"
    MOBILITY = "mobility"
    WALK = "walk"
    EASY_RUN_Z2 = "easy_run_z2"
    FULL_GYM = "full_gym"


class Effort(StrEnum):
    LIGHT = "light"
    MODERATE = "moderate"
    DEMANDING = "demanding"
    MAXIMAL = "maximal"


# Highest zone each alternative reaches; compared with the ceiling of the safety decision.
ALTERNATIVE_ZONE: dict[Alternative, ZoneCeiling] = {
    Alternative.REST: "REST",
    Alternative.MOBILITY: "Z1",
    Alternative.WALK: "Z1",
    Alternative.EASY_RUN_Z2: "Z2",
    Alternative.FULL_GYM: "Z5",
}


class DailyDecisionError(ValueError):
    """Base of the input errors the API layer maps to 422."""


class InvalidDecisionError(DailyDecisionError):
    """The decision is not one of the closed options (there is no keep_plan under a veto)."""


class InvalidDurationError(DailyDecisionError):
    """Duration outside 0-120 min or not a multiple of 5."""


class InvalidAlternativeError(DailyDecisionError):
    """Alternative or its details given when they do not apply, or incomplete."""


@dataclass(frozen=True, slots=True)
class AlternativeLog:
    """Closed-option record of what the user did instead (never free text)."""

    alternative: Alternative
    duration_min: int
    effort: Effort
    against_recommendation: bool


@dataclass(frozen=True, slots=True)
class DailyDecisionResult:
    saved_kind: str
    proposed_kind: str
    adjusted_by_safety: bool  # UI label «Ajustado por seguridad»
    against_recommendation: bool  # UI label «Hecho contra la recomendación»
    log: AlternativeLog | None
    stored_plan_changed: bool = False


def parse_decision(value: str) -> Decision:
    try:
        return Decision(value)
    except ValueError as exc:
        raise InvalidDecisionError(f"unknown decision: {value!r}") from exc


def validate_duration(duration_min: int) -> int:
    if not MIN_DURATION_MIN <= duration_min <= MAX_DURATION_MIN or duration_min % DURATION_STEP_MIN:
        raise InvalidDurationError(
            f"duration must be {MIN_DURATION_MIN}-{MAX_DURATION_MIN} min in steps of "
            f"{DURATION_STEP_MIN}, got {duration_min}"
        )
    return duration_min


def proposed_kind(saved_kind: str, safety: SafetyDecision) -> str:
    """The saved kind, or the mildest allowed swap when today's limit rules it out."""
    blocked = blocked_kinds_today(safety)
    if saved_kind not in blocked:
        return saved_kind
    return next(kind for kind in SAFE_SWAPS if kind not in blocked)


def exceeds_limit(alternative: Alternative, safety: SafetyDecision) -> bool:
    zone = ALTERNATIVE_ZONE[alternative]
    return ZONE_ORDER.index(zone) > ZONE_ORDER.index(safety.max_allowed_zone)


def _build_log(
    alternative: Alternative | None,
    duration_min: int | None,
    effort: Effort | None,
    safety: SafetyDecision,
) -> AlternativeLog | None:
    if alternative is None:
        if duration_min is not None or effort is not None:
            raise InvalidAlternativeError("duration and effort need an alternative")
        return None
    if duration_min is None or effort is None:
        raise InvalidAlternativeError("an alternative needs duration and effort")
    return AlternativeLog(
        alternative=alternative,
        duration_min=validate_duration(duration_min),
        effort=effort,
        against_recommendation=exceeds_limit(alternative, safety),
    )


def decide_daily(
    *,
    saved_kind: str,
    safety: SafetyDecision,
    decision: Decision,
    alternative: Alternative | None = None,
    duration_min: int | None = None,
    effort: Effort | None = None,
) -> DailyDecisionResult:
    """Resolve today's day. Accepting logs nothing; declining may log one alternative."""
    if decision is Decision.ACCEPT and (
        alternative is not None or duration_min is not None or effort is not None
    ):
        raise InvalidAlternativeError("accepting takes no alternative")
    log = _build_log(alternative, duration_min, effort, safety)
    proposal = proposed_kind(saved_kind, safety)
    return DailyDecisionResult(
        saved_kind=saved_kind,
        proposed_kind=proposal,
        adjusted_by_safety=proposal != saved_kind,
        against_recommendation=log is not None and log.against_recommendation,
        log=log,
    )
