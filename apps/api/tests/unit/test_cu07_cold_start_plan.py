"""CU-07 cold-start plan in the domain (roadmap A4 table) plus determinism."""

from dataclasses import replace
from datetime import date

import pytest

from app.domain.cold_start_plan import (
    HEAVY_ROUTINES,
    LIGHT_ROUTINE,
    ColdStartAnswers,
    ColdStartPlan,
    DayKind,
    Focus,
    GymRoutine,
    PlanNotice,
    Weekday,
    WeekFocus,
    WeeklyVolume,
    build_cold_start_plan,
)
from app.domain.models import SafetyDecision, SafetyFlag

MONDAY = date(2026, 12, 14)
W = Weekday

BEGINNER_5K = ColdStartAnswers(
    focus=Focus.RUN,
    goal="5k",
    race_date=None,
    available_days=frozenset({W.MONDAY, W.WEDNESDAY, W.SATURDAY}),
    long_run_day=W.SATURDAY,
    gym=False,
    level="beginner",
    weekly_volume=WeeklyVolume.UP_TO_10,
)
HYBRID = ColdStartAnswers(
    focus=Focus.HYBRID,
    goal="10k",
    race_date=None,
    available_days=frozenset({W.MONDAY, W.TUESDAY, W.THURSDAY, W.FRIDAY, W.SATURDAY}),
    long_run_day=W.SATURDAY,
    gym=True,
    level="intermediate",
    weekly_volume=WeeklyVolume.FROM_25_TO_40,
)


def _hard(day) -> bool:
    return day.kind in {DayKind.LONG_RUN, DayKind.QUALITY_RUN} or day.routine in HEAVY_ROUTINES


def _sessions(plan: ColdStartPlan) -> list:
    return [day for day in plan.days if day.kind is not DayKind.REST]


def _safety(*flags: SafetyFlag, zone: str = "Z5") -> SafetyDecision:
    return SafetyDecision(
        flags=flags,
        allow_z4_z5=zone == "Z5",
        max_allowed_zone=zone,  # type: ignore[arg-type]
        max_allowed_rpe=10,
        volume_reduction_pct=0,
        medical_referral_advisory=False,
    )


def test_beginner_5k_runs_only_zone_2_on_the_chosen_days() -> None:
    plan = build_cold_start_plan(BEGINNER_5K, MONDAY)
    runs = _sessions(plan)
    assert [day.weekday for day in runs] == [W.MONDAY, W.WEDNESDAY, W.SATURDAY]
    assert {day.zone for day in runs} == {"Z2"}
    assert next(day for day in runs if day.weekday is W.SATURDAY).kind is DayKind.LONG_RUN
    assert plan.days[0].kind is DayKind.EASY_RUN
    assert plan.gym_routines == ()
    assert plan.notices == ()


def test_intermediate_hybrid_takes_gym_from_one_block_without_hard_days_in_a_row() -> None:
    for offset in range(7):  # any start day of the week
        plan = build_cold_start_plan(HYBRID, date.fromordinal(MONDAY.toordinal() + offset))
        gym = [day for day in plan.days if day.kind is DayKind.STRENGTH]
        assert gym
        assert {day.routine for day in gym} <= set(plan.gym_routines)
        # The quality run makes one heavy day the light upper-body session: 2 gym days kept.
        assert plan.gym_routines == (GymRoutine.FULL_BODY_A, LIGHT_ROUTINE)
        assert len(gym) == 2
        assert {day.weekday for day in _sessions(plan)} <= HYBRID.available_days
        hard = [_hard(day) for day in plan.days]
        assert not any(a and b for a, b in zip(hard, hard[1:], strict=False))


def test_one_day_a_week_gives_one_session_and_the_few_days_notice() -> None:
    answers = replace(HYBRID, available_days=frozenset({W.SUNDAY}), long_run_day=W.SUNDAY)
    plan = build_cold_start_plan(answers, MONDAY)
    assert len(_sessions(plan)) == 1
    assert PlanNotice.FEW_DAYS in plan.notices


def test_outline_details_only_the_next_seven_days() -> None:
    plan = build_cold_start_plan(HYBRID, MONDAY)
    assert len(plan.days) == 7
    assert [day.day for day in plan.days] == [
        date.fromordinal(MONDAY.toordinal() + offset) for offset in range(7)
    ]
    assert [week.focus for week in plan.weeks] == [
        WeekFocus.CALIBRATION,
        WeekFocus.BUILD,
        WeekFocus.BUILD,
        WeekFocus.DELOAD,
    ]
    assert [week.block for week in plan.weeks] == [1, 1, 1, 1]
    assert plan.block_count == 1


@pytest.mark.parametrize(
    "flag", [SafetyFlag.SEVERE_BIOMETRIC_ANOMALY, SafetyFlag.VETO_Z4_Z5, SafetyFlag.OVERLOAD_SPIKE]
)
def test_p0_flag_today_makes_today_rest(flag: SafetyFlag) -> None:
    plan = build_cold_start_plan(HYBRID, MONDAY, _safety(flag))
    today = plan.days[0]
    assert today.kind is DayKind.REST
    assert today.routine is None and today.run_minutes == 0.0
    assert today.safety_adjusted
    assert PlanNotice.SAFETY_ADJUSTED_TODAY in plan.notices
    assert plan.days[1:] == build_cold_start_plan(HYBRID, MONDAY).days[1:]


