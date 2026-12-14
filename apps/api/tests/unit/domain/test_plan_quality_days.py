"""Quality days, gym days and hard-day spacing of the 4-week skeleton (ADR-012, doc 10).

| Case | Input | Expected |
|---|---|---|
| demo-optimo | experienced, 4 run days, 2 gym, 10K | 1 quality day every week, no hard pair |
| demo-optimo, demo-doble | 2 gym days + quality run | 2 gym days a week, 1 heavy + 1 light |
| demo-fatiga | experienced, 5 run days, half | 2 quality days in build weeks, 1 in the deload |
| demo-doble | intermediate, Hyrox 23 weeks, 2 gym | build x3 + deload, 1 quality day every week |
| demo-inicio | beginner, 5K, no race | quality days 0/1/1/1 |
| heavy gym vs quality | 2 heavy gym days + long run | 1 gym day made light (upper), not rest |
| two quality days | experienced, 5 run days + 1 gym | 2 quality days only without a light gym |
| every answer set | 3-7 days, levels, gym, bands | no two hard days in a row (week wraps), |
| | | every gym day kept, light = upper next to a hard day |
| every goal x 4-40 weeks | hybrid and run athletes | same rules over the 28 days, 2 gym days |
| light_gym_days | kinds, recorded hardness | strength next to a hard day or after a heavy one |
| determinism | same answers twice | identical skeleton |
| demo-fatiga gym days | run focus, 5 days, gym=yes | 1 light gym day every week, 4 runs |
| fewer run days | same 5 days, volume band 10-25 km | 4 run days + 1 gym day |
"""

from dataclasses import replace
from datetime import date, timedelta
from itertools import combinations

import pytest

from app.domain.cold_start_plan import (
    HEAVY_ROUTINES,
    LIGHT_ROUTINE,
    ColdStartAnswers,
    DayKind,
    Focus,
    GymRoutine,
    Weekday,
    WeeklyVolume,
    run_days_per_week,
    week_pattern,
    week_slots,
)
from app.domain.models import AthleteLevel
from app.domain.periodization import Goal
from app.domain.plan_rules import HARD_KINDS, light_gym_days
from app.domain.plan_skeleton import build_plan_skeleton, focus_for_goal

MONDAY = date(2026, 11, 30)
SATURDAY = MONDAY + timedelta(days=5)
W = Weekday
# Heavy gym days count as hard: with a full-body split (2 gym days) every strength day is
# heavy, except the light upper-body day next to a hard day.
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
    "demo-fatiga": [1, 1, 1, 1],
    "demo-doble": [1, 1, 1, 1],
    "demo-inicio": [0, 1, 1, 1],
}


def _week_light(kinds: tuple[str, ...]) -> frozenset[int]:
    """Light gym days of a week that wraps (Sunday next to Monday)."""
    wrapped = (kinds[-1], *kinds, kinds[0])
    return frozenset(day - 1 for day in light_gym_days(wrapped) if 1 <= day <= 7)


def _hard_pairs(kinds: tuple[str, ...]) -> list[int]:
    light = _week_light(kinds)
    hard = [kind in HARD and day not in light for day, kind in enumerate(kinds)]
    return [day for day in range(7) if hard[day] and hard[(day + 1) % 7]]


def _routines(slots: dict[int, tuple[DayKind, GymRoutine | None]]) -> list[GymRoutine | None]:
    return [routine for _, (kind, routine) in sorted(slots.items()) if kind is DayKind.STRENGTH]


@pytest.mark.parametrize("demo", DEMOS)
def test_demo_skeletons_have_a_deload_and_quality_days(demo: str) -> None:
    skeleton = build_plan_skeleton(DEMOS[demo], MONDAY, SATURDAY, ceiling=1.1)

    assert [week.kind for week in skeleton.weeks] == ["build"] * 3 + ["deload"]
    assert [week.kinds.count("quality_run") for week in skeleton.weeks] == EXPECTED_QUALITY[demo]
    assert all(_hard_pairs(week.kinds) == [] for week in skeleton.weeks)
    assert all(week.kinds[6] == "long_run" or demo != "demo-optimo" for week in skeleton.weeks)


@pytest.mark.parametrize("demo", ["demo-optimo", "demo-doble"])
def test_hybrid_demos_keep_two_gym_days_one_heavy_and_one_light(demo: str) -> None:
    skeleton = build_plan_skeleton(DEMOS[demo], MONDAY, SATURDAY, ceiling=1.1)

    for week in skeleton.weeks:
        assert week.kinds.count("strength") == 2
        light = _week_light(week.kinds)
        assert len(light) == 1
        assert all(week.kinds[day] == "strength" for day in light)
    routines = _routines(week_slots(DEMOS[demo], 1))
    assert sorted(routines) == sorted([GymRoutine.FULL_BODY_A, LIGHT_ROUTINE])


def test_a_quality_run_makes_one_heavy_gym_day_light_but_keeps_the_long_run() -> None:
    doble = DEMOS["demo-doble"]

    without = week_slots(doble, 0)
    with_quality = week_slots(doble, 1)

    assert _routines(without) == [GymRoutine.FULL_BODY_A, GymRoutine.FULL_BODY_B]
    kinds = [kind.value for kind, _ in with_quality.values()]
    assert (kinds.count("strength"), kinds.count("quality_run")) == (2, 1)
    assert with_quality[5][0] is DayKind.LONG_RUN
    for day, (kind, routine) in with_quality.items():
        if kind is not DayKind.STRENGTH:
            continue
        near = [
            with_quality.get(other, (DayKind.REST, None))
            for other in ((day - 1) % 7, (day + 1) % 7)
        ]
        next_to_hard = any(slot[0].value in HARD_KINDS for slot in near)
        # The heavy (leg) day never sits next to a quality or long run; the light one may.
        assert (routine is LIGHT_ROUTINE) == next_to_hard


