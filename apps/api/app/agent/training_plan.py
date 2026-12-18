"""The 4-week plan (RF-14): the LLM proposes day kinds and week focus with closed options;
code fixes history, checks the spacing rules, applies progression and deload, and fuel."""

import json
import logging
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any, Literal

from pydantic import ValidationError

from app.agent.coach import metrics_payload, strength_payload
from app.agent.contracts import (
    CoachContext,
    PlanDay,
    PlanDraft,
    PlannedSession,
    PlannedSessionKind,
    PlanReply,
    PlanWeek,
    PrescriptionDiscipline,
    RetrievedChunk,
    SourceMode,
    TrainingPlan,
    WeekFocus,
)
from app.agent.graph import NoEvidenceError, citation_of
from app.agent.llm import LLMClient
from app.agent.query_synthesizer import FLAG_TEMPLATES
from app.agent.retriever import TemplateRetriever, retrieve_evidence
from app.agent.session_plans import content_seconds, planned_content, run_minutes
from app.domain.athlete_level import RETURN_VOLUME_FACTOR, SessionProfile
from app.domain.models import SafetyDecision
from app.domain.plan_rules import (
    HARD_KINDS,
    PLAN_DAYS,
    RUN_DAY_KINDS,
    WEEK_DAYS,
    WEEKDAYS,
    PlanLimits,
    blocked_kinds_today,
    day_label,
    drop_hard_days,
    fueling_profile,
    light_gym_days,
    move_to_training_days,
    planned_run_minutes,
    session_kcal,
    spacing_violations,
    week_volume_factors,
)

logger = logging.getLogger(__name__)

PLAN_TEMPLATE = "training_block_periodization"
MAX_PLAN_TEMPLATES = 2
MAX_ATTEMPTS = 2
FALLBACK_CITATIONS = 2
# Code eases at most this many days of a model plan (about one a week); a draft that needs
# more is not the model's plan any more, so the template is used.
MAX_REPAIRED_DAYS = 4
KINDS: tuple[PlannedSessionKind, ...] = (
    "rest",
    "easy_run",
    "quality_run",
    "interval_run",
    "long_run",
    "strength",
    "double_run_strength",
)
# Fallback week (DailyFitness convention): one quality day, one long run, two strength days
# and two rest days, with every hard day between easy ones.
TEMPLATE_WEEK: tuple[PlannedSessionKind, ...] = (
    "strength",
    "quality_run",
    "easy_run",
    "double_run_strength",
    "rest",
    "long_run",
    "rest",
)
# Beginner runner (doc 11, owner decision 2026-12-08): at most 3 days with running, Z2 only
# in week 1, then one light quality day a week.
BEGINNER_FIRST_WEEK: tuple[PlannedSessionKind, ...] = (
    "strength",
    "easy_run",
    "rest",
    "easy_run",
    "strength",
    "long_run",
    "rest",
)
BEGINNER_WEEK: tuple[PlannedSessionKind, ...] = (
    "strength",
    "quality_run",
    "rest",
    "easy_run",
    "strength",
    "long_run",
    "rest",
)
FALLBACK_FOCUS = ("aerobic_base", "mixed", "threshold")

type Outcome = Literal["accepted", "repaired", "fallback"]

PLAN_SYSTEM_PROMPT = """You are the DailyFitness sports coach. You plan the next four weeks \
for an anonymous athlete from numeric metrics only. Your answer is data the app executes.

Return:
- week_focus: the focus of weeks 1-3. Week 4 is always a deload week, set by the app.
- weeks: the 4 weeks from plan_request.start_date (a Monday), each with one session kind \
for every day from monday to sunday.
- cited_chunk_ids: chunk_ids from the evidence that ground the plan.

Hard rules:
- Days listed in plan_request.fixed_days already happened: copy their kind unchanged.
- Every other day on a weekday not in plan_request.training_days is rest.
- Never put two hard days (quality_run, interval_run, long_run) in a row, also across \
weeks (sunday then monday) and right after a fixed hard day (a fixed day with "hard": true \
is one too). If \
plan_request.day_before_start_hard is true, week 1 monday cannot be hard either.
- Every week: at most 1 long_run and at least 1 rest day.
- plan_request.level_rules is binding. Week N has at most max_intensity_days_by_week[N-1] \
quality_run or interval_run days, and exactly quality_run_days_by_week[N-1] quality_run \
days when that list is given. At most max_run_days_per_week days with running \
(easy_run, quality_run, interval_run, long_run, double_run_strength). No interval_run \
unless interval_run_allowed. No quality_run, interval_run or long_run up to and \
including easy_runs_until (a return after a break).
- Week 4 is the deload: it has at most one quality_run or interval_run, even when weeks \
1-3 have two. Never copy an earlier week into week 4 unchanged: turn its second intensity \
day into easy_run.
- Before answering, count in each week the intensity days and the days with running, and \
check them against level_rules.
- The safety decision is binding for plan_request.today: unless that day is fixed, its kind \
cannot be any of plan_request.today_cannot_be. Respect the load state for the whole block.
- With metrics.running_level "beginner", heart-rate drift is expected and never a reason \
to plan easier days.
- Do not write durations, loads or calories: the app computes them.
- Ground the plan in the evidence; never write chunk_ids anywhere except cited_chunk_ids."""

