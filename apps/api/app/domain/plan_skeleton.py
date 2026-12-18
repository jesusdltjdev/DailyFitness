"""4-week skeleton of a profile with history (demo snapshots, ADR-012).

The weeks, their kind (build, deload, taper) and volume factor come from the periodization
counted back from the race date; the session kind of every weekday comes from the cold-start
weekly pattern (`week_pattern`), with as many quality days as the week kind and the running
level allow. From the race date on there is no hard day (`race_day_kind`). The load state only
lowers a factor, never raises it. The model that words the
plan cannot change any of this. Pure and deterministic.
"""

from dataclasses import dataclass
from datetime import date, timedelta

from app.domain.cold_start_plan import (
    ColdStartAnswers,
    DayKind,
    Focus,
    WeeklyVolume,
    run_days_per_week,
    week_pattern,
)
from app.domain.models import AthleteLevel
from app.domain.periodization import Goal, WeekKind, periodize
from app.domain.plan_rules import (
    LEVEL_RULES,
    PLAN_WEEKS,
    WEEK_DAYS,
    level_build_factors,
    race_day_kind,
    week_volume_factors,
)

# Quality days a build week aims for (2 only for an experienced runner with this many run days
# or more), and a deload or taper week (it keeps intensity and cuts volume). The level caps
# all of them. DailyFitness conventions [P].
BUILD_QUALITY_DAYS = 1
EXPERIENCED_BUILD_QUALITY_DAYS = 2
TWO_QUALITY_DAYS_FROM_RUN_DAYS = 5
RECOVERY_QUALITY_DAYS = 1
# Upper bounds of the weekly running km bands of the onboarding answer.
VOLUME_BANDS: tuple[tuple[float, WeeklyVolume], ...] = (
    (10.0, WeeklyVolume.UP_TO_10),
    (25.0, WeeklyVolume.FROM_10_TO_25),
    (40.0, WeeklyVolume.FROM_25_TO_40),
)


@dataclass(frozen=True, slots=True)
class SkeletonWeek:
    index: int
    kind: WeekKind
    volume_factor: float
    # Session kind of each day, Monday first.
    kinds: tuple[str, ...]

    @property
    def is_recovery(self) -> bool:
        return self.kind != "build"


@dataclass(frozen=True, slots=True)
class PlanSkeleton:
    start: date
    weeks: tuple[SkeletonWeek, ...]

    @property
    def day_kinds(self) -> list[str]:
        return [kind for week in self.weeks for kind in week.kinds]


def focus_for_goal(goal: Goal) -> Focus:
    if goal == "hyrox":
        return Focus.HYBRID
    return Focus.HEALTH if goal == "general_fitness" else Focus.RUN


def weekly_volume_band(km_per_week: float) -> WeeklyVolume:
    """The onboarding band of a weekly running distance."""
    return next((band for upper, band in VOLUME_BANDS if km_per_week < upper), WeeklyVolume.OVER_40)


def load_ceiling(acwr_status: str, level: AthleteLevel) -> float:
    """Highest week factor the load state and the level allow."""
    return max(week_volume_factors(acwr_status, level))


def _quality_days(answers: ColdStartAnswers, week: int, recovery: bool) -> int:
    rules = LEVEL_RULES[answers.level]
    if rules.quality_days is not None:
        return rules.quality_days[week]
    if recovery:
        wanted = RECOVERY_QUALITY_DAYS
    elif (
        answers.level == "experienced"
        and run_days_per_week(answers) >= TWO_QUALITY_DAYS_FROM_RUN_DAYS
    ):
        wanted = EXPERIENCED_BUILD_QUALITY_DAYS
    else:
        wanted = BUILD_QUALITY_DAYS
    return min(wanted, rules.max_intensity_days[week])


def _around_race(kind: str, week_start: date, weekday: int, answers: ColdStartAnswers) -> str:
    """No hard day from the race date on (`race_day_kind`)."""
    if answers.race_date is None:
        return kind
    return race_day_kind(kind, (week_start + timedelta(days=weekday) - answers.race_date).days)


def build_plan_skeleton(
    answers: ColdStartAnswers, start: date, today: date, ceiling: float
) -> PlanSkeleton:
    """The 4 weeks from `start` (a Monday). Today's weekday gets no quality run."""
    if start.weekday() != 0:
        raise ValueError("the plan starts on a Monday")
    build_factors = level_build_factors(answers.level)
    periods = periodize(answers.goal, start, answers.race_date, build_factors).weeks[:PLAN_WEEKS]
    if len(periods) < PLAN_WEEKS:
        raise ValueError("the race is less than 4 weeks after the plan start")
    weeks = []
    for period in periods:
        recovery = period.kind != "build"
        holds_today = (today - period.start).days in range(WEEK_DAYS)
        pattern = week_pattern(
            answers,
            _quality_days(answers, period.index, recovery),
            today.weekday() if holds_today else None,
        )
        kinds = tuple(
            _around_race(pattern.get(day, DayKind.REST).value, period.start, day, answers)
            for day in range(WEEK_DAYS)
        )
        factor = min(period.volume_factor, ceiling)
        weeks.append(SkeletonWeek(period.index, period.kind, factor, kinds))
    return PlanSkeleton(start, tuple(weeks))
