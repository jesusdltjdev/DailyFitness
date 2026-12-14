"""Property tests of the periodization skeleton (ADR-012).

| Property | Input | Expected |
|---|---|---|
| deload cadence | any goal and lead | every 4th week counted back is deload or taper |
| taper | race goals | 1 week (5K/10K) or 2 weeks, last week contains the race date |
| load ceiling | any lead | no week rises more than +10 % over the last loading week |
| short notice | lead under the goal minimum | `short_lead` flag, never an error |
| determinism | same input twice | equal skeleton |
"""

from datetime import date, timedelta

from hypothesis import example, given
from hypothesis import strategies as st

from app.domain.periodization import (
    BLOCK_WEEKS,
    MIN_LEAD_WEEKS,
    TAPER_WEEKS,
    Goal,
    periodize,
)

RACE_GOALS = sorted(TAPER_WEEKS)
mondays = st.dates(min_value=date(2026, 1, 5), max_value=date(2030, 12, 31)).map(
    lambda d: d - timedelta(days=d.weekday())
)
race_goals = st.sampled_from(RACE_GOALS)
leads_days = st.integers(min_value=0, max_value=400)


def _plan(goal: Goal, start: date, lead_days: int):
    return periodize(goal, start, start + timedelta(days=lead_days))


@given(race_goals, mondays, leads_days)
def test_every_fourth_week_counted_back_from_the_race_is_deload_or_taper(goal, start, lead):
    plan = _plan(goal, start, lead)
    total = len(plan.weeks)
    for back in range(0, total, BLOCK_WEEKS):
        week = plan.weeks[total - 1 - back]
        full_block_before = total - 1 - back >= BLOCK_WEEKS - 1
        if back == 0 or full_block_before:
            assert week.kind in {"deload", "taper"}


@given(race_goals, mondays, leads_days)
def test_taper_length_and_race_week(goal, start, lead):
    plan = _plan(goal, start, lead)
    tapers = [week for week in plan.weeks if week.kind == "taper"]
    assert len(tapers) == min(TAPER_WEEKS[goal], len(plan.weeks))
    assert len(tapers) in (1, 2)
    assert plan.weeks[-1].kind == "taper"
    last = plan.weeks[-1]
    assert last.start <= plan.race_date < last.start + timedelta(weeks=1)
    assert all(week.kind == "taper" for week in plan.weeks[-len(tapers) :])


@given(race_goals, mondays, leads_days)
def test_no_week_rises_more_than_ten_percent_over_the_last_loading_week(goal, start, lead):
    weeks = _plan(goal, start, lead).weeks
    last_loading = None
    for week in weeks:
        if week.kind == "build":
            if last_loading is not None and week.index > 1:
                assert week.volume_factor <= last_loading * 1.1 + 1e-9
            last_loading = week.volume_factor
        elif week.kind == "taper":
            assert week.volume_factor < 1.0


@given(race_goals, mondays, leads_days)
def test_short_lead_is_a_flag_not_an_impossible_plan(goal, start, lead):
    plan = _plan(goal, start, lead)
    assert plan.short_lead == (len(plan.weeks) < MIN_LEAD_WEEKS[goal])
    assert plan.weeks
    assert all(0.0 < week.volume_factor <= 1.1 for week in plan.weeks)
    assert [week.index for week in plan.weeks] == list(range(len(plan.weeks)))


@given(st.sampled_from([*RACE_GOALS, "general_fitness"]), mondays, st.none() | leads_days)
def test_determinism(goal, start, lead):
    race = None if lead is None or goal == "general_fitness" else start + timedelta(days=lead)
    assert periodize(goal, start, race) == periodize(goal, start, race)


@given(mondays)
@example(date(2026, 12, 14))
def test_rolling_block_without_race_is_three_builds_and_a_deload(start):
    plan = periodize("general_fitness", start)
    assert [week.kind for week in plan.weeks] == ["build"] * 3 + ["deload"]
    assert not plan.short_lead
