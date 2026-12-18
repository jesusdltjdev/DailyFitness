"""RF-14 4-week plan without a database: closed options, spacing, progression and history."""

import json
from dataclasses import replace
from datetime import date, timedelta
from typing import Any

from app.agent.contracts import PlannedSession
from app.agent.session_plans import planned_content
from app.agent.training_plan import (
    HistoryDay,
    PlanInputs,
    build_plan_prompt,
    generate_training_plan,
    plan_queries,
)
from app.db.history import NutritionRow, PlanDayRow
from app.domain.athlete_level import AthleteProfile
from app.domain.models import SafetyFlag
from app.domain.plan_rules import HARD_KINDS, WEEKDAYS, spacing_violations
from app.services.dashboard import build_coach_context
from app.services.training_plan import build_plan_inputs
from tests.evals.profiles import EVAL_CASES
from tests.fakes import FakeLLM, naive_draft, weeks_of
from tests.unit.test_coach_agent import chunk, retriever, safety
from tests.unit.test_dashboard_service import TODAY, history, session

CONTEXT = next(c.context for c in EVAL_CASES if c.eval_id == "EVAL-04")  # Sat 2026-12-05
MONDAY = date(2026, 11, 30)
FIXED = {
    MONDAY: HistoryDay("strength", 0.0, 300.0),
    MONDAY + timedelta(days=1): HistoryDay("quality_run", 50.0, 500.0),
    MONDAY + timedelta(days=2): HistoryDay("easy_run", 40.0, 400.0),
}
INPUTS = PlanInputs(CONTEXT, safety(), MONDAY, FIXED, 10.0, 6.0)
GOOD_WEEK = ["strength", "quality_run", "easy_run", "rest", "interval_run", "easy_run", "rest"]
LONG_WEEK = ["strength", "quality_run", "easy_run", "rest", "easy_run", "long_run", "rest"]


def answer(kinds: list[str]) -> Any:
    def respond(prompt: str) -> dict[str, Any]:
        evidence = json.loads(prompt.split("\n\n", 1)[0])["evidence"]
        return {
            "week_focus": ["aerobic_base", "threshold", "mixed"],
            "weeks": weeks_of(kinds),
            "cited_chunk_ids": [evidence[0]["chunk_id"]],
        }

    return respond


def kinds_of(plan: Any) -> list[str]:
    return [day.session_kind for week in plan.weeks for day in week.days]


def test_a_valid_month_is_accepted_and_expanded_by_code() -> None:
    month = GOOD_WEEK + LONG_WEEK + GOOD_WEEK + LONG_WEEK
    run = generate_training_plan(
        INPUTS, retrieve=retriever, llm=FakeLLM(answer(month)), source_mode="live_byok"
    )
    plan = run.plan

    assert run.outcome == "accepted"
    assert (plan.start_date, plan.end_date) == (MONDAY, MONDAY + timedelta(days=27))
    assert kinds_of(plan) == month
    assert [w.focus for w in plan.weeks] == ["aerobic_base", "threshold", "mixed", "deload"]
    assert [w.volume_factor for w in plan.weeks] == [1.0, 1.05, 1.1, 0.7]
    long_runs = [
        d.run_duration_min for w in plan.weeks for d in w.days if d.session_kind == "long_run"
    ]
    assert long_runs == [80.0, 55.0]  # 75 min x 1.05 and x 0.7, to the nearest 5
    first = plan.weeks[0].days
    assert [d.from_history for d in first[:4]] == [True, True, True, False]
    assert first[1].run_duration_min == 50.0 and first[1].planned_workout_kcal == 500.0
    assert all(
        d.fueling_profile == "rest" for w in plan.weeks for d in w.days if d.session_kind == "rest"
    )
    assert [c.chunk_id for c in plan.citations] == [f"{plan.template_keys[0]}/1"]


