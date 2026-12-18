"""Weekly advance of the plan (CU-08): detail the next week and slide the 4-week outline.

Pure and deterministic. The factor of the next week is the lowest of the outline factor, the
level factor and the ACWR factor (doc 10), then it is held to +10 % over the finished load week
and never raised after an unfulfilled week. After 3 load weeks the next one is a deload (0.7);
the taper cuts volume and keeps intensity (periodization), never above the first taper factor
(0.75) whatever the outline says. With under 4 weeks of history nothing
is invented: the factor stays at the base 1.0. The unfulfilled threshold (under half of the
planned sessions) and the short-history length are DailyFitness conventions.
"""

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

from app.domain.models import AthleteLevel
from app.domain.numeric import round_half_up
from app.domain.periodization import (
    BLOCK_WEEKS,
    BUILD_WEEKS_PER_BLOCK,
    DELOAD_FACTOR,
    TAPER_FACTORS,
    WEEK_DAYS,
    BuildFactors,
    Goal,
    WeekKind,
    periodize,
)
from app.domain.plan_rules import LEVEL_RULES, level_build_factors, week_volume_factors
from app.domain.training_load import AcwrStatus

type AdvanceReason = Literal[
    "deload_after_load_weeks",
    "taper_keeps_intensity",
    "acwr_caution",
    "acwr_spike",
    "level_cap",
    "growth_cap",
    "unfulfilled_week",
    "short_history",
]

HISTORY_WEEKS = 12
MIN_HISTORY_WEEKS = 4
# Share of planned sessions below which a week counts as unfulfilled.
FULFILLED_FROM = 0.5
MAX_WEEKLY_GROWTH = 1.1
BASE_FACTOR = 1.0


@dataclass(frozen=True, slots=True)
class WeekOutline:
    start: date
    kind: WeekKind
    volume_factor: float


@dataclass(frozen=True, slots=True)
class FinishedWeek:
    kind: WeekKind
    volume_factor: float
    sessions_planned: int
    sessions_done: int
    # Load weeks in a row up to and including this one (0 when it was a deload or taper week).
    consecutive_build_weeks: int


@dataclass(frozen=True, slots=True)
class AdvanceInput:
    goal: Goal
    race_date: date | None
    level: AthleteLevel
    acwr_status: AcwrStatus
    finished: FinishedWeek
    # The 4 coming weeks, next week first.
    outline: tuple[WeekOutline, ...]
    # Weekly systemic load (AU) of the last weeks, oldest first, 0.0 for a week without data.
    weekly_load_au: tuple[float, ...]


@dataclass(frozen=True, slots=True)
class NextWeek:
    start: date
    kind: WeekKind
    volume_factor: float
    keep_intensity: bool
    reasons: tuple[AdvanceReason, ...]


@dataclass(frozen=True, slots=True)
class AdvancedPlan:
    next_week: NextWeek
    # The 4 weeks after `next_week`; shorter when the race falls inside them.
    outline: tuple[WeekOutline, ...]
    history_weeks_used: int


def advance_plan(plan: AdvanceInput) -> AdvancedPlan:
    _validate(plan)
    history_weeks = sum(load > 0 for load in plan.weekly_load_au[-HISTORY_WEEKS:])
    head, *rest = plan.outline
    next_week = _next_week(plan, head, history_weeks)
    outline = (*rest, *_appended_week(plan, head, rest))
    return AdvancedPlan(next_week, outline, history_weeks)


def _validate(plan: AdvanceInput) -> None:
    finished = plan.finished
    if not plan.outline:
        raise ValueError("the outline needs at least the next week")
    if min(finished.sessions_planned, finished.sessions_done, finished.consecutive_build_weeks) < 0:
        raise ValueError("session and week counts cannot be negative")
    if plan.race_date is not None and plan.race_date < plan.outline[0].start:
        raise ValueError("the race is already past: there is no week to advance")


def _next_week(plan: AdvanceInput, head: WeekOutline, history_weeks: int) -> NextWeek:
    finished = plan.finished
    reasons: list[AdvanceReason] = []
    kind = head.kind
    if kind == "build" and finished.consecutive_build_weeks >= BUILD_WEEKS_PER_BLOCK:
        kind = "deload"
        reasons.append("deload_after_load_weeks")
    if kind == "deload":
        factor = DELOAD_FACTOR
    elif kind == "taper":
        # The outline comes from the client: a taper week never rises above the first cut.
        factor = min(head.volume_factor, TAPER_FACTORS[0])
        reasons.append("taper_keeps_intensity")
    else:
        factor = _build_factor(plan, head, history_weeks, reasons)
    if kind != "deload" and factor > finished.volume_factor and _unfulfilled(finished):
        factor = finished.volume_factor
        reasons.append("unfulfilled_week")
    return NextWeek(head.start, kind, round_half_up(factor, 2), kind != "build", tuple(reasons))


def _build_factor(
    plan: AdvanceInput, head: WeekOutline, history_weeks: int, reasons: list[AdvanceReason]
) -> float:
    finished = plan.finished
    position = min(finished.consecutive_build_weeks, BUILD_WEEKS_PER_BLOCK - 1)
    level_factor = LEVEL_RULES[plan.level].week_factors[position]
    acwr_factor = week_volume_factors(plan.acwr_status)[position]
    factor = min(head.volume_factor, level_factor, acwr_factor)
    if level_factor < head.volume_factor:
        reasons.append("level_cap")
    if acwr_factor < head.volume_factor and plan.acwr_status in ("caution", "spike"):
        reasons.append("acwr_spike" if plan.acwr_status == "spike" else "acwr_caution")
    if finished.kind == "build" and factor > finished.volume_factor * MAX_WEEKLY_GROWTH:
        factor = finished.volume_factor * MAX_WEEKLY_GROWTH
        reasons.append("growth_cap")
    if history_weeks < MIN_HISTORY_WEEKS and factor > BASE_FACTOR:
        factor = BASE_FACTOR
        reasons.append("short_history")
    return factor


def _unfulfilled(finished: FinishedWeek) -> bool:
    if finished.sessions_planned == 0:
        return False
    return finished.sessions_done / finished.sessions_planned < FULFILLED_FROM


def _appended_week(
    plan: AdvanceInput, head: WeekOutline, rest: list[WeekOutline]
) -> tuple[WeekOutline, ...]:
    """The week that enters the outline, 4 weeks after the next one."""
    start = head.start + timedelta(weeks=BLOCK_WEEKS)
    if plan.race_date is None:
        return (_rolling_week(start, head, rest, level_build_factors(plan.level)),)
    skeleton = periodize(
        plan.goal, head.start, plan.race_date, level_build_factors(plan.level)
    ).weeks
    if len(skeleton) <= BLOCK_WEEKS:
        return ()
    week = skeleton[BLOCK_WEEKS]
    return (WeekOutline(start, week.kind, week.volume_factor),)


def _rolling_week(
    start: date, head: WeekOutline, rest: list[WeekOutline], build_factors: BuildFactors
) -> WeekOutline:
    """Without a race the blocks repeat: 3 load weeks, then a deload."""
    streak = 0
    for week in (head, *rest):
        streak = streak + 1 if week.kind == "build" else 0
    if streak >= BUILD_WEEKS_PER_BLOCK:
        return WeekOutline(start, "deload", DELOAD_FACTOR)
    return WeekOutline(start, "build", build_factors[streak])


__all__ = ["WEEK_DAYS", "advance_plan"]
