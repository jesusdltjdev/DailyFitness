"""Weekly volume progression by level (doc 10, section 4.1; RF-03).

| Case | Input | Expected |
|---|---|---|
| level factors | beginner / intermediate / experienced | 1.0, 1.0, 1.05 / 1.0, 1.05, 1.1 (twice) |
| rolling block | no race, beginner vs intermediate | 1.0 1.0 1.05 0.7 vs 1.0 1.05 1.1 0.7 |
| race plan, 18 weeks | 10K, beginner | every full block 1.0 1.0 1.05 then 0.7; taper 0.5 |
| leading run of 5 | 10K, 18 weeks, beginner | first part 1.0 1.0 then 0.7, second part 1.0 1.05 |
| short lead | 10K, 6 weeks, beginner | beginner curve, never above the +10 % cap |
| taper | half, beginner | taper keeps 0.75 / 0.5 |
| 4-week skeleton | beginner, ACWR optimal | 1.0 1.0 1.05 0.7 |
| 4-week skeleton | beginner, ACWR caution / spike | level curve under the ACWR cap |
| cold-start preview | beginner vs experienced | outline 1.0 1.0 1.05 0.7 vs 1.0 1.05 1.1 0.7 |
| advance, rolling | 2 load weeks close the outline | entering week 1.05 (beginner) vs 1.1 |
"""

from datetime import date, timedelta

import pytest

from app.domain.cold_start_plan import (
    ColdStartAnswers,
    Focus,
    Weekday,
    WeeklyVolume,
    build_cold_start_plan,
)
from app.domain.models import AthleteLevel
from app.domain.periodization import SHORT_LEAD_MAX_FACTOR, Goal, periodize
from app.domain.plan_rules import level_build_factors
from app.domain.plan_skeleton import build_plan_skeleton, load_ceiling
from app.domain.weekly_advance import AdvanceInput, FinishedWeek, WeekOutline, advance_plan

START = date(2026, 12, 14)
DEFAULT_CURVE = [1.0, 1.05, 1.1, 0.7]
BEGINNER_CURVE = [1.0, 1.0, 1.05, 0.7]
W = Weekday


def _factors(weeks) -> list[float]:
    return [week.volume_factor for week in weeks]


def _answers(level: AthleteLevel, race_date: date | None = None) -> ColdStartAnswers:
    return ColdStartAnswers(
        focus=Focus.RUN,
        goal="10k",
        race_date=race_date,
        available_days=frozenset({W.TUESDAY, W.THURSDAY, W.SATURDAY, W.SUNDAY}),
        long_run_day=W.SATURDAY,
        gym=False,
        level=level,
        weekly_volume=WeeklyVolume.UP_TO_10,
    )


@pytest.mark.parametrize(
    ("level", "expected"),
    [
        ("beginner", (1.0, 1.0, 1.05)),
        ("intermediate", (1.0, 1.05, 1.1)),
        ("experienced", (1.0, 1.05, 1.1)),
    ],
)
def test_the_build_factors_follow_the_level(level: AthleteLevel, expected) -> None:
    assert level_build_factors(level) == expected


@pytest.mark.parametrize(
    ("level", "expected"),
    [
        ("beginner", BEGINNER_CURVE),
        ("intermediate", DEFAULT_CURVE),
        ("experienced", DEFAULT_CURVE),
    ],
)
def test_the_rolling_block_uses_the_curve_of_the_level(level: AthleteLevel, expected) -> None:
    plan = periodize("general_fitness", START, None, level_build_factors(level))

    assert _factors(plan.weeks) == expected
    assert [week.kind for week in plan.weeks] == ["build", "build", "build", "deload"]


def test_without_factors_periodize_keeps_the_default_curve() -> None:
    assert _factors(periodize("general_fitness", START).weeks) == DEFAULT_CURVE


def test_a_beginner_race_plan_repeats_the_flat_curve_in_every_full_block() -> None:
    plan = periodize("10k", START, date(2027, 4, 18), level_build_factors("beginner"))

    assert len(plan.weeks) == 18
    assert _factors(plan.weeks[10:]) == [1.0, 1.0, 1.05, 0.7, 1.0, 1.0, 1.05, 0.5]
    assert plan.weeks[-1].kind == "taper"
    # Weeks 2 and 5: the deload of the split leading run, then the first full block.
    assert _factors(plan.weeks[:6]) == [1.0, 1.0, 0.7, 1.0, 1.05, 0.7]


