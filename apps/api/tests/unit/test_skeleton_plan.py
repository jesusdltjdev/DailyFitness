"""Demo plan on the deterministic skeleton: the model words the focus, code owns the structure.

| Case | Input | Expected |
|---|---|---|
| grounded reply | focus + retrieved chunk | accepted, day kinds = locked skeleton |
| ungrounded citations twice | invented chunk ids | fallback focus, same day kinds |
| model tries to plan days | extra `weeks` field | schema rejection, same day kinds |
| low recorded week 1 | 40 min of history | week 2 lowered to stay within +10 % |
| volume input | running workouts of 4 weeks | km per week and its band |
| lowered loading weeks | factors 1.0/0.8/0.8/0.7 | deload 0.56 (0.7 of week 3) |
"""

import json
from dataclasses import replace
from datetime import timedelta
from typing import Any

from app.agent.skeleton_plan import (
    _keep_deload_cut,
    assess_training_plan,
    generate_skeleton_plan,
    locked_kinds,
    plan_skeleton,
    recent_run_km_per_week,
    skeleton_answers,
)
from app.agent.training_plan import HistoryDay
from app.domain.cold_start_plan import ColdStartAnswers, Focus, Weekday, WeeklyVolume
from app.domain.plan_rules import spacing_violations
from app.schemas.training_goal import TrainingGoal
from tests.fakes import FakeLLM
from tests.unit.test_coach_agent import retriever
from tests.unit.test_dashboard_service import TODAY, session
from tests.unit.test_training_plan import INPUTS, MONDAY

W = Weekday
GOAL = TrainingGoal(
    goal="10k",
    race_date=MONDAY + timedelta(weeks=19, days=6),
    weekdays=["monday", "tuesday", "wednesday", "thursday", "friday", "sunday"],
    long_run_day="sunday",
    gym=False,
)
ANSWERS = ColdStartAnswers(
    focus=Focus.RUN,
    goal="10k",
    race_date=GOAL.race_date,
    available_days=frozenset(W(day) for day in GOAL.weekdays),
    long_run_day=W.SUNDAY,
    gym=False,
    level=INPUTS.context.athlete.running,
    weekly_volume=WeeklyVolume.FROM_25_TO_40,
)


def grounded(prompt: str) -> dict[str, Any]:
    payload = json.loads(prompt.split("\n\n", 1)[0])
    loading = len(payload["plan"]["loading_weeks"])
    return {
        "week_focus": ["threshold"] * loading,
        "cited_chunk_ids": [payload["evidence"][0]["chunk_id"]],
    }


def kinds_of(plan: Any) -> list[str]:
    return [day.session_kind for week in plan.weeks for day in week.days]


def run_with(respond: Any, inputs: Any = INPUTS) -> Any:
    llm = FakeLLM(respond)
    result = generate_skeleton_plan(
        inputs, ANSWERS, retrieve=retriever, llm=llm, source_mode="precalculated"
    )
    return result, llm


def test_a_grounded_reply_only_names_the_focus() -> None:
    result, llm = run_with(grounded)
    plan = result.run.plan
    expected, broken = locked_kinds(plan_skeleton(ANSWERS, INPUTS), INPUTS)

    assert result.run.outcome == "accepted" and not plan.from_fallback and broken == []
    assert kinds_of(plan) == expected
    assert [w.focus for w in plan.weeks] == ["threshold", "threshold", "threshold", "deload"]
    assert [c.chunk_id for c in plan.citations] == [f"{plan.template_keys[0]}/1"]
    assert len(llm.prompts) == 1 and "start_date" not in llm.prompts[0]
    days = [d for w in plan.weeks for d in w.days]
    mask = [d.from_history for d in days]
    assert spacing_violations(kinds_of(plan), mask, limits=INPUTS.limits()) == []


def test_ungrounded_citations_fall_back_without_touching_the_structure() -> None:
    expected = kinds_of(run_with(grounded)[0].run.plan)

    result, llm = run_with(lambda p: {**grounded(p), "cited_chunk_ids": ["invented/9"]})

    assert result.run.outcome == "fallback" and result.run.plan.from_fallback
    assert len(llm.prompts) == 2 and "CITATIONS_NOT_GROUNDED" in llm.prompts[1]
    assert kinds_of(result.run.plan) == expected
    assert [w.focus for w in result.run.plan.weeks][:3] == ["aerobic_base", "mixed", "threshold"]


def test_a_model_that_plans_days_is_rejected_and_cannot_change_them() -> None:
    expected = kinds_of(run_with(grounded)[0].run.plan)

    result, _ = run_with(lambda p: {**grounded(p), "weeks": [{"monday": "quality_run"}]})

    assert result.run.outcome == "fallback"
    assert any(v.startswith("SCHEMA") for v in result.run.violations)
    assert kinds_of(result.run.plan) == expected


def test_a_wrong_number_of_focus_values_is_rejected() -> None:
    result, llm = run_with(lambda p: {**grounded(p), "week_focus": ["mixed"]})

    assert result.run.outcome == "fallback" and "WEEK_FOCUS" in llm.prompts[1]


def test_a_low_recorded_week_lowers_the_next_week_to_the_ramp() -> None:
    fixed = {MONDAY + timedelta(days=i): HistoryDay("easy_run", 20.0, 200.0) for i in range(2)}
    inputs = replace(INPUTS, fixed=fixed)

    result, _ = run_with(grounded, inputs)
    quality = assess_training_plan(result.run.plan, result.skeleton, GOAL)

    assert quality.volume_ok and quality.max_increase_pct <= 10.0
    assert result.run.plan.weeks[1].volume_factor < result.skeleton.weeks[1].volume_factor
    assert quality.deload_present and not quality.taper_required
    plan_weeks = result.run.plan.weeks
    assert plan_weeks[3].volume_factor <= round(0.7 * plan_weeks[2].volume_factor, 2)


def test_recent_running_sets_the_volume_band() -> None:
    def run(days_ago: int, km: float) -> Any:
        return replace(session(days_ago, discipline="running"), distance_m=km * 1000)

    workouts = [run(3, 10.0), run(10, 10.0), run(30, 50.0), session(2, discipline="strength")]

    assert recent_run_km_per_week(workouts, TODAY) == 5.0
    answers = skeleton_answers(GOAL, INPUTS, 5.0)
    assert answers.weekly_volume is WeeklyVolume.UP_TO_10
    assert (answers.focus, answers.long_run_day) == (Focus.RUN, W.SUNDAY)


def test_a_lowered_loading_week_lowers_the_deload_after_it() -> None:
    skeleton = plan_skeleton(skeleton_answers(GOAL, INPUTS, 20.0), INPUTS)
    lowered = [1.0, 0.8, 0.8, 0.7]

    assert [w.kind for w in skeleton.weeks] == ["build", "build", "build", "deload"]
    assert _keep_deload_cut(lowered, skeleton) == [1.0, 0.8, 0.8, 0.56]
    assert _keep_deload_cut([1.0, 1.05, 1.1, 0.7], skeleton) == [1.0, 1.05, 1.1, 0.7]
