"""Cold-start plan (CU-07, ADR-012): closed onboarding answers -> 4-week outline + 7 days.

The outline takes the focus of each week from the periodization skeleton (blocks counted back
from the race date, or a rolling 3+1 block without one); only the next 7 days are detailed.
The first day is always a soft session and today's safety decision still rules out what it
blocks (`blocked_kinds_today`). From the race date on there is no hard day: race day and the 2
days after it are rest, then easy at most until the 7th day after it (`race_day_kind`).
Gym routines come from one split that stays the same for the whole block (owner's private
notes on gym programming): full body for 2-3 gym days, upper/lower
from 4. Heavy gym days (full body, lower) count as hard days next to long and quality runs, so
no two hard days follow each other. The weekly pattern places its quality runs together with the
other sessions: gym days move to make room, and when a week cannot hold the first quality run
and every heavy gym day (a week of 7 days holds at most 3 hard days apart), that quality run
outranks one heavy gym day, which becomes the light upper-body session (`LIGHT_ROUTINE`: never
legs, not a hard day), so the athlete keeps every gym day (owner decision 2026-12-13); further
quality runs never cost a heavy gym day. Session counts, the run-day caps per weekly volume band,
the single quality day of a cold start and the «pocos días» threshold are DailyFitness
conventions [P], not literature figures. Pure and deterministic.
"""

from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date, timedelta
from enum import StrEnum
from itertools import combinations
from math import ceil

from app.domain.models import AthleteLevel, SafetyDecision, Zone
from app.domain.periodization import BLOCK_WEEKS, Goal, Periodization, periodize
from app.domain.plan_rules import (
    LEVEL_RULES,
    MIN_REST_DAYS,
    RACE_EASY_DAYS_AFTER,
    RUN_MIN,
    SAFE_SWAPS,
    WEEK_DAYS,
    WEEKDAYS,
    blocked_kinds_today,
    level_build_factors,
    planned_run_minutes,
    race_day_kind,
)


class Focus(StrEnum):
    HEALTH = "health"
    MUSCLE = "muscle"
    RUN = "run"
    HYBRID = "hybrid"


class WeeklyVolume(StrEnum):
    UP_TO_10 = "0_10"
    FROM_10_TO_25 = "10_25"
    FROM_25_TO_40 = "25_40"
    OVER_40 = "40_plus"


class Weekday(StrEnum):
    MONDAY = "monday"
    TUESDAY = "tuesday"
    WEDNESDAY = "wednesday"
    THURSDAY = "thursday"
    FRIDAY = "friday"
    SATURDAY = "saturday"
    SUNDAY = "sunday"


class DayKind(StrEnum):
    REST = "rest"
    EASY_RUN = "easy_run"
    QUALITY_RUN = "quality_run"
    LONG_RUN = "long_run"
    STRENGTH = "strength"


class GymRoutine(StrEnum):
    FULL_BODY_A = "full_body_a"
    FULL_BODY_B = "full_body_b"
    UPPER = "upper"
    LOWER = "lower"


class WeekFocus(StrEnum):
    CALIBRATION = "calibration"
    BUILD = "build"
    DELOAD = "deload"
    TAPER = "taper"


class PlanNotice(StrEnum):
    FEW_DAYS = "few_days"
    SHORT_LEAD = "short_lead"
    SAFETY_ADJUSTED_TODAY = "safety_adjusted_today"


RACE_FOCUSES = frozenset({Focus.RUN, Focus.HYBRID})
MAX_SESSION_DAYS = WEEK_DAYS - MIN_REST_DAYS
RUN_DAYS_BY_VOLUME: dict[WeeklyVolume, int] = {
    WeeklyVolume.UP_TO_10: 3,
    WeeklyVolume.FROM_10_TO_25: 4,
    WeeklyVolume.FROM_25_TO_40: 5,
    WeeklyVolume.OVER_40: 6,
}
GYM_DAYS = 2
MUSCLE_GYM_DAYS = 4
MUSCLE_RUN_DAYS = 2
UPPER_LOWER_FROM = 4
FULL_BODY_SPLIT = (GymRoutine.FULL_BODY_A, GymRoutine.FULL_BODY_B)
UPPER_LOWER_SPLIT = (GymRoutine.UPPER, GymRoutine.LOWER)
HEAVY_ROUTINES = frozenset({GymRoutine.FULL_BODY_A, GymRoutine.FULL_BODY_B, GymRoutine.LOWER})
# What a heavy gym day next to a hard day becomes: low fatigue, no legs, not a hard day.
LIGHT_ROUTINE = GymRoutine.UPPER
# A cold start has no data yet: at most one quality day in the first week.
COLD_START_MAX_QUALITY = 1
# Fewer available days than this raise the «pocos días» notice.
FEW_DAYS_BELOW = 3
RUN_KINDS = frozenset({DayKind.EASY_RUN, DayKind.QUALITY_RUN, DayKind.LONG_RUN})
HARD_RUNS = frozenset({DayKind.QUALITY_RUN, DayKind.LONG_RUN})
QUALITY_ZONE: dict[AthleteLevel, Zone] = {
    "beginner": "Z3",
    "intermediate": "Z4",
    "experienced": "Z4",
}
EASY_ZONE: Zone = "Z2"