def test_same_answers_give_the_same_plan() -> None:
    first = build_cold_start_plan(HYBRID, MONDAY)
    reordered = replace(HYBRID, available_days=frozenset(reversed(sorted(HYBRID.available_days))))
    assert build_cold_start_plan(reordered, MONDAY) == first
    assert build_cold_start_plan(HYBRID, MONDAY) == first


def test_day_one_is_soft_even_on_the_long_run_day() -> None:
    plan = build_cold_start_plan(BEGINNER_5K, date(2026, 12, 19))  # a Saturday
    assert plan.days[0].kind is DayKind.EASY_RUN
    assert plan.days[0].zone == "Z2"


def test_intermediate_gets_one_quality_day_away_from_hard_days() -> None:
    answers = replace(
        HYBRID,
        focus=Focus.RUN,
        gym=False,
        available_days=frozenset({W.MONDAY, W.WEDNESDAY, W.FRIDAY, W.SUNDAY}),
        long_run_day=W.SUNDAY,
    )
    plan = build_cold_start_plan(answers, MONDAY)
    quality = [day for day in plan.days if day.kind is DayKind.QUALITY_RUN]
    assert [day.weekday for day in quality] == [W.WEDNESDAY]
    assert quality[0].zone == "Z4"


def test_zone_ceiling_today_turns_quality_into_an_easy_run() -> None:
    answers = replace(
        HYBRID,
        focus=Focus.RUN,
        gym=False,
        available_days=frozenset({W.MONDAY, W.WEDNESDAY, W.FRIDAY, W.SUNDAY}),
        long_run_day=W.SUNDAY,
    )
    wednesday = date(2026, 12, 16)
    plan = build_cold_start_plan(answers, wednesday, _safety(SafetyFlag.MODULATE_TO_Z2, zone="Z2"))
    assert plan.days[0].kind is DayKind.EASY_RUN
    assert not plan.days[0].safety_adjusted


def test_no_gym_means_no_strength() -> None:
    plan = build_cold_start_plan(replace(HYBRID, gym=False), MONDAY)
    assert all(day.kind is not DayKind.STRENGTH for day in plan.days)


def test_weekend_only_runs_on_those_days_with_the_long_run_on_its_day() -> None:
    answers = replace(
        BEGINNER_5K,
        available_days=frozenset({W.SATURDAY, W.SUNDAY}),
        long_run_day=W.SUNDAY,
    )
    plan = build_cold_start_plan(answers, MONDAY)
    runs = _sessions(plan)
    assert [(day.weekday, day.kind) for day in runs] == [
        (W.SATURDAY, DayKind.EASY_RUN),
        (W.SUNDAY, DayKind.LONG_RUN),
    ]


def test_muscle_focus_uses_upper_lower_from_four_gym_days() -> None:
    answers = ColdStartAnswers(
        focus=Focus.MUSCLE,
        goal="general_fitness",
        race_date=None,
        available_days=frozenset({W.MONDAY, W.TUESDAY, W.THURSDAY, W.FRIDAY, W.SATURDAY}),
        long_run_day=None,
        gym=True,
        level="intermediate",
        weekly_volume=WeeklyVolume.FROM_10_TO_25,
    )
    plan = build_cold_start_plan(answers, MONDAY)
    gym = [day for day in plan.days if day.kind is DayKind.STRENGTH]
    assert plan.gym_routines == (GymRoutine.UPPER, GymRoutine.LOWER)
    assert {day.routine for day in gym} <= {GymRoutine.UPPER, GymRoutine.LOWER}
    assert all(day.kind is not DayKind.LONG_RUN for day in plan.days)
    hard = [_hard(day) for day in plan.days]
    assert not any(a and b for a, b in zip(hard, hard[1:], strict=False))


def test_health_focus_has_no_quality_or_long_run() -> None:
    answers = ColdStartAnswers(
        focus=Focus.HEALTH,
        goal="general_fitness",
        race_date=None,
        available_days=frozenset({W.MONDAY, W.WEDNESDAY, W.FRIDAY, W.SATURDAY}),
        long_run_day=None,
        gym=True,
        level="experienced",
        weekly_volume=WeeklyVolume.OVER_40,
    )
    kinds = {day.kind for day in build_cold_start_plan(answers, MONDAY).days}
    assert kinds == {DayKind.REST, DayKind.EASY_RUN, DayKind.STRENGTH}


def test_race_date_counts_blocks_back_and_flags_a_short_lead() -> None:
    answers = replace(BEGINNER_5K, goal="marathon", race_date=date(2027, 2, 7))
    plan = build_cold_start_plan(answers, MONDAY)
    assert PlanNotice.SHORT_LEAD in plan.notices
    assert plan.block_count == 2
    assert [week.block for week in plan.weeks] == [1, 1, 1, 1]
    assert all(week.volume_factor <= 1.1 for week in plan.weeks)


def test_seven_available_days_keep_one_rest_day() -> None:
    answers = replace(HYBRID, available_days=frozenset(Weekday), weekly_volume=WeeklyVolume.OVER_40)
    plan = build_cold_start_plan(answers, MONDAY)
    assert any(day.kind is DayKind.REST for day in plan.days)


@pytest.mark.parametrize(
    "changes",
    [
        {"available_days": frozenset()},
        {"long_run_day": None},
        {"long_run_day": W.SUNDAY},
        {"focus": Focus.HEALTH},
    ],
)
def test_invalid_answers_are_rejected(changes: dict[str, object]) -> None:
    with pytest.raises(ValueError):
        replace(HYBRID, **changes)


def test_past_race_date_is_rejected() -> None:
    with pytest.raises(ValueError):
        build_cold_start_plan(replace(HYBRID, race_date=date(2026, 12, 1)), MONDAY)