def test_a_beginner_never_gets_a_week_above_the_flat_curve_in_a_race_plan() -> None:
    beginner = periodize("10k", START, date(2027, 4, 18), level_build_factors("beginner"))
    default = periodize("10k", START, date(2027, 4, 18))

    assert [week.kind for week in beginner.weeks] == [week.kind for week in default.weeks]
    assert all(
        b <= d for b, d in zip(_factors(beginner.weeks), _factors(default.weeks), strict=True)
    )
    assert max(_factors(beginner.weeks)) == 1.05
    assert max(_factors(default.weeks)) == 1.1


def test_the_short_lead_cap_still_applies_to_a_beginner() -> None:
    plan = periodize("10k", START, date(2027, 1, 24), level_build_factors("beginner"))

    assert plan.short_lead
    assert _factors(plan.weeks) == [1.0, 1.0, 0.7, 1.0, 1.05, 0.5]
    assert max(_factors(plan.weeks)) <= SHORT_LEAD_MAX_FACTOR


@pytest.mark.parametrize(
    ("goal", "race", "taper"),
    [("half", date(2027, 3, 7), [0.75, 0.5]), ("5k", date(2027, 2, 14), [0.5])],
)
def test_the_taper_does_not_depend_on_the_level(goal: Goal, race: date, taper) -> None:
    plan = periodize(goal, START, race, level_build_factors("beginner"))

    assert _factors(plan.weeks)[-len(taper) :] == taper


def test_the_4_week_skeleton_of_a_beginner_follows_the_documented_curve() -> None:
    skeleton = build_plan_skeleton(_answers("beginner"), START, START, ceiling=1.1)

    assert _factors(skeleton.weeks) == BEGINNER_CURVE


def test_the_4_week_skeleton_of_an_experienced_runner_is_unchanged() -> None:
    skeleton = build_plan_skeleton(_answers("experienced"), START, START, ceiling=1.1)

    assert _factors(skeleton.weeks) == DEFAULT_CURVE


@pytest.mark.parametrize(
    ("acwr", "ceiling", "expected"),
    [
        ("optimal", 1.05, BEGINNER_CURVE),
        ("caution", 1.05, BEGINNER_CURVE),
        ("spike", 1.0, [1.0, 1.0, 1.0, 0.7]),
    ],
)
def test_the_acwr_ceiling_never_lifts_the_level_curve(acwr, ceiling, expected) -> None:
    assert load_ceiling(acwr, "beginner") == ceiling

    skeleton = build_plan_skeleton(_answers("beginner"), START, START, ceiling=ceiling)

    assert _factors(skeleton.weeks) == expected


def test_the_cold_start_preview_outline_follows_the_level() -> None:
    today = START
    beginner = build_cold_start_plan(_answers("beginner"), today)
    experienced = build_cold_start_plan(_answers("experienced"), today)

    assert _factors(beginner.weeks) == BEGINNER_CURVE
    assert _factors(experienced.weeks) == DEFAULT_CURVE


def _advance_input(level: AthleteLevel) -> AdvanceInput:
    # Two load weeks close the outline: the week that enters is the third of its block.
    kinds = [("build", 1.0), ("deload", 0.7), ("build", 1.0), ("build", 1.0)]
    outline = tuple(
        WeekOutline(START + timedelta(weeks=i), kind, factor)
        for i, (kind, factor) in enumerate(kinds)
    )
    finished = FinishedWeek("deload", 0.7, 4, 4, 0)
    return AdvanceInput("general_fitness", None, level, "optimal", finished, outline, (200.0,) * 6)


@pytest.mark.parametrize(
    ("level", "expected"),
    [("beginner", 1.05), ("intermediate", 1.1), ("experienced", 1.1)],
)
def test_the_week_that_enters_a_rolling_outline_follows_the_level(level, expected) -> None:
    advanced = advance_plan(_advance_input(level))

    assert [week.kind for week in advanced.outline] == ["deload", "build", "build", "build"]
    assert advanced.outline[-1].volume_factor == expected
