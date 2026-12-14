"""Property tests of the cold-start plan, the replacement and the daily decision.

| Property | Input | Expected |
|---|---|---|
| beginner spacing | any closed answers, level beginner | no two hard days in a row |
| replacement | any week, missed run | moved to a free, allowed later day |
| safety monotonic | flags superset of other flags | proposed kind never harder |
| determinism | same input twice | equal result |
| closed vocabulary | any plan | only enum values and numbers, no free text |
"""

from dataclasses import asdict
from datetime import date, timedelta
from enum import Enum

from hypothesis import assume, given
from hypothesis import strategies as st

from app.domain.cold_start_plan import (
    HARD_RUNS,
    HEAVY_ROUTINES,
    RACE_FOCUSES,
    ColdStartAnswers,
    DayKind,
    Focus,
    Weekday,
    WeeklyVolume,
    build_cold_start_plan,
    week_slots,
)
from app.domain.daily_decision import Decision, decide_daily
from app.domain.models import SafetyFlag
from app.domain.periodization import MIN_LEAD_WEEKS, TAPER_WEEKS
from app.domain.plan_rules import HARD_KINDS, PLAN_KINDS, RUN_DAY_KINDS, WEEK_DAYS
from app.domain.replacement import WeekSession, replace_missed
from app.domain.safety_guardrails import decision_for_flags

TODAYS = st.dates(min_value=date(2026, 1, 1), max_value=date(2030, 12, 31))
LEVELS = st.sampled_from(["beginner", "intermediate", "experienced"])
RACE_GOALS = st.sampled_from(sorted(TAPER_WEEKS))


@st.composite
def answers_strategy(draw, level=LEVELS, today=TODAYS):
    focus = draw(st.sampled_from(list(Focus)))
    days = draw(st.frozensets(st.sampled_from(list(Weekday)), min_size=1))
    racing = focus in RACE_FOCUSES
    goal = draw(RACE_GOALS) if racing else "general_fitness"
    race_date = None
    if racing and draw(st.booleans()):
        race_date = draw(today) + timedelta(days=draw(st.integers(0, 300)))
    return ColdStartAnswers(
        focus=focus,
        goal=goal,
        race_date=race_date,
        available_days=days,
        long_run_day=draw(st.sampled_from(sorted(days))) if racing else None,
        gym=draw(st.booleans()),
        level=draw(level),
        weekly_volume=draw(st.sampled_from(list(WeeklyVolume))),
    )


@st.composite
def plan_inputs(draw, level=LEVELS):
    today = draw(TODAYS)
    answers = draw(answers_strategy(level=level, today=st.just(today)))
    return answers, today


def _hard(slot) -> bool:
    kind, routine = slot
    return kind in HARD_RUNS or routine in HEAVY_ROUTINES


@given(answers_strategy(level=st.just("beginner")), st.integers(-1, 6))
def test_beginner_week_never_has_hard_days_in_a_row(answers, soft):
    template = week_slots(answers, 1, soft if soft >= 0 else None)
    for day in range(WEEK_DAYS):
        nxt = (day + 1) % WEEK_DAYS
        assert not (
            day in template and nxt in template and _hard(template[day]) and _hard(template[nxt])
        )


@given(plan_inputs())
def test_plan_is_deterministic_and_has_seven_days_from_today(inputs):
    answers, today = inputs
    first = build_cold_start_plan(answers, today)
    assert first == build_cold_start_plan(answers, today)
    assert [d.day for d in first.days] == [today + timedelta(days=i) for i in range(7)]
    assert first.days[0].kind not in {DayKind.QUALITY_RUN, DayKind.LONG_RUN}


@given(plan_inputs())
def test_plan_days_only_use_available_weekdays_and_rest_otherwise(inputs):
    answers, today = inputs
    for day in build_cold_start_plan(answers, today).days[1:]:
        if day.weekday not in answers.available_days:
            assert day.kind is DayKind.REST


