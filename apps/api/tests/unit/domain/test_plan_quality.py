"""Plan-quality metric on deterministic fixtures (demo snapshots, ADR-012).

| Case | Input | Expected |
|---|---|---|
| clean month | 100/105/110/70 min, deload in week 4 | passed, max rise 5 % |
| steep week | 100/120/... | rise 20 %, first steep week 2 |
| back from a deload | 100/105/70/110 | week 4 compared with week 2 (+4.8 %) |
| no or shallow deload | no recovery week, or 90 % of the last load | deload missing |
| race inside the plan | race week at 50 or 100 of a 110 peak | taper present / missing |
| race after the plan | race 2 months later | taper not required |
| hard days | two planned hard days in a row; history pairs | failure; history not counted |
| long run day | Sunday chosen, one Sunday easy | one failure |
| quality days | quality and interval runs in weeks 2-3 | 0/1/2/0 per week |
| gym days | strength and double days in weeks 1-2 | 2/1/0/0 per week |
"""

from dataclasses import replace
from datetime import date, timedelta

import pytest

from app.domain.plan_quality import (
    PlanQuality,
    QualityDay,
    assess_plan,
    first_steep_week,
    weekly_gym_days,
    weekly_quality_days,
    weekly_rises,
    weekly_run_minutes,
)

MONDAY = date(2026, 11, 30)
SUNDAY = 6
REST = QualityDay("rest", False, 0.0, False)
LOADING = [False, False, False, True]


def month(minutes: list[float]) -> list[QualityDay]:
    """Every week's running in its Sunday long run, rest on the other days."""
    days = []
    for volume in minutes:
        days += [REST] * 6 + [QualityDay("long_run", True, volume, False)]
    return days


def assess(
    days: list[QualityDay],
    recovery: list[bool] = LOADING,
    race_date: date | None = None,
    long_run_weekday: int | None = SUNDAY,
) -> PlanQuality:
    return assess_plan(
        days,
        start=MONDAY,
        recovery_weeks=recovery,
        race_date=race_date,
        long_run_weekday=long_run_weekday,
    )


def test_a_clean_month_passes_every_check() -> None:
    quality = assess(month([100, 105, 110, 70]))

    assert quality.weekly_run_minutes == (100, 105, 110, 70)
    assert quality.max_increase_pct == 5.0 and quality.volume_ok
    assert quality.deload_present and not quality.taper_required
    assert (quality.rules_passed, quality.rules_checked) == (31, 31)  # 27 pairs + 4 Sundays
    assert quality.rules_pass_rate == 1.0 and quality.passed


def test_a_week_above_ten_percent_fails_the_volume_check() -> None:
    quality = assess(month([100, 120, 125, 70]))

    assert quality.max_increase_pct == 20.0 and not quality.volume_ok and not quality.passed
    assert first_steep_week(quality.weekly_run_minutes, LOADING) == 1


def test_the_week_after_a_deload_is_compared_with_the_last_loading_week() -> None:
    minutes = [100.0, 105.0, 70.0, 110.0]
    recovery = [False, False, True, False]

    assert weekly_rises(minutes, recovery) == {1: 5.0, 3: 4.8}
    assert first_steep_week(minutes, recovery) is None
    assert assess(month(minutes), recovery).deload_present


@pytest.mark.parametrize(
    ("minutes", "recovery"),
    [
        ([100, 100, 100, 100], [False] * 4),  # no deload week at all
        ([100, 100, 100, 90], LOADING),  # a deload that cuts too little
    ],
)
def test_a_missing_or_shallow_deload_is_reported(
    minutes: list[float], recovery: list[bool]
) -> None:
    quality = assess(month(minutes), recovery)

    assert not quality.deload_present and not quality.passed


@pytest.mark.parametrize(("race_week_minutes", "present"), [(50.0, True), (100.0, False)])
def test_a_race_inside_the_plan_needs_a_taper(race_week_minutes: float, present: bool) -> None:
    race = MONDAY + timedelta(days=27)
    quality = assess(month([100, 105, 110, race_week_minutes]), race_date=race)

    assert quality.taper_required and quality.taper_present is present


def test_a_race_after_the_plan_needs_no_taper() -> None:
    quality = assess(month([100, 105, 110, 70]), race_date=MONDAY + timedelta(days=60))

    assert not quality.taper_required and quality.passed


def test_two_planned_hard_days_in_a_row_fail_and_history_pairs_are_not_counted() -> None:
    days = month([100, 105, 110, 70])
    days[7] = QualityDay("quality_run", True, 0.0, False)  # Monday after a Sunday long run
    days[0] = replace(days[0], from_history=True)
    days[1] = QualityDay("quality_run", True, 0.0, True)
    days[2] = QualityDay("quality_run", True, 0.0, True)  # history next to history: no check

    quality = assess(days)

    assert quality.failures == ("HARD_DAYS_IN_A_ROW: week 1 sunday and week 2 monday",)
    assert quality.rules_checked == 29  # 27 pairs - 2 history pairs + 4 Sundays
    assert quality.rules_pass_rate == pytest.approx(28 / 29)


def test_a_long_run_away_from_the_chosen_day_fails_once() -> None:
    days = month([100, 105, 110, 70])
    days[13] = QualityDay("easy_run", False, 105.0, False)

    quality = assess(days)

    assert quality.failures == ("LONG_RUN_DAY: week 2 sunday is easy_run",)
    assert assess(days, long_run_weekday=None).failures == ()


def test_weekly_minutes_add_up_each_seven_days() -> None:
    days = [QualityDay("easy_run", False, 10.0, False)] * 28

    assert weekly_run_minutes(days) == (70.0, 70.0, 70.0, 70.0)


def test_only_a_full_month_is_assessed() -> None:
    with pytest.raises(ValueError, match="28 days"):
        assess(month([100, 100, 100]))
    with pytest.raises(ValueError, match="28 days"):
        assess(month([100, 100, 100, 70]), recovery=[False, True])


def test_a_month_of_history_only_checks_nothing() -> None:
    days = [replace(day, from_history=True) for day in month([100, 105, 110, 70])]

    quality = assess(days)

    assert quality.rules_checked == 0 and quality.rules_pass_rate == 1.0


def test_quality_days_are_counted_per_week() -> None:
    days = month([100.0, 105.0, 110.0, 70.0])
    days[8] = QualityDay("quality_run", True, 40.0, False)
    days[15] = QualityDay("interval_run", True, 40.0, True)
    days[17] = QualityDay("quality_run", True, 40.0, False)

    assert weekly_quality_days(days) == (0, 1, 2, 0)
    quality = assess_plan(
        days, start=MONDAY, recovery_weeks=LOADING, race_date=None, long_run_weekday=None
    )
    assert quality.weekly_quality_days == (0, 1, 2, 0)


def test_gym_days_are_counted_per_week() -> None:
    days = month([100.0, 105.0, 110.0, 70.0])
    days[0] = QualityDay("strength", False, 0.0, True)
    days[1] = QualityDay("strength", False, 0.0, False)
    days[9] = QualityDay("double_run_strength", False, 30.0, False)

    assert weekly_gym_days(days) == (2, 1, 0, 0)
    quality = assess_plan(
        days, start=MONDAY, recovery_weeks=LOADING, race_date=None, long_run_weekday=None
    )
    assert quality.weekly_gym_days == (2, 1, 0, 0)
