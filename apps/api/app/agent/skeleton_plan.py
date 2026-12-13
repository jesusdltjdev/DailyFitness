"""4-week plan of a demo profile on the deterministic skeleton (demo snapshots, ADR-012).

Code sets the structure: weeks, their kind and volume factor, and every day's session kind
(`build_plan_skeleton`), with history fixed and the spacing, level and safety rules applied by
`drop_hard_days`. The model only names the focus of each loading week and cites the evidence;
it never sees a field that could change a day, a duration or the safety limit. Durations,
progression and fuel come from `expand_plan`, as in the live plan.
"""

import json
import logging
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any, cast

from pydantic import Field, ValidationError

from app.agent.coach import metrics_payload
from app.agent.contracts import (
    ModelWeekFocus,
    PlannedSessionKind,
    PlanWeek,
    RetrievedChunk,
    SourceMode,
    TrainingPlan,
    WeekFocus,
)
from app.agent.graph import NoEvidenceError, citation_of
from app.agent.llm import LLMClient
from app.agent.retriever import TemplateRetriever, retrieve_evidence
from app.agent.training_plan import (
    FALLBACK_CITATIONS,
    FALLBACK_FOCUS,
    MAX_ATTEMPTS,
    PLAN_TEMPLATE,
    PlanInputs,
    PlanRun,
    expand_plan,
    plan_queries,
)
from app.db.history import WorkoutRow
from app.domain.cold_start_plan import ColdStartAnswers, Weekday
from app.domain.periodization import DELOAD_FACTOR
from app.domain.plan_quality import (
    PlanQuality,
    QualityDay,
    assess_plan,
    first_steep_week,
    weekly_run_minutes,
)
from app.domain.plan_rules import PLAN_DAYS, WEEKDAYS, drop_hard_days, spacing_violations
from app.domain.plan_skeleton import (
    PlanSkeleton,
    build_plan_skeleton,
    focus_for_goal,
    load_ceiling,
    weekly_volume_band,
)
from app.schemas.base import StrictModel
from app.schemas.training_goal import TrainingGoal

logger = logging.getLogger(__name__)

# Recent running volume that sets the weekly volume band: the 4 weeks before today.
VOLUME_WINDOW_DAYS = 28
# How the +10 % weekly ramp lowers a week: in steps of this factor, never below the floor
# (DailyFitness convention [P], the floor is the deload factor).
RAMP_FACTOR_STEP = 0.05
MIN_RAMP_FACTOR = 0.7
FOCUS_OPTIONS: tuple[ModelWeekFocus, ...] = (
    "aerobic_base",
    "threshold",
    "intervals",
    "strength",
    "mixed",
)

SKELETON_SYSTEM_PROMPT = """You are the DailyFitness sports coach. The app has already fixed \
the next four weeks for an anonymous athlete: plan.weeks gives each week's kind and the \
session kind of every day, and nothing you write can change them. Your answer is data.

Return:
- week_focus: one focus for each loading week of plan.loading_weeks, in that order, that \
fits the sessions of that week and the athlete's metrics.
- cited_chunk_ids: chunk_ids from the evidence that ground the plan.

Rules: choose only from the allowed focus values; never write durations, loads, dates or \
chunk_ids anywhere except cited_chunk_ids. The safety decision is binding."""


class FocusReply(StrictModel):
    """The model's whole say over a skeleton plan: closed options only."""

    week_focus: list[ModelWeekFocus] = Field(min_length=1, max_length=4)
    cited_chunk_ids: list[str] = Field(min_length=1, max_length=5)


@dataclass(frozen=True)
class SkeletonPlanRun:
    run: PlanRun
    skeleton: PlanSkeleton


def recent_run_km_per_week(workouts: list[WorkoutRow], today: date) -> float:
    since = today - timedelta(days=VOLUME_WINDOW_DAYS)
    metres = sum(
        w.distance_m or 0.0
        for w in workouts
        if w.discipline == "running" and since <= w.workout_date < today
    )
    return metres / 1000 / (VOLUME_WINDOW_DAYS / 7)


def skeleton_answers(
    goal: TrainingGoal, inputs: PlanInputs, km_per_week: float
) -> ColdStartAnswers:
    """The closed onboarding answers a profile with a stored goal and history implies."""
    return ColdStartAnswers(
        focus=focus_for_goal(goal.goal),
        goal=goal.goal,
        race_date=goal.race_date,
        available_days=frozenset(Weekday(day) for day in goal.weekdays),
        long_run_day=Weekday(goal.long_run_day) if goal.long_run_day else None,
        gym=goal.gym,
        level=inputs.context.athlete.running,
        weekly_volume=weekly_volume_band(km_per_week),
    )


