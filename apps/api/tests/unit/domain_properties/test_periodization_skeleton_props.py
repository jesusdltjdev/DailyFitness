"""Properties of periodization, weekly advance and the 4-week skeleton."""

from datetime import date, timedelta

import pytest
from hypothesis import given
from hypothesis import strategies as st
from props_common import LEVELS, PROFILE, RACE_GOALS, answers_for, mondays

from app.domain.periodization import (
    BLOCK_WEEKS,
    BUILD_FACTORS,
    MIN_LEAD_WEEKS,
    SHORT_LEAD_MAX_FACTOR,
    TAPER_WEEKS,
    periodize,
)
from app.domain.plan_rules import HARD_KINDS, PLAN_KINDS, PLAN_WEEKS
from app.domain.plan_skeleton import build_plan_skeleton
from app.domain.weekly_advance import (
    AdvanceInput,
    FinishedWeek,
    WeekOutline,
    advance_plan,
)

leads = st.integers(min_value=0, max_value=400)


@PROFILE
@given(RACE_GOALS, mondays, leads)
def test_blocks_sum_to_the_weeks_between_start_and_race(goal, start, lead):
    plan = periodize(goal, start, start + timedelta(days=lead))
    assert len(plan.weeks) == lead // 7 + 1
    kinds = [week.kind for week in plan.weeks]
    assert kinds.count("build") + kinds.count("deload") + kinds.count("taper") == len(kinds)
    assert [w.start for w in plan.weeks] == [start + timedelta(weeks=i) for i in range(len(kinds))]


@PROFILE
@given(RACE_GOALS, mondays, leads)
def test_deload_and_taper_positions(goal, start, lead):
    kinds = [w.kind for w in periodize(goal, start, start + timedelta(days=lead)).weeks]
    assert kinds[-1] == "taper"
    assert "deload" not in kinds[-1:]
    for index, kind in enumerate(kinds):
        if kind == "deload":
            assert index > 0 and kinds[index - 1] == "build"
        if kind == "taper":
            assert all(k == "taper" for k in kinds[index:])
    run = 0
    for kind in kinds[1:]:  # the first (calibration) week may open a longer run
        run = run + 1 if kind == "build" else 0
        assert run <= BLOCK_WEEKS - 1


@PROFILE
@given(RACE_GOALS, mondays, st.integers(0, 140))
def test_short_notice_never_exceeds_ten_percent(goal, start, lead):
    plan = periodize(goal, start, start + timedelta(days=lead))
    if len(plan.weeks) < MIN_LEAD_WEEKS[goal]:
        assert plan.short_lead
        assert all(w.volume_factor <= SHORT_LEAD_MAX_FACTOR + 1e-9 for w in plan.weeks)
        assert all(w.volume_factor <= max(BUILD_FACTORS) for w in plan.weeks if w.kind == "build")


@PROFILE
@given(RACE_GOALS, mondays, leads)
def test_periodize_is_deterministic(goal, start, lead):
    race = start + timedelta(days=lead)
    assert periodize(goal, start, race) == periodize(goal, start, race)


@st.composite
def skeleton_inputs(draw):
    start = draw(mondays)
    race = start + timedelta(days=draw(st.integers(21, 250))) if draw(st.booleans()) else None
    answers = draw(answers_for(race_date=race))
    today = start + timedelta(days=draw(st.integers(0, 6)))
    return answers, start, today, draw(st.sampled_from([0.7, 0.8, 0.9, 1.0, 1.05, 1.1]))


@PROFILE
@given(skeleton_inputs())
def test_skeleton_shape_ceiling_and_hard_spacing(inputs):
    answers, start, today, ceiling = inputs
    skeleton = build_plan_skeleton(answers, start, today, ceiling)
    assert len(skeleton.weeks) == PLAN_WEEKS
    for week in skeleton.weeks:
        assert len(week.kinds) == 7 and set(week.kinds) <= PLAN_KINDS
        assert 0 < week.volume_factor <= ceiling
        if answers.level == "beginner":
            for day in range(6):
                assert not (week.kinds[day] in HARD_KINDS and week.kinds[day + 1] in HARD_KINDS)
    assert skeleton == build_plan_skeleton(answers, start, today, ceiling)


@st.composite
def advance_inputs(draw):
    start = draw(mondays)
    goal = draw(st.sampled_from([*sorted(TAPER_WEEKS), "general_fitness"]))
    race = None
    if goal != "general_fitness" and draw(st.booleans()):
        race = start + timedelta(days=draw(st.integers(0, 300)))
    kinds = st.sampled_from(["build", "deload", "taper"])
    factors = st.sampled_from([0.5, 0.7, 0.75, 1.0, 1.05, 1.1])
    outline = tuple(
        WeekOutline(start + timedelta(weeks=i), draw(kinds), draw(factors)) for i in range(4)
    )
    planned = draw(st.integers(0, 7))
    finished = FinishedWeek(
        draw(kinds),
        draw(factors),
        planned,
        draw(st.integers(0, 7)),
        draw(st.integers(0, 5)),
    )
    return AdvanceInput(
        goal=goal,
        race_date=race,
        level=draw(LEVELS),
        acwr_status=draw(
            st.sampled_from(["underloaded", "optimal", "caution", "spike", "cold_start"])
        ),
        finished=finished,
        outline=outline,
        weekly_load_au=tuple(draw(st.lists(st.sampled_from([0.0, 100.0, 300.0]), max_size=14))),
    )


@PROFILE
@given(advance_inputs())
def test_weekly_advance_bounds(plan):
    result = advance_plan(plan)
    week = result.next_week
    assert result == advance_plan(plan)
    assert 0 < week.volume_factor <= 1.1 + 1e-9
    assert len(result.outline) <= 4
    if plan.finished.consecutive_build_weeks >= 3 and plan.outline[0].kind == "build":
        assert week.kind == "deload" and week.volume_factor == 0.7
    finished = plan.finished
    unfulfilled = finished.sessions_planned and (
        finished.sessions_done / finished.sessions_planned < 0.5
    )
    if unfulfilled and week.kind != "deload":
        assert week.volume_factor <= finished.volume_factor + 0.005
    if week.kind == "build" and finished.kind == "build":
        assert week.volume_factor <= finished.volume_factor * 1.1 + 0.005


def test_race_in_the_past_is_rejected():
    start = date(2026, 1, 5)
    plan = AdvanceInput(
        "5k",
        start - timedelta(days=1),
        "beginner",
        "optimal",
        FinishedWeek("build", 1.0, 3, 3, 1),
        (WeekOutline(start, "build", 1.0),),
        (),
    )
    with pytest.raises(ValueError):
        advance_plan(plan)
