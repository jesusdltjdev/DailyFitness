"""RF-14 4-week plan without a database: closed options, spacing, progression and history."""

import json
from dataclasses import replace
from datetime import date, timedelta
from typing import Any

from app.agent.training_plan import (
    HistoryDay,
    PlanInputs,
    build_plan_prompt,
    generate_training_plan,
    plan_queries,
)
from app.db.history import NutritionRow, PlanDayRow
from app.domain.models import SafetyFlag
from app.domain.plan_rules import HARD_KINDS, spacing_violations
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


def test_plan_retrieval_puts_periodization_before_the_safety_concern() -> None:
    assert plan_queries(safety()) == ["training_block_periodization"]
    veto = safety(SafetyFlag.VETO_Z4_Z5, zone="Z1", rpe=3)
    assert plan_queries(veto) == ["training_block_periodization", "veto_critical_hrv_sleep"]


def test_plan_prompt_is_numeric_identifier_free_and_locked() -> None:
    payload = json.loads(build_plan_prompt(INPUTS, [chunk("c1")]))

    assert set(payload) == {"plan_request", "safety_decision", "metrics", "strength", "evidence"}
    request = payload["plan_request"]
    assert set(request) == {"start_date", "today", "day_before_start_hard", "fixed_days"}
    assert request["today"] == {"week": 1, "day": "saturday"}
    assert request["day_before_start_hard"] is False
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