type Slot = tuple[DayKind, GymRoutine | None]
type Template = dict[int, Slot]


@dataclass(frozen=True, slots=True)
class ColdStartAnswers:
    """Closed CU-06 answers; `long_run_day` is required for the run and hybrid focuses."""

    focus: Focus
    goal: Goal
    race_date: date | None
    available_days: frozenset[Weekday]
    long_run_day: Weekday | None
    gym: bool
    level: AthleteLevel
    weekly_volume: WeeklyVolume

    def __post_init__(self) -> None:
        if not self.available_days:
            raise ValueError("at least one available day is required")
        if self.focus in RACE_FOCUSES and self.long_run_day is None:
            raise ValueError("run and hybrid focuses need a long run day")
        if self.long_run_day is not None and self.long_run_day not in self.available_days:
            raise ValueError("the long run day must be one of the available days")
        if self.focus not in RACE_FOCUSES and self.goal != "general_fitness":
            raise ValueError("health and muscle focuses use the general_fitness goal")


@dataclass(frozen=True, slots=True)
class OutlineWeek:
    index: int
    start: date
    focus: WeekFocus
    volume_factor: float
    block: int


@dataclass(frozen=True, slots=True)
class PlanDay:
    day: date
    weekday: Weekday
    kind: DayKind
    zone: Zone | None
    run_minutes: float
    routine: GymRoutine | None
    safety_adjusted: bool


@dataclass(frozen=True, slots=True)
class ColdStartPlan:
    start: date
    goal: Goal
    race_date: date | None
    block_count: int
    weeks: tuple[OutlineWeek, ...]
    days: tuple[PlanDay, ...]
    gym_routines: tuple[GymRoutine, ...]
    notices: tuple[PlanNotice, ...]


def build_cold_start_plan(
    answers: ColdStartAnswers, today: date, safety: SafetyDecision | None = None
) -> ColdStartPlan:
    """4-week outline from `today` plus the 7 detailed days starting today."""
    skeleton = periodize(answers.goal, today, answers.race_date, level_build_factors(answers.level))
    weeks = _outline(skeleton)
    template, routines = _week_template(answers, today.weekday())
    blocked = blocked_kinds_today(safety) if safety is not None else frozenset()
    days = tuple(
        _detail_day(answers, template, today + timedelta(days=offset), weeks[0], blocked, offset)
        for offset in range(WEEK_DAYS)
    )
    notices = _notices(answers, skeleton, days)
    block_count = ceil(len(skeleton.weeks) / BLOCK_WEEKS)
    return ColdStartPlan(
        today, answers.goal, answers.race_date, block_count, weeks, days, routines, notices
    )


def _outline(skeleton: Periodization) -> tuple[OutlineWeek, ...]:
    total = len(skeleton.weeks)
    block_count = ceil(total / BLOCK_WEEKS)
    return tuple(
        OutlineWeek(
            week.index,
            week.start,
            WeekFocus.CALIBRATION
            if week.index == 0 and week.kind == "build"
            else WeekFocus(week.kind),
            week.volume_factor,
            block_count - (total - 1 - week.index) // BLOCK_WEEKS,
        )
        for week in skeleton.weeks[:BLOCK_WEEKS]
    )


def _session_counts(answers: ColdStartAnswers) -> tuple[int, int]:
    """Run days and gym days of one week; each session takes its own day."""
    days = min(len(answers.available_days), MAX_SESSION_DAYS)
    run_cap = min(
        LEVEL_RULES[answers.level].max_run_days, RUN_DAYS_BY_VOLUME[answers.weekly_volume]
    )
    gym = _gym_target(answers.focus, days) if answers.gym else 0
    if answers.focus is Focus.RUN:
        runs = min(run_cap, days)
        gym = min(gym, days - runs)
        if _keeps_light_gym(answers, gym):
            return runs - 1, 1
        return runs, gym
    runs = min(run_cap, days - gym)
    if answers.focus is Focus.MUSCLE:
        runs = min(runs, MUSCLE_RUN_DAYS)
    return runs, gym


def _keeps_light_gym(answers: ColdStartAnswers, gym: int) -> bool:
    """Owner rule: a gym user keeps one light gym day even when run days fill every day, so an
    easy run gives way to it."""
    return answers.gym and gym == 0 and min(len(answers.available_days), MAX_SESSION_DAYS) > 1


