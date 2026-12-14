"""Mutation-testing additions for cold_start_plan: wire values, tables, guards, session counts."""

from dataclasses import FrozenInstanceError, replace
from datetime import date

import pytest

from app.domain.cold_start_plan import (
    QUALITY_ZONE,
    RUN_DAYS_BY_VOLUME,
    ColdStartAnswers,
    DayKind,
    Focus,
    GymRoutine,
    OutlineWeek,
    PlanDay,
    PlanNotice,
    Weekday,
    WeekFocus,
    WeeklyVolume,
    _keeps_light_gym,
    _natural_gym,
    _score,
    _session_counts,
    build_cold_start_plan,
)

MONDAY = date(2026, 12, 14)
W = Weekday
ALL_DAYS = frozenset(Weekday)


# Python 3.14.4 (CI) raises TypeError here, 3.14.6 FrozenInstanceError (slotted frozen dataclass).
FROZEN_ERRORS = (FrozenInstanceError, TypeError)


def answers(**overrides) -> ColdStartAnswers:
    base = ColdStartAnswers(
        focus=Focus.RUN,
        goal="10k",
        race_date=None,
        available_days=ALL_DAYS,
        long_run_day=W.SUNDAY,
        gym=False,
        level="experienced",
        weekly_volume=WeeklyVolume.OVER_40,
    )
    return replace(base, **overrides)


def test_closed_options_keep_their_wire_values() -> None:
    """Kills cold_start_plan #0-#7 #20-#24 #27-#30 (string suffixes on enum values)."""
    assert [m.value for m in Focus] == ["health", "muscle", "run", "hybrid"]
    assert [m.value for m in WeeklyVolume] == ["0_10", "10_25", "25_40", "40_plus"]
    assert [m.value for m in GymRoutine] == ["full_body_a", "full_body_b", "upper", "lower"]
    assert [m.value for m in WeekFocus] == ["calibration", "build", "deload", "taper"]
    assert [m.value for m in PlanNotice] == ["few_days", "short_lead", "safety_adjusted_today"]


def test_run_days_and_quality_zones_tables() -> None:
    """Kills #32 #35 (run days per volume band) and #42-#47 (quality zone per level)."""
    assert RUN_DAYS_BY_VOLUME == {
        WeeklyVolume.UP_TO_10: 3,
        WeeklyVolume.FROM_10_TO_25: 4,
        WeeklyVolume.FROM_25_TO_40: 5,
        WeeklyVolume.OVER_40: 6,
    }
    assert QUALITY_ZONE == {"beginner": "Z3", "intermediate": "Z4", "experienced": "Z4"}


@pytest.mark.parametrize(
    ("overrides", "message"),
    [
        ({"available_days": frozenset()}, "at least one available day is required"),
        ({"long_run_day": None}, "run and hybrid focuses need a long run day"),
        (
            {"available_days": frozenset({W.MONDAY}), "long_run_day": W.SUNDAY},
            "the long run day must be one of the available days",
        ),
        (
            {"focus": Focus.HEALTH, "goal": "10k", "long_run_day": None},
            "health and muscle focuses use the general_fitness goal",
        ),
    ],
)
def test_invalid_answers_have_exact_messages(overrides: dict, message: str) -> None:
    """Kills #50 #55 #60 #66."""
    with pytest.raises(ValueError, match=f"^{message}$"):
        answers(**overrides)


def test_answer_and_plan_records_are_frozen_and_slotted() -> None:
    """Kills #68-#75."""
    plan = build_cold_start_plan(answers(), MONDAY)
    records = (answers(), plan.weeks[0], plan.days[0], plan)
    assert isinstance(plan.weeks[0], OutlineWeek) and isinstance(plan.days[0], PlanDay)
    for record in records:
        with pytest.raises(FROZEN_ERRORS):
            record.__setattr__("extra", 1)
        assert not hasattr(record, "__dict__")


def test_muscle_focus_caps_run_days_at_two_and_gym_at_four() -> None:
    """Kills #37 #38 #103 #104: more than 2 run days are never planned for muscle."""
    assert _session_counts(answers(focus=Focus.MUSCLE, goal="general_fitness")) == (2, 0)
    gym = answers(focus=Focus.MUSCLE, goal="general_fitness", gym=True)
    assert _session_counts(gym) == (2, 4)


def test_without_gym_there_are_no_gym_days() -> None:
    """Kills #111 (gym default 0 -> 1)."""
    health = answers(focus=Focus.HEALTH, goal="general_fitness", long_run_day=None)
    assert _session_counts(health)[1] == 0


def test_light_gym_needs_a_second_available_day() -> None:
    """Kills #107 and #108: one day available never keeps a light gym day, two do."""
    one = answers(gym=True, available_days=frozenset({W.SUNDAY}))
    two = answers(gym=True, available_days=frozenset({W.SATURDAY, W.SUNDAY}))
    assert _keeps_light_gym(one, 0) is False
    assert _keeps_light_gym(two, 0) is True
    assert _keeps_light_gym(two, 1) is False


def test_a_beginner_cold_start_has_no_quality_run() -> None:
    """Kills #205 (first week of the level table): beginners start with 0 quality days."""
    plan = build_cold_start_plan(answers(level="beginner"), MONDAY)
    assert DayKind.QUALITY_RUN not in {day.kind for day in plan.days}


def test_the_detailed_days_use_the_volume_factor_of_the_first_week() -> None:
    """Kills #79 (weeks[0] -> weeks[1]): week 1 is 1.0, week 2 is 1.05."""
    plan = build_cold_start_plan(answers(), MONDAY)
    assert plan.weeks[0].volume_factor == 1.0 != plan.weeks[1].volume_factor
    easy = next(day for day in plan.days[1:] if day.kind is DayKind.EASY_RUN)
    assert easy.run_minutes == 40.0


def test_the_long_run_scales_with_the_first_week_factor() -> None:
    """Kills #79 properly: the long run is 75 min at factor 1.0 (80 min at 1.05)."""
    plan = build_cold_start_plan(answers(), MONDAY)
    long_run = next(day for day in plan.days[1:] if day.kind is DayKind.LONG_RUN)
    assert long_run.run_minutes == 75.0


def test_five_available_days_leave_no_room_for_phantom_gym() -> None:
    """Kills #111: without gym a health plan runs on every available day it can (5)."""
    five = frozenset({W.MONDAY, W.TUESDAY, W.THURSDAY, W.FRIDAY, W.SUNDAY})
    health = answers(focus=Focus.HEALTH, goal="general_fitness", long_run_day=None)
    assert _session_counts(replace(health, available_days=five)) == (5, 0)


def test_arrangement_score_terms() -> None:
    """Kills #180 (quality > 0), #185 #188 #189 #190 (crowded days) and #191 #192 (missing)."""
    easy = (DayKind.EASY_RUN, None)
    quality = (DayKind.QUALITY_RUN, None)
    spread = {0: easy, 1: quality, 6: easy}
    assert _score(spread, 0, 2) == (0, 0, 0, 0, 1, 2)
    assert _score({0: easy, 3: easy}, 0, 1) == (0, 1, 0, 0, 0, 0)
    assert _score({0: easy, 3: easy}, 0, 0) == (0, 0, 0, 0, 0, 0)


def test_natural_gym_days_are_zero_without_gym() -> None:
    """Kills #111 in `_natural_gym` (the 0 default): free days alone do not make gym days."""
    low_volume = answers(weekly_volume=WeeklyVolume.UP_TO_10)
    assert _natural_gym(low_volume) == 0
    assert _natural_gym(replace(low_volume, gym=True)) == 2