def test_month_plan_never_breaks_the_spacing_rules_even_with_a_reckless_model() -> None:
    llm = FakeLLM()  # 28 quality runs: rejected twice, then the deterministic plan
    run = generate_training_plan(INPUTS, retrieve=retriever, llm=llm, source_mode="precalculated")
    days = [d for w in run.plan.weeks for d in w.days]

    assert run.outcome == "fallback" and run.plan.from_fallback
    assert len(llm.prompts) == 2 and "previous plan was rejected" in llm.prompts[1]
    assert any(v.startswith("HARD_DAYS_IN_A_ROW") for v in run.violations)
    assert len(days) == 28 and all(d.session_kind for d in days)
    assert spacing_violations([d.session_kind for d in days], [d.from_history for d in days]) == []
    assert [d.session_kind for d in days[:3]] == ["strength", "quality_run", "easy_run"]
    assert run.plan.weeks[3].focus == "deload"


def test_a_deload_with_two_intensity_days_is_repaired_and_never_stored() -> None:
    month = GOOD_WEEK + LONG_WEEK + LONG_WEEK + GOOD_WEEK  # the deload has quality + intervals
    llm = FakeLLM(answer(month))

    run = generate_training_plan(INPUTS, retrieve=retriever, llm=llm, source_mode="precalculated")

    assert (run.outcome, run.plan.from_fallback) == ("repaired", False)
    assert len(llm.prompts) == 2 and "INTENSITY_DAYS: week 4" in llm.prompts[1]
    deload = kinds_of(run.plan)[21:]
    assert deload == ["strength", "easy_run", *GOOD_WEEK[2:]]
    assert kinds_of(run.plan)[:21] == month[:21]
    assert spacing_violations(kinds_of(run.plan), INPUTS.fixed_mask(), limits=INPUTS.limits()) == []


def test_a_repair_restores_fixed_days_and_follows_the_level_and_run_cap() -> None:
    athlete = AthleteProfile(running="intermediate", recent_runs=((MONDAY, 40.0),))
    inputs = replace(INPUTS, context=replace(CONTEXT, athlete=athlete))
    run_every_day = ["easy_run"] * 6 + ["rest"]

    run = generate_training_plan(
        inputs,
        retrieve=retriever,
        llm=FakeLLM(answer(run_every_day * 4)),
        source_mode="precalculated",
    )
    plan = run.plan

    assert (run.outcome, plan.from_fallback) == ("repaired", False)
    assert kinds_of(plan)[:3] == ["strength", "quality_run", "easy_run"]  # history
    assert spacing_violations(kinds_of(plan), inputs.fixed_mask(), limits=inputs.limits()) == []
    first_run = next(d for d in plan.weeks[0].days[3:] if d.run_duration_min)
    assert first_run.run_duration_min <= 44.0  # 110 % of the longest recorded run


def test_changing_a_fixed_day_is_rejected() -> None:
    month = ["rest"] + GOOD_WEEK[1:] + LONG_WEEK + GOOD_WEEK + LONG_WEEK
    answers = iter([answer(month), answer(GOOD_WEEK + LONG_WEEK + GOOD_WEEK + LONG_WEEK)])
    llm = FakeLLM(lambda prompt: next(answers)(prompt))
    run = generate_training_plan(INPUTS, retrieve=retriever, llm=llm, source_mode="live_byok")

    assert run.outcome == "repaired"
    assert "FIXED_DAYS: week 1 monday is strength" in llm.prompts[1]


def test_a_flat_list_of_days_is_rejected_by_the_schema() -> None:
    # The local 9B model's old failure: 27 values in a flat list of 28.
    def flat(prompt: str) -> dict[str, Any]:
        reply = answer(GOOD_WEEK + LONG_WEEK + GOOD_WEEK + LONG_WEEK)(prompt)
        return {**reply, "weeks": reply["weeks"][:3]}

    run = generate_training_plan(
        INPUTS, retrieve=retriever, llm=FakeLLM(flat), source_mode="live_byok"
    )

    assert run.outcome == "fallback"
    assert run.violations and run.violations[0].startswith("SCHEMA: ('weeks',)")


