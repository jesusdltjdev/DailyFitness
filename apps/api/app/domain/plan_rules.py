"""Deterministic rules of the 4-week plan (RF-14): spacing, weekly progression and fuel.

Spacing follows the polarized distribution (knowledge/intensidad-polarizada-ensayo.md: about
one session in five is hard and each hard day is surrounded by easy ones). Load changes stay
gradual (knowledge/gestion-carga-coi.md) and the deload week cuts volume first while keeping
intensity (knowledge/puesta-a-punto-tapering.md). The exact counts and percentages below are
DailyFitness conventions, not literature figures.
"""

from typing import Literal

from app.domain.numeric import round_half_up

PLAN_WEEKS = 4
WEEK_DAYS = 7
PLAN_DAYS = PLAN_WEEKS * WEEK_DAYS
DELOAD_WEEK_INDEX = PLAN_WEEKS - 1

INTENSITY_KINDS = frozenset({"quality_run", "interval_run"})
HARD_KINDS = INTENSITY_KINDS | {"long_run"}
RUN_KINDS = frozenset({"easy_run", "quality_run", "interval_run", "long_run"})
WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
# What a free hard day becomes when the plan has to drop it.
EASY_REPLACEMENT = "easy_run"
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


def week_volume_factors(acwr_status: str) -> tuple[float, float, float, float]:
    """A recent spike or caution ACWR starts the block lower and climbs more slowly."""
    return WEEK_VOLUME_FACTORS.get(acwr_status, DEFAULT_WEEK_VOLUME_FACTORS)


def _named(kinds: list[str], wanted: frozenset[str]) -> str:
    return ", ".join(f"{WEEKDAYS[i]} {kind}" for i, kind in enumerate(kinds) if kind in wanted)


def _week_violations(week: int, kinds: list[str]) -> list[str]:
    """Each message names the offending days, so the model can fix them in its repair."""
    cap = MAX_INTENSITY_DAYS_DELOAD if week == DELOAD_WEEK_INDEX else MAX_INTENSITY_DAYS
    label = f"week {week + 1}"
    violations = []
    if sum(kind in INTENSITY_KINDS for kind in kinds) > cap:
        found = _named(kinds, INTENSITY_KINDS)
        violations.append(
            f"INTENSITY_DAYS: {label} allows at most {cap} quality_run or interval_run "
            f"(it has {found})"
        )
    if kinds.count("long_run") > MAX_LONG_RUNS:
        found = _named(kinds, frozenset({"long_run"}))
        violations.append(f"LONG_RUNS: {label} allows at most {MAX_LONG_RUNS} (it has {found})")
    if kinds.count("rest") < MIN_REST_DAYS:
        violations.append(f"REST_DAYS: {label} needs at least {MIN_REST_DAYS} rest day")
    return violations


def day_label(day: int) -> str:
    """`week 2 friday`: the names the model plans with, so it can act on a violation."""
    return f"week {day // WEEK_DAYS + 1} {WEEKDAYS[day % WEEK_DAYS]}"


def spacing_violations(
    kinds: list[str], fixed: list[bool], *, hard_before_start: bool = False
) -> list[str]:
    """Spacing rules the plan breaks. Days fixed by history only count next to a free day.

    `hard_before_start` is the history day before the plan (the Sunday before a plan that
    starts today): a hard day there rules out a hard first plan day too.
    """
    if len(kinds) != PLAN_DAYS or len(fixed) != PLAN_DAYS:
        raise ValueError(f"a plan has {PLAN_DAYS} days")
    violations = []
    if hard_before_start and kinds[0] in HARD_KINDS and not fixed[0]:
        violations.append(f"HARD_DAYS_IN_A_ROW: the day before {day_label(0)} and {day_label(0)}")
    violations += [
        f"HARD_DAYS_IN_A_ROW: {day_label(day)} and {day_label(day + 1)}"
        for day in range(PLAN_DAYS - 1)
        if kinds[day] in HARD_KINDS
        and kinds[day + 1] in HARD_KINDS
        and not (fixed[day] and fixed[day + 1])
    ]
    for week in range(PLAN_WEEKS):
        days = range(week * WEEK_DAYS, (week + 1) * WEEK_DAYS)
        if not all(fixed[day] for day in days):
            violations += _week_violations(week, [kinds[day] for day in days])
    return violations


def keeps_logged_today(logged_kind: str, yesterday_kind: str) -> bool:
    """A plan logged for today stays fixed unless it is a hard day right after a hard day;
    then the planner decides today under the spacing rules."""
    return not (logged_kind in HARD_KINDS and yesterday_kind in HARD_KINDS)


def drop_hard_days(
    kinds: list[str], fixed: list[bool], *, hard_before_start: bool = False
) -> list[str]:
    """Turns free hard days into easy runs, in date order, only where that removes a broken
    spacing rule. Days fixed by history never change."""
    repaired = list(kinds)
    count = len(spacing_violations(repaired, fixed, hard_before_start=hard_before_start))
    for day in range(PLAN_DAYS):
        if count == 0:
            break
        if fixed[day] or repaired[day] not in HARD_KINDS:
            continue
        candidate = [*repaired[:day], EASY_REPLACEMENT, *repaired[day + 1 :]]
        candidate_count = len(
            spacing_violations(candidate, fixed, hard_before_start=hard_before_start)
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