@given(plan_inputs())
def test_short_notice_is_a_notice_never_an_error(inputs):
    answers, today = inputs
    plan = build_cold_start_plan(answers, today)
    if answers.race_date is not None:
        weeks = (answers.race_date - today).days // 7 + 1
        flagged = any(n.value == "short_lead" for n in plan.notices)
        assert flagged == (weeks < MIN_LEAD_WEEKS[answers.goal])
    assert all(week.volume_factor > 0 for week in plan.weeks)


# Plain-string Literal fields of the plan: goals and HR zones.
LITERALS = frozenset({*TAPER_WEEKS, "general_fitness", "Z1", "Z2", "Z3", "Z4", "Z5"})


def _closed(value) -> bool:
    if isinstance(value, dict):
        return all(_closed(v) for v in value.values())  # keys are dataclass fields
    if isinstance(value, (tuple, list, frozenset, set)):
        return all(_closed(v) for v in value)
    if isinstance(value, str):
        return isinstance(value, Enum) or value in LITERALS
    return True


@given(plan_inputs())
def test_plan_has_no_free_text(inputs):
    answers, today = inputs
    assert _closed(asdict(build_cold_start_plan(answers, today)))


@st.composite
def weeks_and_missed(draw):
    days = draw(st.lists(st.integers(0, 6), unique=True, min_size=1))
    kinds = sorted(PLAN_KINDS)
    sessions = [
        WeekSession(d, draw(st.sampled_from(kinds)), float(draw(st.integers(10, 120))))
        for d in days
    ]
    runs = [s for s in sessions if s.kind in RUN_DAY_KINDS]
    assume(runs)
    return sessions, draw(st.sampled_from(runs)).day


@given(
    weeks_and_missed(),
    st.sets(st.integers(0, 6)),
    st.sets(st.integers(0, 6)),
    st.floats(0, 600),
)
def test_replacement_respects_availability_vetoes_and_hard_spacing(week, available, vetoed, cap):
    sessions, missed_day = week
    result = replace_missed(sessions, missed_day, available, vetoed, cap)
    assert result == replace_missed(sessions, missed_day, available, vetoed, cap)
    others = {s.day: s for s in sessions if s.day != missed_day}
    assert all(others[s.day] == s for s in result.sessions if s.day in others)
    if result.action == "dropped":
        assert result.new_day is None and result.reason is not None
        assert len(result.sessions) == len(sessions) - 1
        return
    day = result.new_day
    assert day > missed_day
    assert day in available and day not in vetoed and day not in others
    assert len(result.sessions) == len(sessions)
    moved = next(s for s in result.sessions if s.day == day)
    if moved.kind in HARD_KINDS:
        assert not any(
            (n := others.get(day + step)) is not None and n.kind in HARD_KINDS for step in (-1, 1)
        )


RANK = {"rest": 0, "easy_run": 1}


def _rank(kind: str) -> int:
    return RANK.get(kind, 2)


@given(
    st.sampled_from(sorted(PLAN_KINDS)),
    st.sets(st.sampled_from(list(SafetyFlag))),
    st.sets(st.sampled_from(list(SafetyFlag))),
)
def test_worse_readiness_never_yields_a_harder_suggestion(saved, flags, extra):
    better = decision_for_flags(tuple(sorted(flags)))
    worse = decision_for_flags(tuple(sorted(flags | extra)))
    a = decide_daily(saved_kind=saved, safety=better, decision=Decision.ACCEPT)
    b = decide_daily(saved_kind=saved, safety=worse, decision=Decision.ACCEPT)
    assert _rank(b.proposed_kind) <= _rank(a.proposed_kind)
    assert _rank(a.proposed_kind) <= _rank(saved) or a.proposed_kind == saved
    assert a == decide_daily(saved_kind=saved, safety=better, decision=Decision.ACCEPT)


@given(answers_strategy(), st.integers(0, 2))
def test_a_gym_user_with_two_or_more_days_keeps_a_gym_session_every_week(answers, quality):
    if answers.gym and len(answers.available_days) >= 2:
        slots = week_slots(answers, quality)
        assert any(kind is DayKind.STRENGTH for kind, _ in slots.values())