def test_no_hard_first_day_after_a_hard_day_before_the_plan() -> None:
    # The plan starts today (Monday) and Sunday's long run is history outside the plan.
    inputs = replace(
        INPUTS, context=replace(CONTEXT, as_of=MONDAY), fixed={}, hard_before_start=True
    )
    month = ["quality_run", *GOOD_WEEK[1:]] + LONG_WEEK + GOOD_WEEK + LONG_WEEK
    answers = iter([answer(month), answer(GOOD_WEEK + LONG_WEEK + GOOD_WEEK + LONG_WEEK)])
    llm = FakeLLM(lambda prompt: next(answers)(prompt))
    run = generate_training_plan(inputs, retrieve=retriever, llm=llm, source_mode="live_byok")

    assert run.outcome == "repaired"
    assert "the day before week 1 monday and week 1 monday" in llm.prompts[1]
    assert run.plan.weeks[0].days[0].session_kind not in HARD_KINDS


def test_load_state_slows_the_progression() -> None:
    spike = replace(CONTEXT, load=replace(CONTEXT.load, acwr=1.6, acwr_status="spike"))
    run = generate_training_plan(
        replace(INPUTS, context=spike), retrieve=retriever, llm=FakeLLM(), source_mode="live_byok"
    )
    assert [w.volume_factor for w in run.plan.weeks] == [0.8, 0.9, 1.0, 0.7]


def test_a_veto_today_never_leaves_a_hard_day_in_the_plan() -> None:
    veto = safety(SafetyFlag.VETO_Z4_Z5, zone="Z1", rpe=3)
    inputs = replace(INPUTS, safety=veto)
    month = GOOD_WEEK + LONG_WEEK + GOOD_WEEK + LONG_WEEK  # saturday (today) is a long run
    llm = FakeLLM(answer(month))

    run = generate_training_plan(inputs, retrieve=retriever, llm=llm, source_mode="live_byok")

    assert "plan_request" in llm.prompts[0] and '"today_cannot_be"' in llm.prompts[0]
    assert run.outcome == "repaired" and not run.plan.from_fallback
    today = kinds_of(run.plan)[5]
    assert today == "rest"
    assert kinds_of(run.plan)[6:] == month[6:]  # only today changed
    assert spacing_violations(kinds_of(run.plan), inputs.fixed_mask(), limits=inputs.limits()) == []


def test_the_fallback_plan_respects_the_safety_decision_of_today() -> None:
    veto = safety(SafetyFlag.VETO_Z4_Z5, zone="Z1", rpe=3)
    inputs = replace(INPUTS, safety=veto)

    run = generate_training_plan(inputs, retrieve=retriever, llm=FakeLLM(), source_mode="live_byok")

    assert run.plan.from_fallback and kinds_of(run.plan)[5] == "rest"


def test_a_moderate_ceiling_keeps_the_long_run_but_not_the_intensity_day() -> None:
    modulate = safety(SafetyFlag.MODULATE_TO_Z2, zone="Z2", rpe=6, cut=20)
    inputs = replace(INPUTS, safety=modulate)
    saturday_quality = [*GOOD_WEEK[:5], "quality_run", "rest"]

    kept = generate_training_plan(
        inputs, retrieve=retriever, llm=FakeLLM(answer(LONG_WEEK * 4)), source_mode="live_byok"
    )
    eased = generate_training_plan(
        inputs,
        retrieve=retriever,
        llm=FakeLLM(answer(saturday_quality + LONG_WEEK * 3)),
        source_mode="live_byok",
    )

    assert (kept.outcome, kinds_of(kept.plan)[5]) == ("accepted", "long_run")
    assert eased.outcome == "repaired" and kinds_of(eased.plan)[5] == "easy_run"


def test_plan_retrieval_puts_periodization_before_the_safety_concern() -> None:
    assert plan_queries(safety()) == ["training_block_periodization"]
    veto = safety(SafetyFlag.VETO_Z4_Z5, zone="Z1", rpe=3)
    assert plan_queries(veto) == ["training_block_periodization", "veto_critical_hrv_sleep"]