def _natural_gym(answers: ColdStartAnswers) -> int:
    """Gym days a run focus gets after its run days took theirs."""
    days = min(len(answers.available_days), MAX_SESSION_DAYS)
    run_cap = min(
        LEVEL_RULES[answers.level].max_run_days, RUN_DAYS_BY_VOLUME[answers.weekly_volume]
    )
    gym = _gym_target(answers.focus, days) if answers.gym else 0
    return min(gym, days - min(run_cap, days))


def _gym_target(focus: Focus, days: int) -> int:
    if focus is Focus.MUSCLE:
        return min(MUSCLE_GYM_DAYS, days)
    if focus is Focus.RUN:
        return GYM_DAYS
    return min(GYM_DAYS, days // 2)


def run_days_per_week(answers: ColdStartAnswers) -> int:
    """Days with running in one week of the pattern (the long run included)."""
    return _session_counts(answers)[0]


def week_pattern(
    answers: ColdStartAnswers, quality_days: int, soft_weekday: int | None = None
) -> dict[int, DayKind]:
    """Session kind by weekday index (absent = rest) of one week after the cold start: the
    same arrangement with `quality_days` quality runs where they fit (never on
    `soft_weekday`)."""
    return {day: kind for day, (kind, _) in week_slots(answers, quality_days, soft_weekday).items()}


def week_slots(
    answers: ColdStartAnswers, quality_days: int, soft_weekday: int | None = None
) -> Template:
    """`week_pattern` with the gym routine of every strength day."""
    template, _ = _week_template(
        answers, -1 if soft_weekday is None else soft_weekday, quality_days
    )
    return template


def _week_template(
    answers: ColdStartAnswers, today: int, quality_days: int | None = None
) -> tuple[Template, tuple[GymRoutine, ...]]:
    """Weekly pattern by weekday index: the arrangement with fewest hard days in a row, then
    the most quality runs and heavy gym days kept (`_score`)."""
    runs, gym = _session_counts(answers)
    split = UPPER_LOWER_SPLIT if gym >= UPPER_LOWER_FROM else FULL_BODY_SPLIT
    if answers.focus is Focus.RUN and _keeps_light_gym(answers, _natural_gym(answers)):
        split = (LIGHT_ROUTINE, LIGHT_ROUTINE)
    heavy = sum(split[order % 2] in HEAVY_ROUTINES for order in range(gym))
    fixed: Template = {}
    if answers.focus in RACE_FOCUSES and runs and answers.long_run_day is not None:
        fixed[WEEKDAYS.index(answers.long_run_day)] = (DayKind.LONG_RUN, None)
        runs -= 1
    free = sorted(
        WEEKDAYS.index(day) for day in answers.available_days if WEEKDAYS.index(day) not in fixed
    )
    wanted = _quality_days(answers) if quality_days is None else quality_days
    quality = wanted if answers.focus in RACE_FOCUSES else 0
    candidates = (
        _lighten_crowded_gym(_arrange(fixed, run_days, gym_days, split, quality_days_))
        for gym_days in combinations(free, gym)
        for run_days in combinations([d for d in free if d not in gym_days], runs)
        for quality_days_ in _quality_choices(run_days, quality, today)
    )
    template = min(candidates, key=lambda candidate: _score(candidate, heavy, quality))
    return template, _routines(template, split)


def _routines(template: Template, split: tuple[GymRoutine, GymRoutine]) -> tuple[GymRoutine, ...]:
    """The split's routines the week uses, then the light session if it has one."""
    used = {routine for _, routine in template.values() if routine is not None}
    return tuple(routine for routine in dict.fromkeys((*split, LIGHT_ROUTINE)) if routine in used)


def _quality_choices(
    run_days: tuple[int, ...], quality: int, today: int
) -> Iterator[tuple[int, ...]]:
    """Easy-run days that may become quality runs (never today), most first."""
    allowed = [day for day in run_days if day != today]
    for count in range(min(quality, len(allowed)), -1, -1):
        yield from combinations(allowed, count)


def _arrange(
    fixed: Template,
    run_days: tuple[int, ...],
    gym_days: tuple[int, ...],
    split: tuple[GymRoutine, GymRoutine],
    quality_days: tuple[int, ...],
) -> Template:
    template = dict(fixed)
    template.update(
        {
            day: (DayKind.QUALITY_RUN if day in quality_days else DayKind.EASY_RUN, None)
            for day in run_days
        }
    )
    template.update(
        {day: (DayKind.STRENGTH, split[order % 2]) for order, day in enumerate(gym_days)}
    )
    return template


def _is_hard(slot: Slot | None) -> bool:
    if slot is None:
        return False
    kind, routine = slot
    return kind in HARD_RUNS or routine in HEAVY_ROUTINES


def _neighbours(day: int) -> tuple[int, int]:
    return (day - 1) % WEEK_DAYS, (day + 1) % WEEK_DAYS


def _score(template: Template, heavy: int, quality: int) -> tuple[int, int, int, int, int, int]:
    """Lower is better, in order: hard days in a row (the week wraps: Sunday-Monday), the
    first quality run missing, heavy gym days made light, light days away from a quality or
    long run (the plan tells them by that neighbour: `light_gym_days`), further quality runs
    missing, sessions in a row."""
    hard = sum(
        _is_hard(template.get(day)) and _is_hard(template.get((day + 1) % WEEK_DAYS))
        for day in range(WEEK_DAYS)
    )
    placed = sum(kind is DayKind.QUALITY_RUN for kind, _ in template.values())
    lightened = heavy - sum(routine in HEAVY_ROUTINES for _, routine in template.values())
    stray = sum(
        routine is LIGHT_ROUTINE
        and not any(
            template.get(near, (DayKind.REST, None))[0] in HARD_RUNS for near in _neighbours(day)
        )
        for day, (_, routine) in template.items()
    )
    first_missing = int(quality > 0 and placed == 0)
    crowded = sum(day in template and (day + 1) % WEEK_DAYS in template for day in range(WEEK_DAYS))
    return hard, first_missing, lightened, stray, quality - placed - first_missing, crowded


def _lighten_crowded_gym(template: Template) -> Template:
    """A heavy gym day that still sits next to a hard day becomes the light session; the heavy
    full-body days left keep the A-B order."""
    for day in sorted(template):
        slot = template[day]
        crowded = any(_is_hard(template.get(near)) for near in _neighbours(day))
        if slot[0] is DayKind.STRENGTH and _is_hard(slot) and crowded:
            template[day] = (DayKind.STRENGTH, LIGHT_ROUTINE)
    full_body = [day for day in sorted(template) if template[day][1] in FULL_BODY_SPLIT]
    for order, day in enumerate(full_body):
        template[day] = (DayKind.STRENGTH, FULL_BODY_SPLIT[order % 2])
    return template


def _quality_days(answers: ColdStartAnswers) -> int:
    if answers.focus not in RACE_FOCUSES:
        return 0
    rules = LEVEL_RULES[answers.level]
    wanted = COLD_START_MAX_QUALITY if rules.quality_days is None else rules.quality_days[0]
    return min(wanted, COLD_START_MAX_QUALITY, rules.max_intensity_days[0])


def _detail_day(
    answers: ColdStartAnswers,
    template: Template,
    day: date,
    week: OutlineWeek,
    blocked: frozenset[str],
    offset: int,
) -> PlanDay:
    kind, routine = template.get(day.weekday(), (DayKind.REST, None))
    adjusted = False
    if offset == 0:
        if kind in HARD_RUNS:
            kind = DayKind.EASY_RUN
        if kind in blocked:
            kind = DayKind(next(swap for swap in SAFE_SWAPS if swap not in blocked))
            routine, adjusted = None, True
    if answers.race_date is not None:
        kind, routine = _around_race(kind, routine, (day - answers.race_date).days)
    minutes = (
        planned_run_minutes(RUN_MIN[answers.level][kind], week.volume_factor)
        if kind in RUN_KINDS
        else 0.0
    )
    return PlanDay(
        day,
        Weekday(WEEKDAYS[day.weekday()]),
        kind,
        _zone(kind, answers.level),
        minutes,
        routine,
        adjusted,
    )


def _around_race(
    kind: DayKind, routine: GymRoutine | None, days_after_race: int
) -> tuple[DayKind, GymRoutine | None]:
    """No hard day from race day on (`race_day_kind`); a heavy gym day in the easy days after
    the race becomes the light upper-body session."""
    kind = DayKind(race_day_kind(kind, days_after_race))
    if kind is not DayKind.STRENGTH:
        return kind, None
    if 0 <= days_after_race <= RACE_EASY_DAYS_AFTER and routine in HEAVY_ROUTINES:
        return kind, LIGHT_ROUTINE
    return kind, routine


def _zone(kind: DayKind, level: AthleteLevel) -> Zone | None:
    if kind is DayKind.QUALITY_RUN:
        return QUALITY_ZONE[level]
    return EASY_ZONE if kind in RUN_KINDS else None


def _notices(
    answers: ColdStartAnswers, skeleton: Periodization, days: tuple[PlanDay, ...]
) -> tuple[PlanNotice, ...]:
    notices: list[PlanNotice] = []
    if len(answers.available_days) < FEW_DAYS_BELOW:
        notices.append(PlanNotice.FEW_DAYS)
    if skeleton.short_lead:
        notices.append(PlanNotice.SHORT_LEAD)
    if days[0].safety_adjusted:
        notices.append(PlanNotice.SAFETY_ADJUSTED_TODAY)
    return tuple(notices)