KIND_SCHEMA: dict[str, Any] = {"type": "string", "enum": list(KINDS)}
WEEK_SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": list(WEEKDAYS),
    "properties": {weekday: KIND_SCHEMA for weekday in WEEKDAYS},
}
PLAN_SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": ["week_focus", "weeks", "cited_chunk_ids"],
    "properties": {
        "week_focus": {
            "type": "array",
            "minItems": 3,
            "maxItems": 3,
            "items": {
                "type": "string",
                "enum": ["aerobic_base", "threshold", "intervals", "strength", "mixed"],
            },
        },
        "weeks": {"type": "array", "minItems": 4, "maxItems": 4, "items": WEEK_SCHEMA},
        "cited_chunk_ids": {
            "type": "array",
            "minItems": 1,
            "maxItems": 5,
            "items": {"type": "string"},
        },
    },
}


@dataclass(frozen=True, slots=True)
class HistoryDay:
    """A plan day fixed by history: what was logged as planned, or what was recorded."""

    kind: PlannedSessionKind
    run_minutes: float
    workout_kcal: float
    # Recorded intervals and gym on the same day: hard, whatever `kind` says.
    intervals_with_gym: bool = False

    @property
    def is_hard(self) -> bool:
        return self.intervals_with_gym or self.kind in HARD_KINDS


@dataclass(frozen=True)
class PlanInputs:
    context: CoachContext
    safety: SafetyDecision
    start_date: date
    fixed: dict[date, HistoryDay]
    run_kcal_per_min: float
    strength_kcal_per_min: float
    # The history day before start_date was hard: the first plan day cannot be hard.
    hard_before_start: bool = False
    # Weekdays the athlete can train (0 = monday), from the stored goal (ADR-012).
    available_days: frozenset[int] = frozenset(range(WEEK_DAYS))

    def dates(self) -> list[date]:
        return [self.start_date + timedelta(days=i) for i in range(PLAN_DAYS)]

    def limits(self) -> PlanLimits:
        athlete = self.context.athlete
        until = athlete.running_return_until
        easy_until = -1 if until is None else min((until - self.start_date).days, PLAN_DAYS - 1)
        interval_gym_days = frozenset(
            (day - self.start_date).days
            for day, fixed in self.fixed.items()
            if fixed.intervals_with_gym
        )
        return PlanLimits(
            level=athlete.running,
            easy_until=easy_until,
            interval_gym_days=interval_gym_days,
            today=(self.context.as_of - self.start_date).days,
            today_blocked=blocked_kinds_today(self.safety),
            unavailable=frozenset(
                i for i in range(PLAN_DAYS) if i % WEEK_DAYS not in self.available_days
            ),
        )

    def fixed_mask(self) -> list[bool]:
        return [day in self.fixed for day in self.dates()]


@dataclass(frozen=True)
class PlanRun:
    plan: TrainingPlan
    outcome: Outcome
    violations: tuple[str, ...]
    evidence: list[RetrievedChunk]


def plan_queries(safety: SafetyDecision) -> list[str]:
    """The periodization evidence first, then the most restrictive safety concern."""
    flagged = [template for flag, template in FLAG_TEMPLATES if flag in safety.flags]
    return list(dict.fromkeys([PLAN_TEMPLATE, *flagged]))[:MAX_PLAN_TEMPLATES]