def test_plan_prompt_is_numeric_identifier_free_and_locked() -> None:
    payload = json.loads(build_plan_prompt(INPUTS, [chunk("c1")]))

    assert set(payload) == {"plan_request", "safety_decision", "metrics", "strength", "evidence"}
    request = payload["plan_request"]
    assert set(request) == {
        "start_date",
        "today",
        "day_before_start_hard",
        "training_days",
        "today_cannot_be",
        "fixed_days",
        "level_rules",
    }
    assert request["today_cannot_be"] == []
    assert request["today"] == {"week": 1, "day": "saturday"}
    assert request["day_before_start_hard"] is False
    assert request["training_days"] == list(WEEKDAYS)  # no stored goal: every day
    assert [(d["week"], d["day"]) for d in request["fixed_days"]] == [
        (1, "monday"),
        (1, "tuesday"),
        (1, "wednesday"),
    ]
    assert "user_id" not in json.dumps(payload)


def test_history_fixes_past_days_from_logs_or_recorded_sessions() -> None:
    # Monday strength, Tuesday a 90 min run, Wednesday nothing; today (Saturday) stays free.
    workouts = [
        session(5, discipline="strength", minutes=50),
        session(4, discipline="running", minutes=90),
    ]
    inputs = build_plan_inputs(history(list(range(13, -1, -1)), workouts))

    assert inputs.start_date == TODAY - timedelta(days=5)
    kinds = [inputs.fixed[inputs.start_date + timedelta(days=i)].kind for i in range(5)]
    assert kinds == ["strength", "long_run", "rest", "rest", "rest"]
    assert TODAY not in inputs.fixed


def nutrition_log(days_ago: int, kind: str) -> NutritionRow:
    return NutritionRow(TODAY - timedelta(days=days_ago), 2500, 130, 300, 70, "rest", 0, 0, kind)


def test_a_logged_hard_today_after_a_hard_yesterday_is_left_to_the_planner() -> None:
    # Friday's long run is history; today's logged quality run would be a second hard day.
    logs = [nutrition_log(1, "long_run"), nutrition_log(0, "quality_run")]
    planned = replace(history(list(range(13, -1, -1))), nutrition=logs)
    inputs = build_plan_inputs(planned)

    assert inputs.fixed[TODAY - timedelta(days=1)].kind == "long_run"
    assert TODAY not in inputs.fixed
    easy_before = replace(planned, nutrition=[nutrition_log(1, "easy_run"), logs[1]])
    assert build_plan_inputs(easy_before).fixed[TODAY].kind == "quality_run"
    recorded = replace(planned, workouts=[session(0, discipline="running", minutes=40)])
    assert build_plan_inputs(recorded).fixed[TODAY].kind == "easy_run"


def test_a_recorded_session_beats_the_logged_plan_of_a_past_day() -> None:
    # Friday was planned easy but recorded as intervals: today's logged quality run would be
    # a second hard day, so the planner decides today.
    intervals = replace(session(1, discipline="running", minutes=45), is_interval=True)
    logs = [nutrition_log(1, "easy_run"), nutrition_log(0, "quality_run")]
    inputs = build_plan_inputs(
        replace(history(list(range(13, -1, -1)), [intervals]), nutrition=logs)
    )

    assert inputs.fixed[TODAY - timedelta(days=1)].kind == "interval_run"
    assert TODAY not in inputs.fixed


def test_the_day_before_the_plan_counts_for_spacing() -> None:
    # TODAY is a Saturday: the plan starts on Monday and Sunday the 29th is before it.
    sunday_long_run = [session(6, discipline="running", minutes=90)]
    base = history(list(range(13, -1, -1)))
    assert build_plan_inputs(replace(base, workouts=sunday_long_run)).hard_before_start
    assert not build_plan_inputs(base).hard_before_start


def test_the_plan_is_the_source_of_todays_planned_session() -> None:
    base = history(list(range(13, -1, -1)))
    planned = replace(
        base, plan_days=[PlanDayRow(TODAY, "interval_run", 45.0, 520.0, "high_intensity_or_double")]
    )
    context = build_coach_context(planned, "planned_workout")

    assert build_coach_context(base, "planned_workout").planned.kind == "rest"
    assert (context.planned.kind, context.planned.run_duration_min) == ("interval_run", 45.0)
    assert context.nutrition_planned.kcal_today > context.nutrition_rest.kcal_today


