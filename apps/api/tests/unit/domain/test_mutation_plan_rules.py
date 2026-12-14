"""Mutation-testing additions for plan_rules: spec tables, problem sizes and boundaries."""

from dataclasses import FrozenInstanceError

import pytest

from app.domain.plan_rules import (
    DEFAULT_RUN_KCAL_PER_MIN,
    DEFAULT_STRENGTH_KCAL_PER_MIN,
    DEFAULT_WEEK_VOLUME_FACTORS,
    DELOAD_WEEK_INDEX,
    LEVEL_RULES,
    LONG_RUN_OVER_MIN,
    PLAN_DAYS,
    PLAN_KINDS,
    RUN_DAY_KINDS,
    RUN_KINDS,
    RUN_MIN,
    WEEK_VOLUME_FACTORS,
    LevelRules,
    PlanLimits,
    _excess,
    _spacing_size,
    drop_hard_days,
    fueling_profile,
    kcal_per_minute,
    light_gym_days,
    recorded_day_is_hard,
    recorded_session_kind,
    session_kcal,
    spacing_violations,
    week_volume_factors,
)

NOT_FIXED = [False] * PLAN_DAYS


def plan(**by_day: str) -> list[str]:
    """A 28-day plan of rest days with `d<day>=kind` overrides."""
    kinds = ["rest"] * PLAN_DAYS
    for key, kind in by_day.items():
        kinds[int(key[1:])] = kind
    return kinds


def size(kinds: list[str], **kwargs: object) -> int:
    kwargs.setdefault("hard_before_start", False)
    kwargs.setdefault("limits", PlanLimits())
    return _spacing_size(kinds, NOT_FIXED, **kwargs)  # type: ignore[arg-type]


def test_spec_constants() -> None:
    assert DELOAD_WEEK_INDEX == 3
    assert {"easy_run", "quality_run", "interval_run", "long_run"} == RUN_KINDS
    assert RUN_KINDS | {"double_run_strength"} == RUN_DAY_KINDS
    assert RUN_DAY_KINDS | {"rest", "strength"} == PLAN_KINDS
    assert WEEK_VOLUME_FACTORS == {
        "spike": (0.8, 0.9, 1.0, 0.7),
        "caution": (0.9, 1.0, 1.05, 0.7),
    }
    assert DEFAULT_WEEK_VOLUME_FACTORS == (1.0, 1.05, 1.1, 0.7)
    assert (DEFAULT_RUN_KCAL_PER_MIN, DEFAULT_STRENGTH_KCAL_PER_MIN, LONG_RUN_OVER_MIN) == (
        10.0,
        6.0,
        150.0,
    )


