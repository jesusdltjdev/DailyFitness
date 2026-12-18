"""Deterministic rules of the 4-week plan (RF-14): spacing, weekly progression and fuel.

Spacing follows the polarized distribution (knowledge/intensidad-polarizada-ensayo.md: about
one session in five is hard and each hard day is surrounded by easy ones). Load changes stay
gradual (knowledge/gestion-carga-coi.md) and the deload week cuts volume first while keeping
intensity (knowledge/puesta-a-punto-tapering.md). The exact counts and percentages below are
DailyFitness conventions, not literature figures.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal

from app.domain.models import AthleteLevel, SafetyDecision
from app.domain.numeric import round_half_up
from app.domain.safety_guardrails import P0_FLAGS

PLAN_WEEKS = 4
WEEK_DAYS = 7
PLAN_DAYS = PLAN_WEEKS * WEEK_DAYS
DELOAD_WEEK_INDEX = PLAN_WEEKS - 1

INTENSITY_KINDS = frozenset({"quality_run", "interval_run"})
INTERVAL_KINDS = frozenset({"interval_run"})
LONG_KINDS = frozenset({"long_run"})
HARD_KINDS = INTENSITY_KINDS | LONG_KINDS
RUN_KINDS = frozenset({"easy_run", "quality_run", "interval_run", "long_run"})
# Days with running in them, for the weekly run-day cap of each level.
RUN_DAY_KINDS = RUN_KINDS | {"double_run_strength"}
WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
PLAN_KINDS = RUN_DAY_KINDS | {"rest", "strength"}
# What a free hard day becomes when the plan has to drop it.
EASY_REPLACEMENT = "easy_run"
# What a day blocked by the safety decision becomes: the mildest kind that is still allowed.
SAFE_SWAPS = (EASY_REPLACEMENT, "rest")
MAX_INTENSITY_DAYS = 2
MAX_INTENSITY_DAYS_DELOAD = 1
MAX_LONG_RUNS = 1
MIN_REST_DAYS = 1

# Run volume of each week against the base session (the 4th week is the deload).
WEEK_VOLUME_FACTORS: dict[str, tuple[float, float, float, float]] = {
    "spike": (0.8, 0.9, 1.0, 0.7),
    "caution": (0.9, 1.0, 1.05, 0.7),
}
DEFAULT_WEEK_VOLUME_FACTORS = (1.0, 1.05, 1.1, 0.7)

# Run minutes of each session kind without a duration from the plan, by running level
# (docs/core/11-ATHLETE_LEVELS_RESEARCH.md: experienced keeps the earlier values; the others
# are DailyFitness proposals [P]).
RUN_MIN: dict[AthleteLevel, dict[str, float]] = {
    "beginner": {
        "easy_run": 30.0,
        "long_run": 45.0,
        "quality_run": 30.0,
        "interval_run": 30.0,
        "double_run_strength": 20.0,
    },
    "intermediate": {
        "easy_run": 35.0,
        "long_run": 60.0,
        "quality_run": 45.0,
        "interval_run": 40.0,
        "double_run_strength": 25.0,
    },
    "experienced": {
        "easy_run": 40.0,
        "long_run": 75.0,
        "quality_run": 50.0,
        "interval_run": 45.0,
        "double_run_strength": 30.0,
    },
}


@dataclass(frozen=True, slots=True)
class LevelRules:
    """Weekly limits of the plan for one running level (index = plan week)."""

    max_intensity_days: tuple[int, int, int, int]
    # Exactly this many quality_run days (beginners: one light quality day from week 2).
    quality_days: tuple[int, int, int, int] | None
    interval_run: bool
    max_run_days: int
    week_factors: tuple[float, float, float, float]


LEVEL_RULES: dict[AthleteLevel, LevelRules] = {
    "beginner": LevelRules((0, 1, 1, 1), (0, 1, 1, 1), False, 3, (1.0, 1.0, 1.05, 0.7)),
    "intermediate": LevelRules((2, 2, 2, 1), None, True, 5, DEFAULT_WEEK_VOLUME_FACTORS),
    "experienced": LevelRules(
        (MAX_INTENSITY_DAYS,) * 3 + (MAX_INTENSITY_DAYS_DELOAD,),
        None,
        True,
        WEEK_DAYS - MIN_REST_DAYS,
        DEFAULT_WEEK_VOLUME_FACTORS,
    ),
}


@dataclass(frozen=True, slots=True)
class PlanLimits:
    """What the level and a return after a break allow in one plan."""

    level: AthleteLevel = "experienced"
    # Return mode: no hard run day up to this plan day index (inclusive); -1 means none.
    easy_until: int = -1
    # Plan day indexes of recorded days with intervals and gym: their kind is
    # double_run_strength, but the rules count them as an interval day.
    interval_gym_days: frozenset[int] = frozenset()
    # Plan day index of today and the kinds today's safety decision rules out for it; a free
    # today cannot be one of them (`blocked_kinds_today`). -1 means no limit.
    today: int = -1
    today_blocked: frozenset[str] = frozenset()
    # Plan day indexes on weekdays the athlete cannot train (ADR-012): a free day there is
    # rest, a day fixed by history stays as it happened.
    unavailable: frozenset[int] = frozenset()

    @property
    def rules(self) -> LevelRules:
        return LEVEL_RULES[self.level]


# Energy cost used when the athlete has no recorded session with calories.
DEFAULT_RUN_KCAL_PER_MIN = 10.0
DEFAULT_STRENGTH_KCAL_PER_MIN = 6.0
LONG_RUN_OVER_MIN = 150.0

type FuelingProfile = Literal[
    "rest",
    "strength_or_easy_run",
    "moderate_endurance",
    "high_intensity_or_double",
    "long_run_over_150m",
]


def blocked_kinds_today(safety: SafetyDecision) -> frozenset[str]:
    """Session kinds that today's safety decision rules out. A P0 flag (severe anomaly, veto,
    overload) leaves only rest; any other zone ceiling below Z5 rules out the intensity days.
    The Coach already cuts today's session to this at read time; the plan must not promise
    what the decision will take away."""
    if P0_FLAGS & set(safety.flags):
        return PLAN_KINDS - {"rest"}
    return INTENSITY_KINDS if safety.max_allowed_zone != "Z5" else frozenset()


# After a race (audit O-1, lead decision 2026-12-18; DailyFitness convention [P]): race day and
# the next 2 days are rest, then easy at most until the 7th day after it.
RACE_REST_DAYS_AFTER = 2
RACE_EASY_DAYS_AFTER = 7


def race_day_kind(kind: str, days_after_race: int) -> str:
    """The kind a day keeps around a race date: `days_after_race` is 0 on race day and
    negative before it. The race itself is not a plan kind, so race day is rest."""
    if not 0 <= days_after_race <= RACE_EASY_DAYS_AFTER:
        return kind
    if days_after_race <= RACE_REST_DAYS_AFTER:
        return "rest"
    return EASY_REPLACEMENT if kind in HARD_KINDS else kind


def level_build_factors(level: AthleteLevel) -> tuple[float, float, float]:
    """Volume factors of the 3 build weeks of a block for this level (the deload is fixed)."""
    first, second, third, _ = LEVEL_RULES[level].week_factors
    return first, second, third


def week_volume_factors(
    acwr_status: str, level: AthleteLevel = "experienced"
) -> tuple[float, float, float, float]:
    """A recent spike or caution ACWR starts the block lower and climbs more slowly; the
    level never raises a week above that."""
    load = WEEK_VOLUME_FACTORS.get(acwr_status, DEFAULT_WEEK_VOLUME_FACTORS)
    by_level = LEVEL_RULES[level].week_factors
    return (
        min(load[0], by_level[0]),
        min(load[1], by_level[1]),
        min(load[2], by_level[2]),
        min(load[3], by_level[3]),
    )


def _named(kinds: list[str], wanted: frozenset[str]) -> str:
    return ", ".join(f"{WEEKDAYS[i]} {kind}" for i, kind in enumerate(kinds) if kind in wanted)


def _excess(kinds: list[str], fixed: list[bool], wanted: frozenset[str], cap: int) -> int:
    """Free days over the cap: history alone never breaks it, a free day on top of it does."""
    total = sum(kind in wanted for kind in kinds)
    free = sum(kind in wanted and not was for kind, was in zip(kinds, fixed, strict=True))
    return min(free, max(0, total - cap))


def _level_problems(
    week: int, kinds: list[str], fixed: list[bool], limits: PlanLimits, returning: bool
) -> list[tuple[str, int]]:
    rules, label = limits.rules, f"week {week + 1}"
    problems = []
    if not rules.interval_run and (excess := _excess(kinds, fixed, INTERVAL_KINDS, 0)) > 0:
        found = _named(kinds, INTERVAL_KINDS)
        problems.append((f"INTERVAL_RUN: {label} allows no interval_run ({found})", excess))
    if (excess := _excess(kinds, fixed, RUN_DAY_KINDS, rules.max_run_days)) > 0:
        found = _named(kinds, RUN_DAY_KINDS)
        message = f"RUN_DAYS: {label} allows at most {rules.max_run_days} days with running"
        problems.append((f"{message} (it has {found})", excess))
    wanted = 0 if rules.quality_days is None or returning else rules.quality_days[week]
    if (missing := wanted - kinds.count("quality_run")) > 0:
        message = f"QUALITY_DAYS: {label} needs exactly {wanted} light quality_run"
        problems.append((message, missing))
    return problems


def _week_problems(
    week: int, kinds: list[str], fixed: list[bool], limits: PlanLimits, returning: bool
) -> list[tuple[str, int]]:
    """Each message names the offending days, so the model can fix them in its repair; the
    number counts the free days that break the rule, so a partial repair shows as progress."""
    cap = limits.rules.max_intensity_days[week]
    label = f"week {week + 1}"
    problems = []
    if (excess := _excess(kinds, fixed, INTENSITY_KINDS, cap)) > 0:
        found = _named(kinds, INTENSITY_KINDS) or "none allowed"
        message = (
            f"INTENSITY_DAYS: {label} allows at most {cap} quality_run or interval_run "
            f"(it has {found})"
        )
        problems.append((message, excess))
    if (excess := _excess(kinds, fixed, LONG_KINDS, MAX_LONG_RUNS)) > 0:
        found = _named(kinds, LONG_KINDS)
        problems.append(
            (f"LONG_RUNS: {label} allows at most {MAX_LONG_RUNS} (it has {found})", excess)
        )
    if kinds.count("rest") < MIN_REST_DAYS:
        problems.append((f"REST_DAYS: {label} needs at least {MIN_REST_DAYS} rest day", 1))
    return problems + _level_problems(week, kinds, fixed, limits, returning)


def day_label(day: int) -> str:
    """`week 2 friday`: the names the model plans with, so it can act on a violation."""
    return f"week {day // WEEK_DAYS + 1} {WEEKDAYS[day % WEEK_DAYS]}"


def _spacing_problems(
    kinds: list[str], fixed: list[bool], *, hard_before_start: bool, limits: PlanLimits
) -> list[tuple[str, int]]:
    if len(kinds) != PLAN_DAYS or len(fixed) != PLAN_DAYS:
        raise ValueError(f"a plan has {PLAN_DAYS} days")
    kinds = [
        "interval_run" if day in limits.interval_gym_days else kind
        for day, kind in enumerate(kinds)
    ]
    problems = []
    if hard_before_start and kinds[0] in HARD_KINDS and not fixed[0]:
        problems.append(
            (f"HARD_DAYS_IN_A_ROW: the day before {day_label(0)} and {day_label(0)}", 1)
        )
    problems += [
        (f"HARD_DAYS_IN_A_ROW: {day_label(day)} and {day_label(day + 1)}", 1)
        for day in range(PLAN_DAYS - 1)
        if kinds[day] in HARD_KINDS
        and kinds[day + 1] in HARD_KINDS
        and not (fixed[day] and fixed[day + 1])
    ]
    problems += [
        (f"UNAVAILABLE_DAY: {day_label(day)} must be rest (not a training day)", 1)
        for day in sorted(limits.unavailable)
        if 0 <= day < PLAN_DAYS and kinds[day] != "rest" and not fixed[day]
    ]
    today = limits.today
    if 0 <= today < PLAN_DAYS and not fixed[today] and kinds[today] in limits.today_blocked:
        message = f"SAFETY_LIMIT: {day_label(today)} cannot be {kinds[today]} under today's safety"
        problems.append((message, 1))
    problems += [
        (f"RETURN_MODE: {day_label(day)} must be an easy run day (return after a break)", 1)
        for day in range(min(limits.easy_until + 1, PLAN_DAYS))
        if kinds[day] in HARD_KINDS and not fixed[day]
    ]
    for week in range(PLAN_WEEKS):
        days = range(week * WEEK_DAYS, (week + 1) * WEEK_DAYS)
        if not all(fixed[day] for day in days):
            returning = days.start <= limits.easy_until
            week_kinds, week_fixed = [kinds[d] for d in days], [fixed[d] for d in days]
            problems += _week_problems(week, week_kinds, week_fixed, limits, returning)
    return problems


def spacing_violations(
    kinds: list[str],
    fixed: list[bool],
    *,
    hard_before_start: bool = False,
    limits: PlanLimits = PlanLimits(),
) -> list[str]:
    """Spacing and level rules the plan breaks. Days fixed by history only count next to a
    free day, and a weekly cap only fails on free days over it.

    `hard_before_start` is the history day before the plan (the Sunday before a plan that
    starts today): a hard day there rules out a hard first plan day too.
    """
    problems = _spacing_problems(kinds, fixed, hard_before_start=hard_before_start, limits=limits)
    return [message for message, _ in problems]


def _spacing_size(
    kinds: list[str], fixed: list[bool], *, hard_before_start: bool, limits: PlanLimits
) -> int:
    """How many free days break a rule: dropping one hard day of several shows as progress."""
    problems = _spacing_problems(kinds, fixed, hard_before_start=hard_before_start, limits=limits)
    return sum(size for _, size in problems)


def light_gym_days(kinds: Sequence[str], hard: Sequence[bool] | None = None) -> frozenset[int]:
    """Gym days next to a hard day, or right after a heavy gym day: the light upper-body
    session (never legs, never a hard day), so the day before a quality or long run is never a
    heavy leg day and two heavy gym days never follow each other (ADR-012). `hard` replaces
    the kinds' own hardness, for recorded days."""
    hard_days = [kind in HARD_KINDS for kind in kinds] if hard is None else list(hard)
    if len(hard_days) != len(kinds):
        raise ValueError("one hardness flag per day")
    light: set[int] = set()
    for day, kind in enumerate(kinds):
        if kind != "strength":
            continue
        after_heavy = day > 0 and kinds[day - 1] == "strength" and day - 1 not in light
        near_hard = (day > 0 and hard_days[day - 1]) or (
            day + 1 < len(kinds) and hard_days[day + 1]
        )
        if after_heavy or near_hard:
            light.add(day)
    return frozenset(light)