def test_naive_fake_still_answers_daily_prompts() -> None:
    assert "session_kind" in naive_draft(
        json.dumps(
            {
                "planned_session": {
                    "kind": "rest",
                    "session": {"run_segments": [], "strength_exercises": [], "mobility_min": 0},
                },
                "evidence": [],
            }
        )
    )


# --- Athlete levels (owner decisions of 2026-12-08) -----------------------------------------


def level_inputs(
    athlete: AthleteProfile, fixed: dict[date, HistoryDay] | None = None
) -> PlanInputs:
    context = replace(CONTEXT, athlete=athlete)
    return PlanInputs(context, safety(), MONDAY, FIXED if fixed is None else fixed, 10.0, 6.0)


def fallback_plan(inputs: PlanInputs) -> Any:
    return generate_training_plan(
        inputs, retrieve=retriever, llm=FakeLLM(), source_mode="precalculated"
    ).plan


def planned_zones(plan: Any, inputs: PlanInputs, week: int) -> set[str]:
    zones = set()
    for day in plan.weeks[week].days:
        if day.from_history:
            continue
        profile = inputs.context.athlete.session(day.plan_date)
        session = PlannedSession(day.session_kind, day.run_duration_min, profile)
        zones |= {s.zone for seg in planned_content(session).run_segments for s in seg.steps}
    return zones


BEGINNER = AthleteProfile(running="beginner", strength="beginner")


def test_a_beginner_first_week_stays_in_z2() -> None:
    inputs = level_inputs(BEGINNER, {})
    plan = fallback_plan(inputs)

    week_one = [d.session_kind for d in plan.weeks[0].days]
    assert not {"quality_run", "interval_run"} & set(week_one)
    assert planned_zones(plan, inputs, 0) <= {"Z1", "Z2"}


def test_a_beginner_week_three_has_exactly_one_light_quality_day() -> None:
    inputs = level_inputs(BEGINNER, {})
    plan = fallback_plan(inputs)

    for week in plan.weeks[1:]:
        kinds = [d.session_kind for d in week.days]
        assert kinds.count("quality_run") == 1 and "interval_run" not in kinds
        assert sum(d.discipline in ("running", "hybrid") for d in week.days) <= 3
    zones = planned_zones(plan, inputs, 2)
    assert "Z3" in zones and not zones & {"Z4", "Z5"}
    assert [w.volume_factor for w in plan.weeks] == [1.0, 1.0, 1.05, 0.7]
    assert spacing_violations(kinds_of(plan), [False] * 28, limits=inputs.limits()) == []


def test_a_beginner_plan_with_intensity_in_week_one_is_rejected_then_repaired() -> None:
    month = LONG_WEEK * 4  # quality on week 1 tuesday, four run days a week
    inputs = level_inputs(BEGINNER, {})

    run = generate_training_plan(
        inputs, retrieve=retriever, llm=FakeLLM(answer(month)), source_mode="live_byok"
    )

    assert (run.outcome, run.plan.from_fallback) == ("repaired", False)
    assert any(v.startswith("INTENSITY_DAYS: week 1") for v in run.violations)
    assert any(v.startswith("RUN_DAYS") for v in run.violations)
    kinds = kinds_of(run.plan)
    assert spacing_violations(kinds, inputs.fixed_mask(), limits=inputs.limits()) == []


def test_beginner_base_minutes_are_thirty_and_forty_five() -> None:
    plan = fallback_plan(level_inputs(BEGINNER, {}))

    first = {d.session_kind: d.run_duration_min for d in plan.weeks[0].days}
    assert (first["easy_run"], first["long_run"]) == (30.0, 45.0)