def test_a_second_quality_run_never_costs_a_gym_day() -> None:
    runner = _answers(
        "half",
        date(2027, 3, 21),
        "monday tuesday wednesday thursday friday saturday sunday",
        W.SUNDAY,
        "experienced",
        WeeklyVolume.FROM_25_TO_40,
    )
    slots = week_slots(runner, 2)
    kinds = [kind.value for kind, _ in slots.values()]

    # 5 run days + 1 heavy gym day: long run, gym and one quality run already fill the 3 hard
    # days a week can hold apart; a second quality run would make the gym day light.
    assert (kinds.count("strength"), kinds.count("quality_run")) == (1, 1)
    assert _routines(slots) == [GymRoutine.FULL_BODY_A]


def test_the_same_answers_give_the_same_skeleton() -> None:
    first = build_plan_skeleton(DEMOS["demo-doble"], MONDAY, SATURDAY, ceiling=1.1)
    assert first == build_plan_skeleton(DEMOS["demo-doble"], MONDAY, SATURDAY, ceiling=1.1)


def test_a_runner_whose_run_days_fill_every_available_day_keeps_a_light_gym_day() -> None:
    """demo-fatiga (run focus, 5 days, volume cap of 5 run days, gym=yes): the week keeps one
    light upper-body gym day in place of an easy run (owner rule); not a fatigue rule: its
    safety veto changes today's session, never the plan's structure."""
    fatiga = DEMOS["demo-fatiga"]
    skeleton = build_plan_skeleton(fatiga, MONDAY, SATURDAY, ceiling=1.1)

    assert len(fatiga.available_days) == 5
    assert run_days_per_week(fatiga) == 4
    assert [week.kinds.count("strength") for week in skeleton.weeks] == [1, 1, 1, 1]
    assert _routines(week_slots(fatiga, 1)) == [LIGHT_ROUTINE]
    assert all(_hard_pairs(week.kinds) == [] for week in skeleton.weeks)
    no_gym = replace(fatiga, gym=False)
    assert run_days_per_week(no_gym) == 5
    assert "strength" not in build_plan_skeleton(no_gym, MONDAY, SATURDAY, ceiling=1.1).day_kinds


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
        gym_days = len(week_slots(answers, 0)) - len(
            [kind for kind in week_pattern(answers, 0).values() if kind is not DayKind.STRENGTH]
        )
        for quality in (0, 1, 2):
            slots = week_slots(answers, quality)
            kinds = tuple(slots[day][0].value if day in slots else "rest" for day in range(7))
            case = (days, level, gym, volume, focus, quality)
            assert _hard_pairs(kinds) == [], case
            assert kinds.count("strength") == gym_days, case
            light = {day for day, (_, routine) in slots.items() if routine is LIGHT_ROUTINE}
            # A run focus whose run days fill the week keeps one light gym day wherever it fits.
            forced = focus is Focus.RUN and gym_days == 1 and light
            assert forced or light == _week_light(kinds), case
            assert not any(slots[day][1] in HEAVY_ROUTINES for day in light), case
            if quality and len(days) >= 4:
                assert "quality_run" in kinds, case


GOALS: tuple[Goal, ...] = ("5k", "10k", "half", "marathon", "hyrox")


def _plan_hard_pairs(kinds: list[str]) -> list[int]:
    """Hard pairs over the 28 days; the Sunday before the plan follows the same pattern."""
    days = [kinds[6], *kinds]
    light = light_gym_days(days)
    hard = [kind in HARD and day not in light for day, kind in enumerate(days)]
    return [day for day in range(len(kinds)) if hard[day] and hard[day + 1]]


@pytest.mark.parametrize("goal", GOALS)
@pytest.mark.parametrize("level", LEVELS)
def test_every_goal_and_lead_keeps_the_rules_and_the_gym_days(
    goal: Goal, level: AthleteLevel
) -> None:
    for answers in (DEMOS["demo-optimo"], DEMOS["demo-doble"]):
        for weeks in range(4, 41):
            race = MONDAY + timedelta(weeks=weeks, days=6)
            hybrid = ColdStartAnswers(
                focus=focus_for_goal(goal),
                goal=goal,
                race_date=race,
                available_days=answers.available_days,
                long_run_day=answers.long_run_day,
                gym=True,
                level=level,
                weekly_volume=answers.weekly_volume,
            )
            skeleton = build_plan_skeleton(hybrid, MONDAY, SATURDAY, ceiling=1.1)
            case = (goal, level, weeks, sorted(answers.available_days))
            assert _plan_hard_pairs(skeleton.day_kinds) == [], case
            for week in skeleton.weeks:
                assert week.kinds.count("strength") == 2, case
                if week.kind == "build" and week.index and level != "beginner":
                    assert week.kinds.count("quality_run") >= 1, case


def test_light_gym_days_are_strength_days_next_to_a_hard_day() -> None:
    kinds = ["strength", "quality_run", "strength", "rest", "strength", "easy_run", "strength"]

    assert light_gym_days(kinds) == frozenset({0, 2})
    # A recorded hard day counts by its own hardness.
    assert light_gym_days(kinds, [False] * 5 + [True, False]) == frozenset({4, 6})
    assert light_gym_days([]) == frozenset()
    # Gym days in a row alternate heavy and light; a heavy day never follows a heavy day.
    assert light_gym_days(["strength", "strength", "strength"]) == frozenset({1})
    assert light_gym_days(["long_run", "strength", "strength"]) == frozenset({1})
    with pytest.raises(ValueError, match="one hardness flag"):
        light_gym_days(kinds, [True])
