"""Cold-start plan preview (CU-07): stateless, no profile, no database, no LLM (ADR-011)."""

from fastapi import APIRouter, HTTPException

from app.domain.cold_start_plan import (
    ColdStartAnswers,
    ColdStartPlan,
    PlanNotice,
    Weekday,
    build_cold_start_plan,
)
from app.domain.safety_guardrails import decision_for_flags
from app.schemas.plan_preview import (
    PlanPreview,
    PlanPreviewFlags,
    PlanPreviewRequest,
    PreviewDay,
    PreviewWeek,
)

router = APIRouter(prefix="/api/v1/plans", tags=["plans"])


@router.post(
    "/preview",
    operation_id="previewPlan",
    responses={422: {"description": "Unknown field, closed choice out of range or invalid combo"}},
)
def preview_plan(body: PlanPreviewRequest) -> PlanPreview:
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