def test_no_planned_run_exceeds_110_percent_of_the_longest_recent_run() -> None:
    # Longest run of the last 30 days: 50 min. The experienced long run would be 75.
    athlete = AthleteProfile(recent_runs=((MONDAY - timedelta(days=5), 50.0),))
    plan = fallback_plan(level_inputs(athlete, {}))

    runs = [
        (d.plan_date, d.run_duration_min) for w in plan.weeks for d in w.days if d.run_duration_min
    ]
    saturday = plan.weeks[0].days[5]
    assert (saturday.session_kind, saturday.run_duration_min) == ("long_run", 55.0)
    for day, minutes in runs:
        earlier = [m for d, m in runs if day - timedelta(days=30) <= d < day] + [50.0]
        assert minutes <= max(earlier) * 1.1 + 1e-9, day


def test_a_plan_that_wants_sixty_minutes_is_capped_at_fifty_five() -> None:
    athlete = AthleteProfile(
        running="intermediate", recent_runs=((MONDAY - timedelta(days=3), 50.0),)
    )
    month = LONG_WEEK * 4  # long run: 60 min for an intermediate runner in week 1
    run = generate_training_plan(
        level_inputs(athlete, {}),
        retrieve=retriever,
        llm=FakeLLM(answer(month)),
        source_mode="live_byok",
    )

    saturday = run.plan.weeks[0].days[5]
    assert (saturday.session_kind, saturday.run_duration_min) == ("long_run", 55.0)


def test_return_mode_makes_the_first_two_weeks_easy_and_short() -> None:
    athlete = AthleteProfile(running_return_until=MONDAY + timedelta(days=13))
    plan = fallback_plan(level_inputs(athlete, {}))

    for week in plan.weeks[:2]:
        assert not {d.session_kind for d in week.days} & HARD_KINDS
    easy = [d.run_duration_min for d in plan.weeks[0].days if d.session_kind == "easy_run"]
    assert easy and max(easy) <= 30.0  # 40 min x 0.7, to the nearest 5
    assert {d.session_kind for d in plan.weeks[2].days} & HARD_KINDS


def test_the_plan_prompt_carries_the_level_rules() -> None:
    inputs = level_inputs(BEGINNER, {})
    rules = json.loads(build_plan_prompt(inputs, [chunk("c1")]))["plan_request"]["level_rules"]

    assert rules == {
        "running_level": "beginner",
        "max_run_days_per_week": 3,
        "max_intensity_days_by_week": [0, 1, 1, 1],
        "quality_run_days_by_week": [0, 1, 1, 1],
        "interval_run_allowed": False,
        "easy_runs_until": None,
    }


def intervals_with_gym(days_ago: int) -> list[Any]:
    intervals = replace(session(days_ago, discipline="running", minutes=45), is_interval=True)
    return [intervals, session(days_ago, discipline="strength", minutes=50)]


def test_no_hard_day_after_intervals_with_gym_in_plan_coach_and_fallback() -> None:
    # Friday had intervals and gym; today's logged quality run would be a second hard day.
    logs = [nutrition_log(0, "quality_run")]
    athlete = history(list(range(13, -1, -1)), intervals_with_gym(1))
    athlete = replace(athlete, nutrition=logs)
    inputs = build_plan_inputs(athlete)
    yesterday = inputs.fixed[TODAY - timedelta(days=1)]

    assert (yesterday.kind, yesterday.is_hard) == ("double_run_strength", True)
    assert TODAY not in inputs.fixed
    assert build_coach_context(athlete, "planned_workout").planned.kind == "easy_run"
    run = generate_training_plan(
        inputs, retrieve=retriever, llm=FakeLLM(lambda _: {}), source_mode="live_byok"
    )
    today = next(d for w in run.plan.weeks for d in w.days if d.plan_date == TODAY)
    assert run.outcome == "fallback" and not today.is_hard
    prompt = json.loads(build_plan_prompt(inputs, []))["plan_request"]["fixed_days"]
    assert [day.get("hard") for day in prompt if day["kind"] == "double_run_strength"] == [True]


def test_the_coach_keeps_a_hard_day_after_an_easy_run_with_gym() -> None:
    easy = [
        session(1, discipline="running", minutes=40),
        session(1, discipline="strength", minutes=50),
    ]
    athlete = replace(
        history(list(range(13, -1, -1)), easy), nutrition=[nutrition_log(0, "quality_run")]
    )

    assert build_coach_context(athlete, "planned_workout").planned.kind == "quality_run"
