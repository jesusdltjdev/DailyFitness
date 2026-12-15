"""Daily suggestion decision (CU-09): stateless, no database, no LLM. The stored plan never
changes; the alternative log stays in the browser (decisions B4/B5).

Not safety-enforcing by design: `safety_flags` come from the client's request body (ADR-011),
so a client that omits a P0 flag gets the unadjusted decision. Only the user's own device is
affected; the coach graph, which derives flags server-side, is not bypassed."""

from fastapi import APIRouter, HTTPException

from app.domain.daily_decision import DailyDecisionError, DailyDecisionResult, decide_daily
from app.domain.safety_guardrails import decision_for_flags
from app.schemas.daily_decision import AlternativeLogEntry, DailyDecision, DailyDecisionRequest

router = APIRouter(prefix="/api/v1/daily", tags=["daily"])


@router.post(
    "/decision",
    operation_id="decideDaily",
    responses={422: {"description": "Unknown field, closed choice out of range or invalid combo"}},
)
def decide(body: DailyDecisionRequest) -> DailyDecision:
    """Compute today's training decision (go, adapt or rest) from the submitted recovery signals."""
    try:
        result = decide_daily(
            saved_kind=body.saved_kind,
            safety=decision_for_flags(tuple(body.safety_flags)),
            decision=body.decision,
            alternative=body.alternative,
            duration_min=body.duration_min,
            effort=body.effort,
        )
    except DailyDecisionError:
        raise HTTPException(422, "INVALID_DAILY_DECISION") from None
    return _decision(result)


def _decision(result: DailyDecisionResult) -> DailyDecision:
    log = result.log
    return DailyDecision.model_validate(
        {
            "saved_kind": result.saved_kind,
            "proposed_kind": result.proposed_kind,
            "adjusted_by_safety": result.adjusted_by_safety,
            "against_recommendation": result.against_recommendation,
            "log": None
            if log is None
            else AlternativeLogEntry(
                alternative=log.alternative,
                duration_min=log.duration_min,
                effort=log.effort,
                against_recommendation=log.against_recommendation,
            ),
            "stored_plan_changed": result.stored_plan_changed,
        }
    )
