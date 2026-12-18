"""Properties of plan rules, replacement, daily decision and safety guardrails."""

from dataclasses import replace

from hypothesis import assume, given
from hypothesis import strategies as st
from props_common import PROFILE, answers_for

from app.agent.session_plans import session_limit_s
from app.domain.cold_start_plan import RACE_FOCUSES, DayKind, week_slots
from app.domain.daily_decision import Decision, decide_daily
from app.domain.hrv_recovery import compute_hrv_recovery
from app.domain.models import HRVMetricType, NutritionProfileInput, SafetyFlag, Sex
from app.domain.nutrition_engine import compute_dynamic_nutrition
from app.domain.plan_rules import (
    HARD_KINDS,
    PLAN_DAYS,
    PLAN_KINDS,
    RUN_DAY_KINDS,
    PlanLimits,
    blocked_kinds_today,
    drop_hard_days,
    spacing_violations,
)
from app.domain.replacement import WeekSession, replace_missed
from app.domain.safety_guardrails import (
    P0_FLAGS,
    ZONE_ORDER,
    decision_for_flags,
    evaluate_safety_guardrails,
)
from app.domain.training_load import compute_hybrid_load

kinds_28 = st.lists(st.sampled_from(sorted(PLAN_KINDS)), min_size=PLAN_DAYS, max_size=PLAN_DAYS)
flag_sets = st.sets(st.sampled_from(list(SafetyFlag)))


def _no_hard_hard(kinds):
    return not any(
        kinds[i] in HARD_KINDS and kinds[i + 1] in HARD_KINDS for i in range(len(kinds) - 1)
    )


@PROFILE
@given(kinds_28)
def test_repair_leaves_no_two_hard_days_in_a_row(kinds):
    free = [False] * PLAN_DAYS
    repaired = drop_hard_days(kinds, free)
    assert _no_hard_hard(repaired)
    assert repaired == drop_hard_days(kinds, free)
    assert not [m for m in spacing_violations(repaired, free) if m.startswith("HARD_DAYS")]


@PROFILE
@given(kinds_28, st.lists(st.booleans(), min_size=PLAN_DAYS, max_size=PLAN_DAYS))
def test_repair_never_changes_a_fixed_day(kinds, fixed):
    repaired = drop_hard_days(kinds, fixed)
    assert all(r == k for r, k, f in zip(repaired, kinds, fixed, strict=True) if f)


@PROFILE
@given(
    kinds_28, flag_sets, st.integers(0, PLAN_DAYS - 1), st.sampled_from(["Z1", "Z2", "Z3", "Z5"])
)
def test_blocked_kinds_today_are_respected(kinds, flags, today, zone):
    safety = replace(decision_for_flags(tuple(sorted(flags))), max_allowed_zone=zone)
    blocked = blocked_kinds_today(safety)
    limits = PlanLimits(today=today, today_blocked=blocked)
    free = [False] * PLAN_DAYS
    repaired = drop_hard_days(kinds, free, limits=limits)
    assert repaired[today] not in blocked
    if P0_FLAGS & flags:
        assert blocked == PLAN_KINDS - {"rest"}


@PROFILE
@given(answers_for(), st.integers(0, 2))
def test_long_run_lands_on_the_chosen_day(answers, quality):
    assume(answers.focus in RACE_FOCUSES and answers.long_run_day is not None)
    slots = week_slots(answers, quality)
    long_days = [day for day, (kind, _) in slots.items() if kind is DayKind.LONG_RUN]
    assert len(long_days) <= 1
    if long_days:
        assert long_days == [list(type(answers.long_run_day)).index(answers.long_run_day)]


@st.composite
def week_and_missed(draw):
    days = draw(st.lists(st.integers(0, 6), unique=True, min_size=1))
    kinds = sorted(PLAN_KINDS)
    sessions = [
        WeekSession(d, draw(st.sampled_from(kinds)), float(draw(st.integers(10, 120))))
        for d in days
    ]
    runs = [s for s in sessions if s.kind in RUN_DAY_KINDS]
    assume(runs)
    return sessions, draw(st.sampled_from(runs)).day