def keeps_logged_today(logged_kind: str, *, yesterday_hard: bool) -> bool:
    """A plan logged for today stays fixed unless it is a hard day right after a hard day;
    then the planner decides today under the spacing rules."""
    return not (logged_kind in HARD_KINDS and yesterday_hard)


# Second repair pass: a run day the level cannot fit keeps its strength part or rests.
RUN_DAY_REPLACEMENT = {"double_run_strength": "strength"}


def _replacement(kind: str, run_days_pass: bool, blocked: frozenset[str]) -> str | None:
    if kind in blocked:
        return next(swap for swap in SAFE_SWAPS if swap not in blocked)
    if not run_days_pass:
        return EASY_REPLACEMENT if kind in HARD_KINDS else None
    return RUN_DAY_REPLACEMENT.get(kind, "rest") if kind in RUN_DAY_KINDS else None


def rest_unavailable_days(kinds: list[str], fixed: list[bool], limits: PlanLimits) -> list[str]:
    """Free days on a weekday the athlete cannot train become rest."""
    return [
        "rest" if day in limits.unavailable and not fixed[day] else kind
        for day, kind in enumerate(kinds)
    ]


# What a session moved off a day the athlete cannot train may replace on a training day, most
# needed first: it takes a rest day when no rule breaks, or a less needed session when that
# fixes a rule (a beginner's only quality day on the only training day).
MOVE_ORDER = (
    "quality_run",
    "interval_run",
    "long_run",
    "double_run_strength",
    "easy_run",
    "strength",
)