def _day_ref(index: int) -> dict[str, int | str]:
    return {"week": index // WEEK_DAYS + 1, "day": WEEKDAYS[index % WEEK_DAYS]}


def _level_rules(limits: PlanLimits) -> dict[str, Any]:
    rules = limits.rules
    return {
        "running_level": limits.level,
        "max_run_days_per_week": rules.max_run_days,
        "max_intensity_days_by_week": list(rules.max_intensity_days),
        "quality_run_days_by_week": None
        if rules.quality_days is None
        else list(rules.quality_days),
        "interval_run_allowed": rules.interval_run,
        "easy_runs_until": None if limits.easy_until < 0 else _day_ref(limits.easy_until),
    }


def build_plan_prompt(inputs: PlanInputs, evidence: list[RetrievedChunk]) -> str:
    """Numeric, identifier-free payload (RNF-04), like the daily coach prompt. Days are
    named as in the reply (week and weekday), never as dates or flat indexes."""
    dates = inputs.dates()
    safety = inputs.safety
    payload = {
        "plan_request": {
            "start_date": inputs.start_date.isoformat(),
            "today": _day_ref(dates.index(inputs.context.as_of)),
            "day_before_start_hard": inputs.hard_before_start,
            "training_days": [WEEKDAYS[d] for d in sorted(inputs.available_days)],
            "today_cannot_be": sorted(inputs.limits().today_blocked),
            "fixed_days": [
                {**_day_ref(i), "kind": inputs.fixed[day].kind}
                | ({"hard": True} if inputs.fixed[day].intervals_with_gym else {})
                for i, day in enumerate(dates)
                if day in inputs.fixed
            ],
            "level_rules": _level_rules(inputs.limits()),
        },
        "safety_decision": {
            "flags": [flag.value for flag in safety.flags],
            "max_allowed_zone": safety.max_allowed_zone,
            "max_allowed_rpe": safety.max_allowed_rpe,
            "volume_reduction_pct": safety.volume_reduction_pct,
        },
        "metrics": metrics_payload(inputs.context),
        "strength": strength_payload(inputs.context),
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


def _with_history(kinds: list[PlannedSessionKind], inputs: PlanInputs) -> list[str]:
    return [
        inputs.fixed[day].kind if day in inputs.fixed else kind
        for day, kind in zip(inputs.dates(), kinds, strict=True)
    ]


def check_plan(draft: PlanDraft, inputs: PlanInputs, retrieved_ids: list[str]) -> list[str]:
    violations = []
    if not set(draft.cited_chunk_ids) & set(retrieved_ids):
        violations.append("CITATIONS_NOT_GROUNDED: cite at least one retrieved chunk_id")
    changed = [
        f"{day_label(i)} is {inputs.fixed[day].kind}"
        for i, (day, kind) in enumerate(zip(inputs.dates(), draft.day_kinds, strict=True))
        if day in inputs.fixed and inputs.fixed[day].kind != kind
    ]
    if changed:
        violations.append("FIXED_DAYS: " + ", ".join(changed))
    kinds = _with_history(draft.day_kinds, inputs)
    return violations + spacing_violations(
        kinds,
        inputs.fixed_mask(),
        hard_before_start=inputs.hard_before_start,
        limits=inputs.limits(),
    )


def _template(inputs: PlanInputs) -> list[PlannedSessionKind]:
    if inputs.context.athlete.running == "beginner":
        return [*BEGINNER_FIRST_WEEK, *BEGINNER_WEEK * (PLAN_DAYS // WEEK_DAYS - 1)]
    return list(TEMPLATE_WEEK) * (PLAN_DAYS // WEEK_DAYS)


def fallback_plan_draft(inputs: PlanInputs, cited: list[str]) -> PlanDraft:
    """Template weeks around the fixed days, their sessions moved to the training days;
    deterministic and inside every spacing and level rule."""
    fixed, limits = inputs.fixed_mask(), inputs.limits()
    moved = move_to_training_days(
        _with_history(_template(inputs), inputs),
        fixed,
        hard_before_start=inputs.hard_before_start,
        limits=limits,
    )
    kinds = drop_hard_days(moved, fixed, hard_before_start=inputs.hard_before_start, limits=limits)
    return PlanDraft(week_focus=list(FALLBACK_FOCUS), day_kinds=kinds, cited_chunk_ids=cited)


def repair_plan_draft(
    draft: PlanDraft, inputs: PlanInputs, retrieved_ids: list[str]
) -> PlanDraft | None:
    """The model's own month with history restored and the days that break a rule eased
    (`drop_hard_days`); None when that is not enough or changes too many days."""
    proposed = _with_history(draft.day_kinds, inputs)
    kinds = drop_hard_days(
        proposed,
        inputs.fixed_mask(),
        hard_before_start=inputs.hard_before_start,
        limits=inputs.limits(),
    )
    repaired = draft.model_copy(update={"day_kinds": kinds})
    eased = sum(before != after for before, after in zip(proposed, kinds, strict=True))
    too_much = eased > MAX_REPAIRED_DAYS or check_plan(repaired, inputs, retrieved_ids)
    return None if too_much else repaired


def _grounded(draft: PlanDraft, retrieved_ids: list[str]) -> PlanDraft:
    cited = [c for c in dict.fromkeys(draft.cited_chunk_ids) if c in retrieved_ids]
    return draft.model_copy(update={"cited_chunk_ids": cited})


def _discipline(kind: str) -> PrescriptionDiscipline:
    if kind == "rest":
        return "rest"
    if kind == "strength":
        return "strength"
    return "hybrid" if kind == "double_run_strength" else "running"


def _strength_minutes(
    kind: PlannedSessionKind, profile: SessionProfile, *, upper_body: bool = False
) -> float:
    if kind not in ("strength", "double_run_strength"):
        return 0.0
    session = PlannedSession(kind, profile=profile, upper_body=upper_body)
    lifts = planned_content(session).model_copy(update={"run_segments": []})
    return content_seconds(lifts, None) / 60


def _run_minutes(
    day: date,
    kind: PlannedSessionKind,
    factor: float,
    inputs: PlanInputs,
    planned: list[tuple[date, float]],
) -> float:
    """Level base minutes and week factor; shorter in return mode; never above 110 % of the
    longest run of the 30 days before (recorded, and this plan's own once there is one)."""
    athlete = inputs.context.athlete
    if kind not in RUN_DAY_KINDS:
        return 0.0
    if athlete.running_return_on(day):
        factor = min(factor, RETURN_VOLUME_FACTOR)
    minutes = planned_run_minutes(run_minutes(kind, athlete.running), factor)
    cap = athlete.max_run_min(day, tuple(planned))
    return minutes if cap is None else max(1.0, min(minutes, cap))


def _planned_day(
    day: date,
    kind: PlannedSessionKind,
    factor: float,
    inputs: PlanInputs,
    planned: list[tuple[date, float]],
    *,
    upper_body: bool = False,
) -> PlanDay:
    run_min = _run_minutes(day, kind, factor, inputs, planned)
    if run_min > 0:
        planned.append((day, run_min))
    profile = inputs.context.athlete.session(day)
    kcal = session_kcal(
        run_min,
        _strength_minutes(kind, profile, upper_body=upper_body),
        inputs.run_kcal_per_min,
        inputs.strength_kcal_per_min,
    )
    return PlanDay(
        plan_date=day,
        session_kind=kind,
        discipline=_discipline(kind),
        is_hard=kind in HARD_KINDS,
        run_duration_min=run_min,
        planned_workout_kcal=min(kcal, 6000.0),
        fueling_profile=fueling_profile(kind, run_min),
        from_history=False,
    )


def _history_day(day: date, fixed: HistoryDay) -> PlanDay:
    return PlanDay(
        plan_date=day,
        session_kind=fixed.kind,
        discipline=_discipline(fixed.kind),
        is_hard=fixed.is_hard,
        run_duration_min=round(fixed.run_minutes, 1),
        planned_workout_kcal=round(min(fixed.workout_kcal, 6000.0), 1),
        fueling_profile=fueling_profile(fixed.kind, fixed.run_minutes),
        from_history=True,
    )


def _light_days(day_kinds: list[PlannedSessionKind], inputs: PlanInputs) -> frozenset[int]:
    """Plan day indexes of the light gym days; the day before the plan comes from history."""
    days = inputs.dates()
    kinds = [
        "rest",
        *(
            inputs.fixed[d].kind if d in inputs.fixed else k
            for d, k in zip(days, day_kinds, strict=True)
        ),
    ]
    hard = [
        inputs.hard_before_start,
        *(
            inputs.fixed[d].is_hard if d in inputs.fixed else k in HARD_KINDS
            for d, k in zip(days, day_kinds, strict=True)
        ),
    ]
    return frozenset(day - 1 for day in light_gym_days(kinds, hard) if day > 0)


def expand_plan(
    day_kinds: list[PlannedSessionKind],
    inputs: PlanInputs,
    factors: tuple[float, ...],
    focus: list[WeekFocus],
) -> list[PlanWeek]:
    """Dates, progression, deload and fuel: all deterministic. A gym day next to a hard day
    is the light upper-body session (`light_gym_days`)."""
    planned: list[tuple[date, float]] = []
    light = _light_days(day_kinds, inputs)
    weeks = []
    for week in range(len(factors)):
        days = []
        for offset in range(WEEK_DAYS):
            index = week * WEEK_DAYS + offset
            day = inputs.start_date + timedelta(days=index)
            if day in inputs.fixed:
                days.append(_history_day(day, inputs.fixed[day]))
            else:
                kind = day_kinds[index]
                days.append(
                    _planned_day(
                        day, kind, factors[week], inputs, planned, upper_body=index in light
                    )
                )
        weeks.append(
            PlanWeek(week_index=week + 1, focus=focus[week], volume_factor=factors[week], days=days)
        )
    return weeks


def _parse(raw: str) -> tuple[PlanDraft | None, list[str]]:
    try:
        return PlanReply.model_validate_json(raw).to_draft(), []
    except ValidationError as error:
        return None, [f"SCHEMA: {e['loc']} {e['msg']}" for e in error.errors()[:5]]


def _draft_plan(
    inputs: PlanInputs, evidence: list[RetrievedChunk], llm: LLMClient
) -> tuple[PlanDraft, Outcome, tuple[str, ...]]:
    retrieved_ids = [c.chunk_id for c in evidence]
    prompt = build_plan_prompt(inputs, evidence)
    violations: list[str] = []
    rejected: list[PlanDraft] = []
    for attempt in range(MAX_ATTEMPTS):
        user = prompt
        if violations:
            user += "\n\nYour previous plan was rejected. Fix: " + "; ".join(violations)
        draft, violations = _parse(llm.complete_json(PLAN_SYSTEM_PROMPT, user, PLAN_SCHEMA))
        if draft is not None:
            violations = check_plan(draft, inputs, retrieved_ids)
        if draft is None or violations:
            # Rule codes, week and weekday labels and session kinds only: no personal data.
            logger.warning("plan draft %d rejected: %s", attempt + 1, "; ".join(violations))
            rejected += [draft] if draft is not None else []
            continue
        return _grounded(draft, retrieved_ids), "accepted" if attempt == 0 else "repaired", ()
    # Before the template: the latest model draft that code can bring inside the rules.
    for draft in reversed(rejected):
        if (repaired := repair_plan_draft(draft, inputs, retrieved_ids)) is not None:
            logger.warning("plan repaired by code")
            return _grounded(repaired, retrieved_ids), "repaired", tuple(violations)
    fallback = fallback_plan_draft(inputs, retrieved_ids[:FALLBACK_CITATIONS])
    return fallback, "fallback", tuple(violations)


def generate_training_plan(
    inputs: PlanInputs, *, retrieve: TemplateRetriever, llm: LLMClient, source_mode: SourceMode
) -> PlanRun:
    template_keys = plan_queries(inputs.safety)
    evidence = retrieve_evidence(template_keys, retrieve)
    if not evidence:
        raise NoEvidenceError(PLAN_TEMPLATE)
    draft, outcome, violations = _draft_plan(inputs, evidence, llm)
    by_id = {c.chunk_id: c for c in evidence}
    plan = TrainingPlan(
        start_date=inputs.start_date,
        end_date=inputs.start_date + timedelta(days=PLAN_DAYS - 1),
        source_mode=source_mode,
        weeks=expand_plan(
            draft.day_kinds,
            inputs,
            week_volume_factors(inputs.context.load.acwr_status, inputs.context.athlete.running),
            [*draft.week_focus, "deload"],
        ),
        citations=[citation_of(by_id[cid]) for cid in draft.cited_chunk_ids],
        template_keys=template_keys,
        llm_provider=llm.provider,
        llm_model=llm.model,
        from_fallback=outcome == "fallback",
    )
    return PlanRun(plan, outcome, violations, evidence)