@PROFILE
@given(week_and_missed(), st.sets(st.integers(0, 6)), st.sets(st.integers(0, 6)), st.floats(0, 600))
def test_replacement_leaves_gym_alone_and_respects_the_volume_cap(week, available, vetoed, cap):
    sessions, missed_day = week
    result = replace_missed(sessions, missed_day, available, vetoed, cap)
    gym_before = sorted((s.day, s.minutes) for s in sessions if s.kind == "strength")
    gym_after = sorted((s.day, s.minutes) for s in result.sessions if s.kind == "strength")
    assert gym_before == gym_after
    assert all(s.day not in vetoed for s in result.sessions if s.day == result.new_day)
    others_run = sum(s.minutes for s in sessions if s.kind in RUN_DAY_KINDS and s.day != missed_day)
    missed = next(s for s in sessions if s.day == missed_day)
    if result.action == "moved":
        assert others_run + missed.minutes <= cap
    if others_run + missed.minutes > cap:
        assert result.action == "dropped" and result.reason == "volume_cap"


@PROFILE
@given(st.sampled_from(sorted(PLAN_KINDS)), flag_sets.filter(lambda f: bool(P0_FLAGS & f)))
def test_a_p0_flag_always_ends_in_rest(saved, flags):
    safety = decision_for_flags(tuple(sorted(flags)))
    result = decide_daily(saved_kind=saved, safety=safety, decision=Decision.ACCEPT)
    assert result.proposed_kind == "rest"
    assert not result.stored_plan_changed
    assert result == decide_daily(saved_kind=saved, safety=safety, decision=Decision.ACCEPT)


def _neutral():
    hrv = compute_hrv_recovery(
        hrv_metric_type=HRVMetricType.RMSSD,
        series_metric_types=(),
        hrv_ms_history=(60.0,) * 14,
        hr_rest_today=50.0,
        hr_rest_baseline=50.0,
        sleep_hours_last_7d=(8.0,) * 7,
    )
    load = compute_hybrid_load(
        daily_systemic_loads=(300.0, 0.0) * 7,
        today_zone_minutes={1: 0.0, 2: 0.0, 3: 0.0, 4: 0.0, 5: 0.0},
        today_running_srpe=0.0,
        today_strength_srpe=0.0,
        strength_loads_last_7d=(),
        has_leg_strength_24h=False,
        has_high_or_long_run_24h=False,
    )
    nutrition = compute_dynamic_nutrition(
        NutritionProfileInput(30, Sex.MALE, 75.0, 178.0, 1.25, 0.0, 0.0, 0.0, 2, "rest")
    )
    return hrv, load, nutrition


HRV, LOAD, NUTRITION = _neutral()
HRV_ORDER = ["optimal", "suppressed_moderate", "suppressed_critical"]


@st.composite
def readiness(draw):
    return {
        "sleep": draw(st.sampled_from([3.0, 4.5, 5.0, 6.5, 8.0])),
        "rhr": draw(st.sampled_from([0.0, 3.0, 5.0, 8.0, 10.0, 12.0, 15.0])),
        "hrv": draw(st.sampled_from(HRV_ORDER)),
        "acwr": draw(st.sampled_from([0.8, 1.0, 1.3, 1.4, 1.6, 2.0])),
        "rpe": draw(st.integers(1, 10)),
        "rating": draw(st.integers(1, 5)),
        "monotony": draw(st.sampled_from([1.0, 2.0, 2.5])),
    }


def _decide(r):
    hrv = replace(HRV, hrv_status=r["hrv"], rhr_delta_bpm=r["rhr"])
    load = replace(LOAD, acwr=r["acwr"], monotony_7d=r["monotony"])
    return evaluate_safety_guardrails(
        history_days=14,
        hrv=hrv,
        load=load,
        running_eff=None,
        nutrition=NUTRITION,
        sleep_hours_today=r["sleep"],
        sleep_3d_avg=r["sleep"],
        last_session_rpe=r["rpe"],
        post_session_rating=r["rating"],
    )


@PROFILE
@given(readiness(), readiness())
def test_worse_inputs_never_loosen_the_safety_decision(a, b):
    worse = {
        "sleep": min(a["sleep"], b["sleep"]),
        "rhr": max(a["rhr"], b["rhr"]),
        "hrv": max(a["hrv"], b["hrv"], key=HRV_ORDER.index),
        "acwr": max(a["acwr"], b["acwr"]),
        "rpe": max(a["rpe"], b["rpe"]),
        "rating": min(a["rating"], b["rating"]),
        "monotony": max(a["monotony"], b["monotony"]),
    }
    better, bad = _decide(a), _decide(worse)
    assert ZONE_ORDER.index(bad.max_allowed_zone) <= ZONE_ORDER.index(better.max_allowed_zone)
    assert bad.max_allowed_rpe <= better.max_allowed_rpe
    # Volume (audit O-2): the session time the coach may serve never grows with worse inputs.
    for planned_s in (600, 1500, 2700, 4500, 9000):
        assert session_limit_s(planned_s, bad) <= session_limit_s(planned_s, better)
    assert bad == _decide(worse)
