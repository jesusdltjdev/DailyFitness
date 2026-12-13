"""4-week skeleton of a profile with history (demo snapshots, ADR-012).

| Case | Input | Expected |
|---|---|---|
| race 20 weeks away | 10K, Monday start | build x3 + deload, factors 1.0/1.05/1.1/0.7 |
| hyrox 23 weeks away | long first block | build x3 + deload (the leading run is split) |
| load ceiling | spike ACWR | no factor above 1.0 |
| long run day | Saturday chosen | long_run every Saturday |
| beginner | no race | quality days 0/1/1/1 as the level rules |
| today | Tuesday is today | no quality run on Tuesday in week 1 only |
| bad start / close race | Tuesday start, race in 2 weeks | ValueError |
"""

from dataclasses import replace
from datetime import date, timedelta

import pytest

from app.domain.cold_start_plan import ColdStartAnswers, Focus, Weekday, WeeklyVolume
from app.domain.plan_skeleton import (
    build_plan_skeleton,
    focus_for_goal,
    load_ceiling,
    weekly_volume_band,
)

MONDAY = date(2026, 11, 30)
SATURDAY = MONDAY + timedelta(days=5)
W = Weekday
RUNNER = ColdStartAnswers(
    focus=Focus.RUN,
    goal="10k",
    race_date=date(2027, 4, 18),
    available_days=frozenset({W.MONDAY, W.TUESDAY, W.WEDNESDAY, W.THURSDAY, W.FRIDAY, W.SUNDAY}),
    long_run_day=W.SUNDAY,
    gym=False,
    level="experienced",
    weekly_volume=WeeklyVolume.FROM_25_TO_40,
)
BEGINNER = ColdStartAnswers(
    focus=Focus.RUN,
    goal="5k",
    race_date=None,
    available_days=frozenset({W.TUESDAY, W.THURSDAY, W.SATURDAY, W.SUNDAY}),
    long_run_day=W.SATURDAY,
    gym=True,
    level="beginner",
    weekly_volume=WeeklyVolume.UP_TO_10,
)


def test_weeks_and_factors_come_from_the_periodization() -> None:
    skeleton = build_plan_skeleton(RUNNER, MONDAY, SATURDAY, ceiling=1.1)

    assert [w.kind for w in skeleton.weeks] == ["build", "build", "build", "deload"]
    assert [w.volume_factor for w in skeleton.weeks] == [1.0, 1.05, 1.1, 0.7]
    assert [w.is_recovery for w in skeleton.weeks] == [False, False, False, True]
    assert len(skeleton.day_kinds) == 28


def test_a_long_first_block_gets_its_own_deload() -> None:
    hyrox = ColdStartAnswers(
        focus=Focus.HYBRID,
        goal="hyrox",
        race_date=date(2027, 5, 9),
        available_days=RUNNER.available_days,
        long_run_day=W.SUNDAY,
        gym=True,
        level="intermediate",
        weekly_volume=WeeklyVolume.FROM_10_TO_25,
    )
    skeleton = build_plan_skeleton(hyrox, MONDAY, SATURDAY, ceiling=1.1)

    assert [(w.kind, w.volume_factor) for w in skeleton.weeks] == [
        ("build", 1.0),
        ("build", 1.05),
        ("build", 1.1),
        ("deload", 0.7),
    ]


def test_the_load_ceiling_only_lowers_factors() -> None:
    skeleton = build_plan_skeleton(
        RUNNER, MONDAY, SATURDAY, ceiling=load_ceiling("spike", "experienced")
    )

    assert [w.volume_factor for w in skeleton.weeks] == [1.0, 1.0, 1.0, 0.7]


def test_the_long_run_sits_on_the_chosen_day_every_week() -> None:
    skeleton = build_plan_skeleton(BEGINNER, MONDAY, SATURDAY, ceiling=1.1)

    assert all(week.kinds[5] == "long_run" for week in skeleton.weeks)
    assert all(
        kind in {"rest", "strength"} for w in skeleton.weeks for kind in (w.kinds[0], w.kinds[2])
    )


def test_a_beginner_gets_the_quality_days_of_the_level_rules() -> None:
    skeleton = build_plan_skeleton(BEGINNER, MONDAY, SATURDAY, ceiling=1.1)

    assert [w.kinds.count("quality_run") for w in skeleton.weeks] == [0, 1, 1, 1]


def test_today_never_gets_a_quality_run() -> None:
    tuesday = MONDAY + timedelta(days=1)
    today = build_plan_skeleton(RUNNER, MONDAY, tuesday, ceiling=1.1)
    later = build_plan_skeleton(RUNNER, MONDAY, SATURDAY, ceiling=1.1)

    assert later.weeks[0].kinds[1] == "quality_run"
    assert today.weeks[0].kinds[1] == "easy_run"
    assert today.weeks[1].kinds[1] == "quality_run"  # only today's own week moves it


def test_a_skeleton_is_deterministic() -> None:
    first = build_plan_skeleton(RUNNER, MONDAY, SATURDAY, ceiling=1.1)

    assert build_plan_skeleton(RUNNER, MONDAY, SATURDAY, ceiling=1.1) == first


def test_it_needs_a_monday_and_four_weeks_before_the_race() -> None:
    with pytest.raises(ValueError, match="Monday"):
        build_plan_skeleton(RUNNER, MONDAY + timedelta(days=1), SATURDAY, ceiling=1.1)
    close = replace(RUNNER, race_date=MONDAY + timedelta(days=14))
    with pytest.raises(ValueError, match="4 weeks"):
        build_plan_skeleton(close, MONDAY, SATURDAY, ceiling=1.1)


@pytest.mark.parametrize(
    ("km", "band"),
    [
        (0.0, WeeklyVolume.UP_TO_10),
        (9.9, WeeklyVolume.UP_TO_10),
        (10.0, WeeklyVolume.FROM_10_TO_25),
        (29.6, WeeklyVolume.FROM_25_TO_40),
        (40.0, WeeklyVolume.OVER_40),
    ],
)
def test_weekly_volume_bands(km: float, band: WeeklyVolume) -> None:
    assert weekly_volume_band(km) is band


def test_focus_follows_the_goal() -> None:
    assert focus_for_goal("hyrox") is Focus.HYBRID
    assert focus_for_goal("general_fitness") is Focus.HEALTH
    assert focus_for_goal("half") is Focus.RUN