def plan_skeleton(answers: ColdStartAnswers, inputs: PlanInputs) -> PlanSkeleton:
    ceiling = load_ceiling(inputs.context.load.acwr_status, inputs.context.athlete.running)
    return build_plan_skeleton(answers, inputs.start_date, inputs.context.as_of, ceiling)


def locked_kinds(skeleton: PlanSkeleton, inputs: PlanInputs) -> tuple[list[str], list[str]]:
    """Skeleton kinds with history in place, eased by the rules; and what still breaks one."""
    proposed = [
        inputs.fixed[day].kind if day in inputs.fixed else kind
        for day, kind in zip(inputs.dates(), skeleton.day_kinds, strict=True)
    ]
    rules: dict[str, Any] = {
        "hard_before_start": inputs.hard_before_start,
        "limits": inputs.limits(),
    }
    kinds = drop_hard_days(proposed, inputs.fixed_mask(), **rules)
    return kinds, spacing_violations(kinds, inputs.fixed_mask(), **rules)


def week_focus(skeleton: PlanSkeleton, loading: list[ModelWeekFocus]) -> list[WeekFocus]:
    """The model's focus for loading weeks, `deload` for deload and taper weeks."""
    names = iter(loading)
    return ["deload" if week.is_recovery else next(names) for week in skeleton.weeks]


def build_skeleton_prompt(
    skeleton: PlanSkeleton, kinds: list[str], inputs: PlanInputs, evidence: list[RetrievedChunk]
) -> str:
    """Numeric, identifier-free payload (RNF-04): the fixed weeks, metrics and evidence."""
    safety = inputs.safety
    weeks = [
        {
            "week": week.index + 1,
            "kind": week.kind,
            "days": dict(zip(WEEKDAYS, kinds[week.index * 7 : week.index * 7 + 7], strict=True)),
        }
        for week in skeleton.weeks
    ]
    payload = {
        "plan": {
            "weeks": weeks,
            "loading_weeks": [w.index + 1 for w in skeleton.weeks if not w.is_recovery],
            "allowed_focus": list(FOCUS_OPTIONS),
        },
        "safety_decision": {
            "flags": [flag.value for flag in safety.flags],
            "max_allowed_zone": safety.max_allowed_zone,
            "volume_reduction_pct": safety.volume_reduction_pct,
        },
        "metrics": metrics_payload(inputs.context),
        "evidence": [
            {
                "chunk_id": c.chunk_id,
                "source_title": c.source_title,
                "section_title": c.section_title,
                "content": c.content,
            }
            for c in evidence
        ],
    }
    return json.dumps(payload, ensure_ascii=False)


def focus_schema(loading_weeks: int) -> dict[str, Any]:
    return {
        "type": "object",
        "additionalProperties": False,
        "required": ["week_focus", "cited_chunk_ids"],
        "properties": {
            "week_focus": {
                "type": "array",
                "minItems": loading_weeks,
                "maxItems": loading_weeks,
                "items": {"type": "string", "enum": list(FOCUS_OPTIONS)},
            },
            "cited_chunk_ids": {
                "type": "array",
                "minItems": 1,
                "maxItems": 5,
                "items": {"type": "string"},
            },
        },
    }


def check_reply(
    raw: str, loading_weeks: int, retrieved: list[str]
) -> tuple[FocusReply | None, list[str]]:
    try:
        reply = FocusReply.model_validate_json(raw)
    except ValidationError as error:
        return None, [f"SCHEMA: {e['loc']} {e['msg']}" for e in error.errors()[:5]]
    problems = []
    if len(reply.week_focus) != loading_weeks:
        problems.append(f"WEEK_FOCUS: give exactly {loading_weeks} focus values")
    cited = [c for c in dict.fromkeys(reply.cited_chunk_ids) if c in retrieved]
    if not cited:
        problems.append("CITATIONS_NOT_GROUNDED: cite at least one retrieved chunk_id")
    return (
        (reply.model_copy(update={"cited_chunk_ids": cited}), [])
        if not problems
        else (None, problems)
    )