def _move_targets(day: int, fixed: list[bool], limits: PlanLimits) -> list[int]:
    """Free training days of the same week, nearest first."""
    week = range(day // WEEK_DAYS * WEEK_DAYS, (day // WEEK_DAYS + 1) * WEEK_DAYS)
    free = [t for t in week if not fixed[t] and t not in limits.unavailable]
    return sorted(free, key=lambda target: (abs(target - day), target))


def move_to_training_days(
    kinds: list[str],
    fixed: list[bool],
    *,
    hard_before_start: bool = False,
    limits: PlanLimits = PlanLimits(),
) -> list[str]:
    """Each free session on a day the athlete cannot train moves to a training day of the
    same week where it breaks no new rule (`MOVE_ORDER`); the ones that fit nowhere rest.
    For the deterministic template, so the week keeps its key sessions."""
    moved = rest_unavailable_days(kinds, fixed, limits)

    def size(candidate: list[str]) -> int:
        return _spacing_size(candidate, fixed, hard_before_start=hard_before_start, limits=limits)

    for day, kind in enumerate(kinds):
        if moved[day] == kind or kind not in MOVE_ORDER:
            continue
        count = size(moved)
        for target in _move_targets(day, fixed, limits):
            current = moved[target]
            on_rest = current == "rest"
            less_needed = current in MOVE_ORDER and MOVE_ORDER.index(current) > MOVE_ORDER.index(
                kind
            )
            if not (on_rest or less_needed):
                continue
            candidate = [*moved[:target], kind, *moved[target + 1 :]]
            new_count = size(candidate)
            if new_count < count or (on_rest and new_count == count):
                moved = candidate
                break
    return moved


def drop_hard_days(
    kinds: list[str],
    fixed: list[bool],
    *,
    hard_before_start: bool = False,
    limits: PlanLimits = PlanLimits(),
) -> list[str]:
    """Turns free hard days into easy runs, then free run days into rest (or strength),
    in date order, only where that shrinks a broken rule. Days fixed by history never
    change; free days the athlete cannot train always become rest first."""
    repaired = rest_unavailable_days(kinds, fixed, limits)
    count = _spacing_size(repaired, fixed, hard_before_start=hard_before_start, limits=limits)
    for run_days_pass in (False, True):
        for day in range(PLAN_DAYS):
            blocked = limits.today_blocked if day == limits.today else frozenset()
            replacement = _replacement(repaired[day], run_days_pass, blocked)
            if count == 0 or fixed[day] or replacement is None:
                continue
            candidate = [*repaired[:day], replacement, *repaired[day + 1 :]]
            candidate_count = _spacing_size(
                candidate, fixed, hard_before_start=hard_before_start, limits=limits
            )
            if candidate_count < count:
                repaired, count = candidate, candidate_count
    return repaired


def planned_run_minutes(base_minutes: float, factor: float) -> float:
    """Base minutes scaled by the week factor, to the nearest 5 minutes."""
    return max(5.0, round_half_up(base_minutes * factor / 5, 0) * 5)


def fueling_profile(kind: str, run_minutes: float) -> FuelingProfile:
    if kind == "rest":
        return "rest"
    if kind == "long_run":
        return "long_run_over_150m" if run_minutes > LONG_RUN_OVER_MIN else "moderate_endurance"
    if kind in INTENSITY_KINDS or kind == "double_run_strength":
        return "high_intensity_or_double"
    return "strength_or_easy_run"


def kcal_per_minute(kcals: tuple[float, ...], minutes: tuple[float, ...], default: float) -> float:
    """The athlete's own energy cost per minute, or the default without recorded sessions."""
    total = sum(minutes)
    if not kcals or total <= 0:
        return default
    return round_half_up(sum(kcals) / total, 2)


def session_kcal(
    run_minutes: float, strength_minutes: float, run_rate: float, strength_rate: float
) -> float:
    return round_half_up(run_minutes * run_rate + strength_minutes * strength_rate, 0)


# A recorded run of at least this length counts as the week's long run (DailyFitness convention).
LONG_RUN_FROM_MIN = 75.0


def recorded_session_kind(*, run_minutes: float, has_strength: bool, has_interval_run: bool) -> str:
    """The plan kind of a day that already happened, from its recorded sessions."""
    if run_minutes <= 0:
        return "strength" if has_strength else "rest"
    if has_strength:
        return "double_run_strength"
    if has_interval_run:
        return "interval_run"
    return "long_run" if run_minutes >= LONG_RUN_FROM_MIN else "easy_run"


def recorded_day_is_hard(*, run_minutes: float, has_strength: bool, has_interval_run: bool) -> bool:
    """A hard recorded day: the next one cannot be hard. Intervals count with gym too."""
    if run_minutes > 0 and has_interval_run:
        return True
    kind = recorded_session_kind(
        run_minutes=run_minutes, has_strength=has_strength, has_interval_run=has_interval_run
    )
    return kind in HARD_KINDS