def test_default_run_minutes_per_level() -> None:
    assert RUN_MIN == {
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


def test_level_rules_per_level() -> None:
    assert {
        "beginner": LevelRules((0, 1, 1, 1), (0, 1, 1, 1), False, 3, (1.0, 1.0, 1.05, 0.7)),
        "intermediate": LevelRules((2, 2, 2, 1), None, True, 5, (1.0, 1.05, 1.1, 0.7)),
        "experienced": LevelRules((2, 2, 2, 1), None, True, 6, (1.0, 1.05, 1.1, 0.7)),
    } == LEVEL_RULES


def test_rule_value_objects_are_immutable_and_slotted() -> None:
    for value, attribute in ((LEVEL_RULES["beginner"], "max_run_days"), (PlanLimits(), "today")):
        with pytest.raises(FrozenInstanceError):
            setattr(value, attribute, 1)
        assert not hasattr(value, "__dict__")


def test_plan_limits_default_to_none() -> None:
    limits = PlanLimits()
    assert (limits.level, limits.easy_until, limits.today) == ("experienced", -1, -1)
    assert limits.interval_gym_days == frozenset()
    assert limits.today_blocked == frozenset()


@pytest.mark.parametrize(
    ("status", "level", "expected"),
    [
        ("spike", "experienced", (0.8, 0.9, 1.0, 0.7)),
        ("caution", "experienced", (0.9, 1.0, 1.05, 0.7)),
        ("optimal", "experienced", (1.0, 1.05, 1.1, 0.7)),
        ("optimal", "beginner", (1.0, 1.0, 1.05, 0.7)),
        ("spike", "beginner", (0.8, 0.9, 1.0, 0.7)),
        ("caution", "beginner", (0.9, 1.0, 1.0 + 0.05, 0.7)),
    ],
)
def test_week_volume_factors_take_the_lower_of_acwr_and_level(
    status: str, level: str, expected: tuple[float, ...]
) -> None:
    assert week_volume_factors(status, level) == expected  # type: ignore[arg-type]


def test_excess_needs_lists_of_the_same_length() -> None:
    with pytest.raises(ValueError, match="zip"):
        _excess(["easy_run", "rest"], [False], RUN_KINDS, 0)


def test_a_plan_needs_exactly_twenty_eight_days_in_both_lists() -> None:
    with pytest.raises(ValueError, match=r"^a plan has 28 days$"):
        spacing_violations(["rest"] * 27, NOT_FIXED)
    with pytest.raises(ValueError, match=r"^a plan has 28 days$"):
        spacing_violations(["rest"] * 28, [False] * 27)


def test_a_week_without_rest_counts_as_one_problem() -> None:
    assert size(plan(**{f"d{d}": "strength" for d in range(7)})) == 1


def test_hard_day_after_the_history_day_counts_as_one_problem() -> None:
    assert size(plan(d0="long_run"), hard_before_start=True) == 1
    assert size(plan(d0="long_run")) == 0


def test_two_hard_days_in_a_row_count_as_one_problem() -> None:
    assert size(plan(d1="quality_run", d2="long_run")) == 1


def test_blocked_kind_today_counts_as_one_problem() -> None:
    limits = PlanLimits(today=0, today_blocked=frozenset({"quality_run"}))
    assert size(plan(d0="quality_run"), limits=limits) == 1
    assert [m for m in spacing_violations(plan(d0="quality_run"), NOT_FIXED, limits=limits)] == [
        "SAFETY_LIMIT: week 1 monday cannot be quality_run under today's safety"
    ]


def test_today_beyond_the_plan_is_ignored() -> None:
    limits = PlanLimits(today=PLAN_DAYS, today_blocked=frozenset({"rest"}))
    assert spacing_violations(plan(), NOT_FIXED, limits=limits) == []


def test_return_mode_hard_day_counts_as_one_problem() -> None:
    limits = PlanLimits(easy_until=0)
    assert size(plan(d0="long_run"), limits=limits) == 1


def test_a_return_week_starting_on_the_boundary_day_needs_no_quality_day() -> None:
    beginner = PlanLimits(level="beginner", easy_until=7)
    messages = spacing_violations(plan(), NOT_FIXED, limits=beginner)
    assert not any(m.startswith("QUALITY_DAYS: week 2") for m in messages)
    assert any(m.startswith("QUALITY_DAYS: week 3") for m in messages)


def test_dropping_hard_days_does_not_assume_a_hard_day_before_the_plan() -> None:
    kinds = plan(d0="long_run")
    assert drop_hard_days(kinds, NOT_FIXED) == kinds
    assert drop_hard_days(kinds, NOT_FIXED, hard_before_start=True)[0] == "easy_run"


def test_light_gym_day_flags_must_match_the_days() -> None:
    with pytest.raises(ValueError, match=r"^one hardness flag per day$"):
        light_gym_days(["strength", "rest"], [True])


def test_first_gym_day_is_not_light_because_of_the_last_day() -> None:
    kinds = ["strength", *["rest"] * 5, "long_run"]
    assert light_gym_days(kinds) == frozenset()


def test_gym_day_before_a_hard_last_day_is_light() -> None:
    kinds = [*["rest"] * 5, "strength", "long_run"]
    assert light_gym_days(kinds) == frozenset({5})


@pytest.mark.parametrize(
    ("minutes", "expected"), [(150.0, "moderate_endurance"), (150.1, "long_run_over_150m")]
)
def test_long_run_fueling_flips_just_above_150_minutes(minutes: float, expected: str) -> None:
    assert fueling_profile("long_run", minutes) == expected


@pytest.mark.parametrize(
    ("kcals", "minutes", "expected"),
    [
        ((12.0,), (1.0,), 12.0),
        ((5.0,), (0.0,), 10.0),
        ((), (30.0,), 10.0),
        ((10.0,), (3.0,), 3.33),
    ],
)
def test_kcal_per_minute(
    kcals: tuple[float, ...], minutes: tuple[float, ...], expected: float
) -> None:
    assert kcal_per_minute(kcals, minutes, 10.0) == expected


def test_session_kcal_rounds_to_whole_kcal_half_up() -> None:
    assert session_kcal(10.0, 0.0, 1.25, 6.0) == 13.0


@pytest.mark.parametrize(
    ("minutes", "strength", "interval", "kind"),
    [
        (75.0, False, False, "long_run"),
        (74.9, False, False, "easy_run"),
        (1.0, False, False, "easy_run"),
        (0.0, True, False, "strength"),
        (0.0, False, False, "rest"),
        (30.0, True, False, "double_run_strength"),
        (30.0, False, True, "interval_run"),
    ],
)
def test_recorded_session_kind(minutes: float, strength: bool, interval: bool, kind: str) -> None:
    assert (
        recorded_session_kind(run_minutes=minutes, has_strength=strength, has_interval_run=interval)
        == kind
    )


def test_recorded_interval_with_gym_is_hard_even_for_a_tiny_run_but_not_without_a_run() -> None:
    assert recorded_day_is_hard(run_minutes=0.5, has_strength=True, has_interval_run=True)
    assert not recorded_day_is_hard(run_minutes=0.0, has_strength=True, has_interval_run=True)
