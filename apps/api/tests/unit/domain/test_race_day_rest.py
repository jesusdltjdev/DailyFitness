"""No hard day on or after the race date (audit O-1, lead decision 2026-12-18).

Race day and the 2 days after it are rest; days 3 to 7 after it are easy at most (hard runs
become easy runs; in the cold start a heavy gym day becomes the light upper-body session).

Case | Input | Expected
race_day_kind | offset -1 / 0-2 / 3-7 / 8 | unchanged / rest / hard -> easy_run / unchanged
marathon Tue, today Mon (report repro) | build_cold_start_plan | Tue-Thu rest, Fri-Sun no hard
goals x race offsets 1-13 x long-run day x level | cold start | no hard kind from race day
goals x race in week 4 x long-run day | build_plan_skeleton | no hard kind from race day
"""

from datetime import date, timedelta
from itertools import product

import pytest

from app.domain.cold_start_plan import (
    HARD_RUNS,
    HEAVY_ROUTINES,
    ColdStartAnswers,
    DayKind,
    Focus,
    Weekday,
    WeeklyVolume,
    build_cold_start_plan,
)
from app.domain.plan_rules import HARD_KINDS, race_day_kind
from app.domain.plan_skeleton import build_plan_skeleton

TODAY = date(2026, 12, 21)  # a Monday
RACE_GOALS = ("5k", "10k", "half", "marathon", "hyrox")
LEVELS = ("beginner", "intermediate", "experienced")


def _answers(goal: str, race: date, long_run_day: Weekday, level: str) -> ColdStartAnswers:
    return ColdStartAnswers(
        focus=Focus.HYBRID if goal == "hyrox" else Focus.RUN,
        goal=goal,  # type: ignore[arg-type]
        race_date=race,
        available_days=frozenset(Weekday),
        long_run_day=long_run_day,
        gym=True,
        level=level,  # type: ignore[arg-type]
        weekly_volume=WeeklyVolume.OVER_40,
    )


@pytest.mark.parametrize(
    ("kind", "offset", "expected"),
    [
        ("quality_run", -1, "quality_run"),
        ("long_run", 0, "rest"),
        ("strength", 1, "rest"),
        ("easy_run", 2, "rest"),
        ("long_run", 3, "easy_run"),
        ("interval_run", 7, "easy_run"),
        ("strength", 5, "strength"),
        ("quality_run", 8, "quality_run"),
    ],
)
def test_race_day_kind(kind: str, offset: int, expected: str) -> None:
    assert race_day_kind(kind, offset) == expected


def test_report_repro_marathon_tomorrow() -> None:
    answers = _answers("marathon", TODAY + timedelta(days=1), Weekday.SUNDAY, "experienced")
    days = build_cold_start_plan(answers, TODAY).days
    assert [d.kind for d in days[1:4]] == [DayKind.REST] * 3
    assert all(d.kind not in HARD_RUNS for d in days[1:])


def test_cold_start_never_has_a_hard_day_from_race_day() -> None:
    for goal, offset, long_run_day, level in product(RACE_GOALS, range(1, 14), Weekday, LEVELS):
        race = TODAY + timedelta(days=offset)
        days = build_cold_start_plan(_answers(goal, race, long_run_day, level), TODAY).days
        for day in days:
            after = (day.day - race).days
            if after < 0:
                continue
            assert day.kind not in HARD_RUNS, (goal, offset, long_run_day, level, day)
            assert day.routine not in HEAVY_ROUTINES, (goal, offset, long_run_day, level, day)
            if after <= 2:
                assert day.kind is DayKind.REST, (goal, offset, long_run_day, level, day)
                assert day.run_minutes == 0.0


def test_skeleton_never_has_a_hard_day_from_race_day() -> None:
    for goal, offset, long_run_day, level in product(RACE_GOALS, range(21, 28), Weekday, LEVELS):
        race = TODAY + timedelta(days=offset)
        answers = _answers(goal, race, long_run_day, level)
        kinds = build_plan_skeleton(answers, TODAY, TODAY, 1.1).day_kinds
        for index, kind in enumerate(kinds):
            after = (TODAY + timedelta(days=index) - race).days
            if after < 0:
                continue
            assert kind not in HARD_KINDS, (goal, offset, long_run_day, level, index, kind)
            if after <= 2:
                assert kind == "rest", (goal, offset, long_run_day, level, index, kind)
