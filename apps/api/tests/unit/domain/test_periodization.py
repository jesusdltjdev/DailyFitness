"""Periodization skeleton (ADR-012, table A3).

| Case | Input | Expected |
|---|---|---|
| leading run of 5 | 10K, 18 weeks | BB D BB D, first part climbs from 1.0 |
| leading run of 6 | Hyrox, 23 weeks (demo-doble) | BBB D BB D ... |
| leading run of 4 | 10K, 17 weeks | calibration + 3 builds, no extra deload |
| every goal and lead | 1-40 weeks | no build run > 3 after week 1; no rise > +10 % |
"""

from datetime import date

import pytest

from app.domain.periodization import (
    MIN_LEAD_WEEKS,
    SHORT_LEAD_MAX_FACTOR,
    Goal,
    periodize,
)

START = date(2026, 12, 14)


def _kinds(plan) -> list[str]:
    return [week.kind for week in plan.weeks]


def test_ten_k_eighteen_weeks_counts_blocks_back_from_the_race() -> None:
    plan = periodize("10k", START, date(2027, 4, 18))
    assert len(plan.weeks) == 18
    assert not plan.short_lead
    assert _kinds(plan).count("taper") == 1
    assert plan.weeks[-1].kind == "taper"
    # Deload every 4th week counting back from the race week.
    deloads = [week.index for week in plan.weeks if week.kind == "deload"]
    assert deloads == [2, 5, 9, 13]
    assert _kinds(plan)[14:] == ["build", "build", "build", "taper"]
    assert [week.volume_factor for week in plan.weeks[10:14]] == [1.0, 1.05, 1.1, 0.7]
    # The leading run of 5 build weeks is split 2 + 2; its first part climbs from the base.
    assert [week.volume_factor for week in plan.weeks[:6]] == [1.0, 1.05, 0.7, 1.05, 1.1, 0.7]


def test_marathon_under_minimum_flags_short_lead_and_caps_volume() -> None:
    plan = periodize("marathon", START, date(2027, 2, 21))
    assert len(plan.weeks) == 10 < MIN_LEAD_WEEKS["marathon"]
    assert plan.short_lead
    assert _kinds(plan)[-2:] == ["taper", "taper"]
    assert max(week.volume_factor for week in plan.weeks) <= SHORT_LEAD_MAX_FACTOR
    build = [w.volume_factor for w in plan.weeks if w.kind == "build"]
    assert max(build) <= 1.1


def test_no_date_is_a_rolling_three_plus_one() -> None:
    plan = periodize("general_fitness", START)
    assert _kinds(plan) == ["build", "build", "build", "deload"]
    assert [week.volume_factor for week in plan.weeks] == [1.0, 1.05, 1.1, 0.7]
    assert plan.race_date is None
    assert not plan.short_lead


def test_race_next_week_is_taper_only() -> None:
    plan = periodize("10k", START, date(2026, 12, 20))
    assert _kinds(plan) == ["taper"]
    assert plan.short_lead


def test_two_week_taper_is_clipped_to_the_available_weeks() -> None:
    plan = periodize("half", START, date(2026, 12, 20))
    assert [week.volume_factor for week in plan.weeks] == [0.5]


def test_same_input_gives_identical_output() -> None:
    assert periodize("half", START, date(2027, 3, 7)) == periodize("half", START, date(2027, 3, 7))


@pytest.mark.parametrize(
    ("goal", "weeks", "short"),
    [
        ("5k", 6, False),
        ("5k", 5, True),
        ("half", 10, False),
        ("hyrox", 9, True),
        ("marathon", 16, False),
    ],
)
def test_minimum_lead_time_per_goal(goal: Goal, weeks: int, short: bool) -> None:
    race = date.fromordinal(START.toordinal() + weeks * 7 - 1)
    assert periodize(goal, START, race).short_lead is short


def test_five_build_weeks_before_the_taper_get_a_deload() -> None:
    plan = periodize("10k", START, date(2027, 1, 24))  # 6 weeks
    assert _kinds(plan) == ["build", "build", "deload", "build", "build", "taper"]
    assert [w.volume_factor for w in plan.weeks[:5]] == [1.0, 1.05, 0.7, 1.05, 1.1]


def test_race_before_start_is_rejected() -> None:
    with pytest.raises(ValueError, match="before"):
        periodize("10k", START, date(2026, 12, 13))


@pytest.mark.parametrize("goal", ["general_fitness"])
def test_non_race_goal_rejects_a_date(goal: Goal) -> None:
    with pytest.raises(ValueError, match="race date"):
        periodize(goal, START, date(2027, 4, 18))


def test_a_six_week_leading_run_gets_a_deload_in_week_four() -> None:
    plan = periodize("hyrox", date(2026, 11, 30), date(2027, 5, 9))
    assert len(plan.weeks) == 23
    assert _kinds(plan)[:8] == ["build"] * 3 + ["deload"] + ["build"] * 2 + ["deload", "build"]
    assert [week.volume_factor for week in plan.weeks[:6]] == [1.0, 1.05, 1.1, 0.7, 1.05, 1.1]


def test_a_four_week_leading_run_is_calibration_plus_one_block() -> None:
    plan = periodize("10k", START, date(2027, 4, 11))
    assert len(plan.weeks) == 17
    assert _kinds(plan)[:5] == ["build"] * 4 + ["deload"]
    assert [week.volume_factor for week in plan.weeks[:4]] == [1.0, 1.0, 1.05, 1.1]


def _build_runs_after_calibration(kinds: list[str]) -> list[int]:
    runs, streak = [], 0
    for kind in kinds[1:]:
        streak = streak + 1 if kind == "build" else 0
        runs.append(streak)
    return runs


def _rises(plan) -> list[float]:
    rises, reference = [], None
    for week in plan.weeks:
        if week.kind != "build":
            continue
        if reference is not None:
            rises.append(week.volume_factor / reference - 1)
        reference = week.volume_factor
    return rises


@pytest.mark.parametrize("goal", ["5k", "10k", "half", "marathon", "hyrox"])
@pytest.mark.parametrize("weeks", range(1, 41))
def test_no_long_build_run_and_no_steep_week(goal: Goal, weeks: int) -> None:
    race = date.fromordinal(START.toordinal() + weeks * 7 - 1)
    plan = periodize(goal, START, race)
    assert len(plan.weeks) == weeks
    assert max(_build_runs_after_calibration(_kinds(plan)), default=0) <= 3
    assert max(_rises(plan), default=0.0) <= 0.1 + 1e-9
    assert plan.weeks[-1].kind == "taper"
