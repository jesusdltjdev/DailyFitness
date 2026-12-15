"""Plan endpoints, all stateless (no profile, no database, no LLM): cold-start preview (CU-07,
ADR-011), weekly advance (CU-08) and re-placement of a missed run (CU-10, ADR-012).

Not safety-enforcing by design: `safety_flags` come from the client's request body (ADR-011),
so a client that omits a P0 flag gets the unadjusted plan. Only the user's own device is
affected; the coach graph, which derives flags server-side, is not bypassed."""

from fastapi import APIRouter, HTTPException

from app.domain.cold_start_plan import (
    ColdStartAnswers,
    ColdStartPlan,
    PlanNotice,
    Weekday,
    build_cold_start_plan,
)
from app.domain.replacement import ReplacementDecision, WeekSession, replace_missed
from app.domain.safety_guardrails import decision_for_flags
from app.domain.weekly_advance import (
    AdvancedPlan,
    AdvanceInput,
    FinishedWeek,
    WeekOutline,
    advance_plan,
)
from app.schemas.plan_advance import (
    AdvanceNextWeek,
    AdvanceOutlineWeek,
    PlanAdvance,
    PlanAdvanceRequest,
)
from app.schemas.plan_preview import (
    PlanPreview,
    PlanPreviewFlags,
    PlanPreviewRequest,
    PreviewDay,
    PreviewWeek,
)
from app.schemas.plan_replacement import ReplacementSession, ReplaceMissed, ReplaceMissedRequest
from app.schemas.training_goal import WEEK

router = APIRouter(prefix="/api/v1/plans", tags=["plans"])


@router.post(
    "/preview",
    operation_id="previewPlan",
    responses={422: {"description": "Unknown field, closed choice out of range or invalid combo"}},
)
def preview_plan(body: PlanPreviewRequest) -> PlanPreview:
    """Preview a running plan for the submitted goal without storing it."""
    safety = decision_for_flags(tuple(body.safety_flags)) if body.safety_flags else None
    try:
        plan = build_cold_start_plan(_answers(body), body.today, safety)
    except ValueError:
        raise HTTPException(422, "INVALID_PLAN_ANSWERS") from None
    return _preview(plan)


def _answers(body: PlanPreviewRequest) -> ColdStartAnswers:
    return ColdStartAnswers(
        focus=body.focus,
        goal=body.goal,
        race_date=body.race_date,
        available_days=frozenset(Weekday(day) for day in body.available_days),
        long_run_day=Weekday(body.long_run_day) if body.long_run_day else None,
        gym=body.gym,
        level=body.runner_level,
        weekly_volume=body.weekly_volume,
    )


def _preview(plan: ColdStartPlan) -> PlanPreview:
    return PlanPreview(
        start=plan.start,
        goal=plan.goal,
        race_date=plan.race_date,
        block_count=plan.block_count,
        weeks=[
            PreviewWeek(
                index=week.index,
                start=week.start,
                focus=week.focus.value,
                volume_factor=week.volume_factor,
                block=week.block,
            )
            for week in plan.weeks
        ],
        days=[
            PreviewDay(
                day=day.day,
                weekday=day.weekday.value,
                kind=day.kind,
                zone=day.zone,
                run_minutes=day.run_minutes,
                routine=day.routine,
                safety_adjusted=day.safety_adjusted,
            )
            for day in plan.days
        ],
        gym_routines=list(plan.gym_routines),
        flags=PlanPreviewFlags(
            short_notice=PlanNotice.SHORT_LEAD in plan.notices,
            few_days=PlanNotice.FEW_DAYS in plan.notices,
            safety_adjusted_today=PlanNotice.SAFETY_ADJUSTED_TODAY in plan.notices,
        ),
    )


@router.post(
    "/advance",
    operation_id="advancePlan",
    responses={422: {"description": "Unknown field, value out of range or past race"}},
)
def advance(body: PlanAdvanceRequest) -> PlanAdvance:
    """Advance the plan by one step according to the completed sessions."""
    try:
        advanced = advance_plan(_advance_input(body))
    except ValueError:
        raise HTTPException(422, "INVALID_PLAN_ADVANCE") from None
    return _advance(advanced)


def _advance_input(body: PlanAdvanceRequest) -> AdvanceInput:
    finished = body.finished
    return AdvanceInput(
        goal=body.goal,
        race_date=body.race_date,
        level=body.runner_level,
        acwr_status=body.acwr_status,
        finished=FinishedWeek(
            kind=finished.kind,
            volume_factor=finished.volume_factor,
            sessions_planned=finished.sessions_planned,
            sessions_done=finished.sessions_done,
            consecutive_build_weeks=finished.consecutive_build_weeks,
        ),
        outline=tuple(
            WeekOutline(week.start, week.kind, week.volume_factor) for week in body.outline
        ),
        weekly_load_au=tuple(body.weekly_load_au),
    )


def _advance(advanced: AdvancedPlan) -> PlanAdvance:
    week = advanced.next_week
    return PlanAdvance(
        next_week=AdvanceNextWeek(
            start=week.start,
            kind=week.kind,
            volume_factor=week.volume_factor,
            keep_intensity=week.keep_intensity,
            reasons=list(week.reasons),
        ),
        outline=[
            AdvanceOutlineWeek(start=item.start, kind=item.kind, volume_factor=item.volume_factor)
            for item in advanced.outline
        ],
        history_weeks_used=advanced.history_weeks_used,
    )


@router.post(
    "/replace-missed",
    operation_id="replaceMissedRun",
    responses={422: {"description": "Unknown field, repeated day or the missed day is no run"}},
)
def replace_missed_run(body: ReplaceMissedRequest) -> ReplaceMissed:
    """Reschedule a missed run onto another day of the week while keeping the weekly load."""
    try:
        decision = replace_missed(
            sessions=[_week_session(session) for session in body.sessions],
            missed_day=WEEK.index(body.missed_day),
            available_days={WEEK.index(day) for day in body.available_days},
            vetoed_days={WEEK.index(day) for day in body.vetoed_days},
            volume_cap_minutes=body.volume_cap_minutes,
        )
    except ValueError:
        raise HTTPException(422, "INVALID_MISSED_SESSION") from None
    return _replacement(decision)


def _week_session(session: ReplacementSession) -> WeekSession:
    return WeekSession(WEEK.index(session.weekday), session.kind, session.minutes)


def _session(session: WeekSession) -> dict[str, object]:
    return {"weekday": WEEK[session.day], "kind": session.kind, "minutes": session.minutes}


def _replacement(decision: ReplacementDecision) -> ReplaceMissed:
    # Weekdays come back from indexes, so the closed values are checked again on the way out.
    return ReplaceMissed.model_validate(
        {
            "action": decision.action,
            "missed": _session(decision.missed),
            "new_day": None if decision.new_day is None else WEEK[decision.new_day],
            "reason": decision.reason,
            "sessions": [_session(session) for session in decision.sessions],
        }
    )
