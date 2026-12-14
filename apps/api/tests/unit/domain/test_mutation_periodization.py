"""Mutation-testing additions for periodization: lead-time table, block boundary, messages."""

from dataclasses import FrozenInstanceError
from datetime import date, timedelta

import pytest

from app.domain.periodization import (
    MIN_LEAD_WEEKS,
    SHORT_LEAD_MAX_FACTOR,
    TAPER_WEEKS,
    PeriodizedWeek,
    periodize,
)

START = date(2026, 12, 14)


def race_after(weeks: int) -> date:
    """Race date in the last week of a plan with `weeks` weeks."""
    return START + timedelta(weeks=weeks - 1, days=5)


def test_goal_tables_match_the_spec() -> None:
    assert TAPER_WEEKS == {"5k": 1, "10k": 1, "half": 2, "marathon": 2, "hyrox": 2}
    assert MIN_LEAD_WEEKS == {"5k": 6, "10k": 8, "half": 10, "hyrox": 10, "marathon": 16}
    assert SHORT_LEAD_MAX_FACTOR == 1.1


@pytest.mark.parametrize("goal", list(TAPER_WEEKS))
def test_each_goal_ends_in_its_own_number_of_taper_weeks(goal: str) -> None:
    plan = periodize(goal, START, race_after(20))  # type: ignore[arg-type]
    kinds = [week.kind for week in plan.weeks]
    assert kinds.count("taper") == TAPER_WEEKS[goal]
    assert kinds[-TAPER_WEEKS[goal] :] == ["taper"] * TAPER_WEEKS[goal]


@pytest.mark.parametrize("goal", list(MIN_LEAD_WEEKS))
def test_short_lead_starts_exactly_below_the_minimum_lead(goal: str) -> None:
    minimum = MIN_LEAD_WEEKS[goal]
    assert not periodize(goal, START, race_after(minimum)).short_lead  # type: ignore[arg-type]
    assert periodize(goal, START, race_after(minimum - 1)).short_lead  # type: ignore[arg-type]


def test_race_before_the_start_is_rejected_with_a_specific_message() -> None:
    with pytest.raises(ValueError, match=r"^race date is before the plan start$"):
        periodize("10k", START, START - timedelta(days=1))


def test_race_on_the_start_day_is_a_one_week_taper() -> None:
    plan = periodize("10k", START, START)
    assert [(w.kind, w.volume_factor) for w in plan.weeks] == [("taper", 0.5)]


def test_weeks_are_immutable() -> None:
    plan = periodize("10k", START, race_after(12))
    for value, attribute in ((plan, "goal"), (plan.weeks[0], "kind")):
        with pytest.raises(FrozenInstanceError):
            setattr(value, attribute, None)
    assert isinstance(plan.weeks[0], PeriodizedWeek)
