"""Mutation-testing additions for plan_skeleton: quality-day arithmetic, bands, messages."""

from dataclasses import FrozenInstanceError, replace
from datetime import date, timedelta

import pytest

from app.domain.cold_start_plan import ColdStartAnswers, Focus, Weekday, WeeklyVolume
from app.domain.plan_skeleton import (
    PlanSkeleton,
    SkeletonWeek,
    build_plan_skeleton,
    weekly_volume_band,
)

MONDAY = date(2026, 11, 30)
SATURDAY = MONDAY + timedelta(days=5)
W = Weekday
RUNNER = ColdStartAnswers(
    focus=Focus.RUN,
    goal="10k",
    race_date=MONDAY + timedelta(weeks=5),
    available_days=frozenset({W.MONDAY, W.TUESDAY, W.WEDNESDAY, W.THURSDAY, W.FRIDAY, W.SUNDAY}),
    long_run_day=W.SUNDAY,
    gym=False,
    level="experienced",
    weekly_volume=WeeklyVolume.FROM_25_TO_40,
)


# Python 3.14.4 (CI) raises TypeError here, 3.14.6 FrozenInstanceError (slotted frozen dataclass).
FROZEN_ERRORS = (FrozenInstanceError, TypeError)


def quality_counts(answers: ColdStartAnswers) -> list[int]:
    skeleton = build_plan_skeleton(answers, MONDAY, SATURDAY, ceiling=1.1)
    return [week.kinds.count("quality_run") for week in skeleton.weeks]


def test_an_experienced_runner_with_five_run_days_gets_two_quality_days() -> None:
    """Kills plan_skeleton #2 (5 -> 6 run days) and #25 (>= -> >); a deload week keeps one
    (#3 recovery 1 -> 2, #29 negated test, #38 and #39 the week kind `build`)."""
    assert quality_counts(RUNNER) == [2, 2, 1, 1]  # 10k, race in 5 weeks: deload on week 3


def test_only_an_experienced_runner_gets_two_quality_days() -> None:
    """Kills #23 (level string) and #24 (== -> !=)."""
    assert quality_counts(replace(RUNNER, level="intermediate")) == [1, 1, 1, 1]


def test_volume_band_edge_is_inclusive_of_the_upper_band() -> None:
    """Kills #5 (25.0 -> 26.0)."""
    assert weekly_volume_band(25.0) is WeeklyVolume.FROM_25_TO_40
    assert weekly_volume_band(24.9) is WeeklyVolume.FROM_10_TO_25


def test_error_messages_are_exact() -> None:
    """Kills #32 and #36."""
    with pytest.raises(ValueError, match=r"^the plan starts on a Monday$"):
        build_plan_skeleton(RUNNER, MONDAY + timedelta(days=1), SATURDAY, ceiling=1.1)
    close = replace(RUNNER, race_date=MONDAY + timedelta(days=14))
    with pytest.raises(ValueError, match=r"^the race is less than 4 weeks after the plan start$"):
        build_plan_skeleton(close, MONDAY, SATURDAY, ceiling=1.1)


def test_skeleton_records_are_frozen_and_slotted() -> None:
    """Kills #9-#12."""
    week = SkeletonWeek(0, "build", 1.0, ("rest",) * 7)
    for record in (week, PlanSkeleton(MONDAY, (week,))):
        with pytest.raises(FROZEN_ERRORS):
            record.__setattr__("extra", 1)
        assert not hasattr(record, "__dict__")
