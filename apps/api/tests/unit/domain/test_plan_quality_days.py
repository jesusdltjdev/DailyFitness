"""Quality days and hard-day spacing of the 4-week skeleton (ADR-012, doc 10).

| Case | Input | Expected |
|---|---|---|
| demo-optimo | experienced, 4 run days, 2 gym, 10K | 1 quality day every week, no hard pair |
| demo-fatiga | experienced, 5 run days, half | 2 quality days in build weeks, 1 in the deload |
| demo-doble | intermediate, Hyrox 23 weeks, 2 gym | build x3 + deload, 1 quality day every week |
| demo-inicio | beginner, 5K, no race | quality days 0/1/1/1 |
| heavy gym vs quality | 2 heavy gym days + long run | 1 gym day dropped, never the long run |
| two quality days | experienced, 5 run days + 1 gym | 2 quality days only without losing gym |
| every answer set | 3-7 days, levels, gym, bands | no two hard days in a row (week wraps) |
| determinism | same answers twice | identical skeleton |
"""

from datetime import date, timedelta
from itertools import combinations

import pytest

from app.domain.cold_start_plan import (
    ColdStartAnswers,
    Focus,
    Weekday,
    WeeklyVolume,
    week_pattern,
)
from app.domain.models import AthleteLevel
from app.domain.plan_skeleton import build_plan_skeleton, focus_for_goal

MONDAY = date(2026, 11, 30)
SATURDAY = MONDAY + timedelta(days=5)
W = Weekday
# Heavy gym days count as hard: with a full-body split (2 gym days) every strength day is heavy.
HARD = frozenset({"quality_run", "long_run", "strength"})


def _answers(
    goal: str,
    race: date | None,
    days: str,
    long_run: Weekday,
    level: AthleteLevel,
    volume: WeeklyVolume,
    gym: bool = True,
) -> ColdStartAnswers:
    return ColdStartAnswers(
        focus=focus_for_goal(goal),  # type: ignore[arg-type]
        goal=goal,  # type: ignore[arg-type]
        race_date=race,
        available_days=frozenset(Weekday(day) for day in days.split()),
        long_run_day=long_run,
        gym=gym,
        level=level,
        weekly_volume=volume,
    )


DEMOS = {
    "demo-optimo": _answers(
        "10k",
        date(2027, 4, 18),
        "monday tuesday wednesday thursday friday sunday",
        W.SUNDAY,
        "experienced",
        WeeklyVolume.FROM_10_TO_25,
    ),
    "demo-fatiga": _answers(
        "half",
        date(2027, 3, 21),
        "tuesday wednesday thursday saturday sunday",
        W.SUNDAY,
        "experienced",
        WeeklyVolume.OVER_40,
    ),
    "demo-doble": _answers(
        "hyrox",
        date(2027, 5, 9),
        "monday tuesday thursday friday saturday sunday",
        W.SATURDAY,
        "intermediate",
        WeeklyVolume.FROM_10_TO_25,
    ),
    "demo-inicio": _answers(
        "5k",
        None,
        "tuesday thursday saturday sunday",
        W.SATURDAY,
        "beginner",
        WeeklyVolume.UP_TO_10,
    ),
}
EXPECTED_QUALITY = {
    "demo-optimo": [1, 1, 1, 1],
    "demo-fatiga": [2, 2, 2, 1],
    "demo-doble": [1, 1, 1, 1],
    "demo-inicio": [0, 1, 1, 1],
}


def _hard_pairs(kinds: tuple[str, ...]) -> list[int]:
    return [day for day in range(7) if kinds[day] in HARD and kinds[(day + 1) % 7] in HARD]


@pytest.mark.parametrize("demo", DEMOS)
def test_demo_skeletons_have_a_deload_and_quality_days(demo: str) -> None:
    skeleton = build_plan_skeleton(DEMOS[demo], MONDAY, SATURDAY, ceiling=1.1)

    assert [week.kind for week in skeleton.weeks] == ["build"] * 3 + ["deload"]
    assert [week.kinds.count("quality_run") for week in skeleton.weeks] == EXPECTED_QUALITY[demo]
    assert all(_hard_pairs(week.kinds) == [] for week in skeleton.weeks)
    assert all(week.kinds[6] == "long_run" or demo != "demo-optimo" for week in skeleton.weeks)


def test_a_quality_run_outranks_one_heavy_gym_day_but_not_the_long_run() -> None:
    doble = DEMOS["demo-doble"]

    without = week_pattern(doble, 0)
    with_quality = week_pattern(doble, 1)

    assert sorted(kind.value for kind in without.values()).count("strength") == 2
    kinds = [kind.value for kind in with_quality.values()]
    assert (kinds.count("strength"), kinds.count("quality_run")) == (1, 1)
    assert with_quality[5].value == "long_run"


def test_a_second_quality_run_never_costs_a_gym_day() -> None:
    runner = _answers(
        "half",
        date(2027, 3, 21),
        "monday tuesday wednesday thursday friday saturday sunday",
        W.SUNDAY,
        "experienced",
        WeeklyVolume.FROM_25_TO_40,
    )
    kinds = [kind.value for kind in week_pattern(runner, 2).values()]

    # 5 run days + 1 heavy gym day: long run, gym and one quality run already fill the 3 hard
    # days a week can hold apart.
    assert (kinds.count("strength"), kinds.count("quality_run")) == (1, 1)


def test_the_same_answers_give_the_same_skeleton() -> None:
    first = build_plan_skeleton(DEMOS["demo-doble"], MONDAY, SATURDAY, ceiling=1.1)
    assert first == build_plan_skeleton(DEMOS["demo-doble"], MONDAY, SATURDAY, ceiling=1.1)


ALL_DAYS = list(Weekday)
LEVELS: tuple[AthleteLevel, ...] = ("beginner", "intermediate", "experienced")
DAY_SETS = [days for size in range(3, 8) for days in combinations(ALL_DAYS, size)]


@pytest.mark.parametrize("level", LEVELS)
@pytest.mark.parametrize("gym", [True, False])
@pytest.mark.parametrize("volume", [WeeklyVolume.FROM_10_TO_25, WeeklyVolume.OVER_40])
@pytest.mark.parametrize("focus", [Focus.RUN, Focus.HYBRID])
def test_no_pattern_has_two_hard_days_in_a_row(
    level: AthleteLevel, gym: bool, volume: WeeklyVolume, focus: Focus
) -> None:
    goal = "10k" if focus is Focus.RUN else "hyrox"
    for days in DAY_SETS:
        answers = ColdStartAnswers(
            focus=focus,
            goal=goal,
            race_date=None,
            available_days=frozenset(days),
            long_run_day=days[-1],
            gym=gym,
            level=level,
            weekly_volume=volume,
        )
        for quality in (0, 1, 2):
            pattern = week_pattern(answers, quality)
            kinds = tuple(pattern[day].value if day in pattern else "rest" for day in range(7))
            assert _hard_pairs(kinds) == [], (days, level, gym, volume, focus, quality)
            if quality and len(days) >= 4:
                assert "quality_run" in kinds, (days, level, gym, volume, focus, quality)