def _focus_and_citations(
    prompt: str, loading_weeks: int, retrieved: list[str], llm: LLMClient
) -> tuple[list[ModelWeekFocus], list[str], bool, list[str]]:
    """Focus and grounded citations, whether they are the fallback, and the last problems."""
    problems: list[str] = []
    for attempt in range(MAX_ATTEMPTS):
        user = prompt
        if problems:
            user += "\n\nYour previous answer was rejected. Fix: " + "; ".join(problems)
        reply, problems = check_reply(
            llm.complete_json(SKELETON_SYSTEM_PROMPT, user, focus_schema(loading_weeks)),
            loading_weeks,
            retrieved,
        )
        if reply is not None:
            return list(reply.week_focus), reply.cited_chunk_ids, False, []
        logger.warning("skeleton focus %d rejected: %s", attempt + 1, "; ".join(problems))
    fallback = [FALLBACK_FOCUS[i % len(FALLBACK_FOCUS)] for i in range(loading_weeks)]
    return fallback, retrieved[:FALLBACK_CITATIONS], True, problems


def _quality_days(weeks: list[PlanWeek]) -> list[QualityDay]:
    return [
        QualityDay(day.session_kind, day.is_hard, day.run_duration_min, day.from_history)
        for week in weeks
        for day in week.days
    ]


def expand_within_ramp(
    day_kinds: list[PlannedSessionKind],
    inputs: PlanInputs,
    skeleton: PlanSkeleton,
    focus: list[WeekFocus],
) -> list[PlanWeek]:
    """`expand_plan` with the skeleton factors, lowering the first week that runs more than
    +10 % over the previous loading week (history included) until none does or the factor
    reaches its floor. A deload keeps its cut against the loading week it follows, so a
    lowered loading week lowers the deload after it too."""
    factors = [week.volume_factor for week in skeleton.weeks]
    recovery = [week.is_recovery for week in skeleton.weeks]
    while True:
        weeks = expand_plan(day_kinds, inputs, tuple(_keep_deload_cut(factors, skeleton)), focus)
        steep = first_steep_week(weekly_run_minutes(_quality_days(weeks)), recovery)
        if steep is None or factors[steep] - RAMP_FACTOR_STEP < MIN_RAMP_FACTOR:
            return weeks
        factors[steep] = round(factors[steep] - RAMP_FACTOR_STEP, 2)


def _keep_deload_cut(factors: list[float], skeleton: PlanSkeleton) -> list[float]:
    """Each deload week at most DELOAD_FACTOR times the loading week before it."""
    kept = list(factors)
    for index, week in enumerate(skeleton.weeks):
        if week.kind == "deload" and index > 0 and not skeleton.weeks[index - 1].is_recovery:
            kept[index] = min(kept[index], round(DELOAD_FACTOR * kept[index - 1], 2))
    return kept


def generate_skeleton_plan(
    inputs: PlanInputs,
    answers: ColdStartAnswers,
    *,
    retrieve: TemplateRetriever,
    llm: LLMClient,
    source_mode: SourceMode,
) -> SkeletonPlanRun:
    skeleton = plan_skeleton(answers, inputs)
    kinds, broken = locked_kinds(skeleton, inputs)
    template_keys = plan_queries(inputs.safety)
    evidence = retrieve_evidence(template_keys, retrieve)
    if not evidence:
        raise NoEvidenceError(PLAN_TEMPLATE)
    loading = sum(not week.is_recovery for week in skeleton.weeks)
    prompt = build_skeleton_prompt(skeleton, kinds, inputs, evidence)
    focus, cited, fallback, problems = _focus_and_citations(
        prompt, loading, [c.chunk_id for c in evidence], llm
    )
    by_id = {c.chunk_id: c for c in evidence}
    day_kinds = cast(list[PlannedSessionKind], kinds)
    plan = TrainingPlan(
        start_date=inputs.start_date,
        end_date=inputs.start_date + timedelta(days=PLAN_DAYS - 1),
        source_mode=source_mode,
        weeks=expand_within_ramp(day_kinds, inputs, skeleton, week_focus(skeleton, focus)),
        citations=[citation_of(by_id[cid]) for cid in cited],
        template_keys=template_keys,
        llm_provider=llm.provider,
        llm_model=llm.model,
        from_fallback=fallback,
    )
    outcome = "fallback" if fallback else "accepted"
    return SkeletonPlanRun(PlanRun(plan, outcome, tuple(broken + problems), evidence), skeleton)


def assess_training_plan(
    plan: TrainingPlan, skeleton: PlanSkeleton, goal: TrainingGoal
) -> PlanQuality:
    """The plan-quality metric of a stored plan against its skeleton's deload and taper weeks."""
    return assess_plan(
        _quality_days(plan.weeks),
        start=plan.start_date,
        recovery_weeks=[week.is_recovery for week in skeleton.weeks],
        race_date=goal.race_date,
        long_run_weekday=WEEKDAYS.index(goal.long_run_day) if goal.long_run_day else None,
    )
