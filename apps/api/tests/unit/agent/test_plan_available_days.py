"""F-013: the live 4-week plan only puts sessions on the weekdays the athlete can train
(ADR-012), like the cold-start plan. Offline: a stub model, no network."""

import json
from dataclasses import replace
from datetime import date, timedelta
from itertools import combinations

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from app.agent.contracts import PlanDraft
from app.agent.training_plan import (
    KINDS,
    HistoryDay,
    PlanInputs,
    build_plan_prompt,
    check_plan,
    fallback_plan_draft,
    generate_training_plan,
    repair_plan_draft,
)
from app.domain.athlete_level import AthleteProfile
from app.domain.models import AthleteLevel
from app.domain.plan_rules import WEEKDAYS, spacing_violations
from app.schemas.training_goal import TrainingGoal
from app.services.training_plan import build_plan_inputs
from tests.fakes import FakeLLM
from tests.unit.test_coach_agent import chunk, retriever, safety
from tests.unit.test_dashboard_service import history
from tests.unit.test_training_plan import CONTEXT, LONG_WEEK, MONDAY, answer, kinds_of

# Monday, Tuesday, Wednesday and Saturday: Thursday, Friday and Sunday are off.
AVAILABLE = frozenset({0, 1, 2, 5})
LEVELS: tuple[AthleteLevel, ...] = ("beginner", "intermediate", "experienced")
WEEKDAY_SETS = [frozenset(days) for size in range(1, 8) for days in combinations(range(7), size)]


def inputs_for(
    available: frozenset[int] = AVAILABLE,
    level: AthleteLevel = "experienced",
    fixed: dict[date, HistoryDay] | None = None,
) -> PlanInputs:
    context = replace(CONTEXT, athlete=AthleteProfile(running=level))
    return PlanInputs(context, safety(), MONDAY, fixed or {}, 10.0, 6.0, available_days=available)


def sessions_on_unavailable(kinds: list[str], inputs: PlanInputs) -> list[int]:
    return [
        day
        for day, kind in enumerate(kinds)
        if kind != "rest"
        and day % 7 not in inputs.available_days
        and inputs.start_date + timedelta(days=day) not in inputs.fixed
    ]


def test_check_plan_flags_a_session_on_a_day_the_athlete_cannot_train() -> None:
    # LONG_WEEK has an easy run on Friday: valid for spacing, not for this athlete.
    draft = PlanDraft(week_focus=["mixed"] * 3, day_kinds=LONG_WEEK * 4, cited_chunk_ids=["c1"])

    violations = check_plan(draft, inputs_for(), ["c1"])

    assert [v for v in violations if v.startswith("UNAVAILABLE_DAY")] == [
        f"UNAVAILABLE_DAY: week {week} friday must be rest (not a training day)"
        for week in (1, 2, 3, 4)
    ]
    assert check_plan(draft, inputs_for(frozenset(range(7))), ["c1"]) == []


def test_a_stub_model_ignoring_the_weekdays_is_never_stored_as_is() -> None:
    inputs = inputs_for()
    run = generate_training_plan(
        inputs, retrieve=retriever, llm=FakeLLM(answer(LONG_WEEK * 4)), source_mode="live_byok"
    )

    assert run.outcome == "repaired"  # 4 Friday easy runs rested: within the repair limit
    assert sessions_on_unavailable(kinds_of(run.plan), inputs) == []
    assert any(v.startswith("UNAVAILABLE_DAY") for v in run.violations)


def test_a_model_far_off_the_weekdays_falls_back_to_a_plan_on_available_days() -> None:
    inputs = inputs_for()
    run = generate_training_plan(inputs, retrieve=retriever, llm=FakeLLM(), source_mode="live_byok")

    kinds = kinds_of(run.plan)
    assert run.outcome == "fallback"
    assert sessions_on_unavailable(kinds, inputs) == []
    assert spacing_violations(kinds, inputs.fixed_mask(), limits=inputs.limits()) == []
    # The template's long run moves off Saturday only if needed: here Saturday is free.
    assert kinds.count("long_run") == 4


def test_a_history_day_on_an_unavailable_weekday_stays_as_recorded() -> None:
    thursday = MONDAY + timedelta(days=3)
    inputs = inputs_for(fixed={thursday: HistoryDay("easy_run", 40.0, 400.0)})
    kinds = fallback_plan_draft(inputs, ["c1"]).day_kinds

    assert kinds[3] == "easy_run"
    assert sessions_on_unavailable(kinds, inputs) == []


def test_the_prompt_names_the_training_days() -> None:
    payload = json.loads(build_plan_prompt(inputs_for(), [chunk("c1")]))

    assert payload["plan_request"]["training_days"] == [
        "monday",
        "tuesday",
        "wednesday",
        "saturday",
    ]


def test_build_plan_inputs_reads_the_stored_weekdays() -> None:
    goal = TrainingGoal(
        goal="10k", weekdays=["monday", "thursday", "saturday"], long_run_day="saturday", gym=True
    )
    athlete = history(list(range(13, -1, -1)))

    assert build_plan_inputs(athlete, goal).available_days == frozenset({0, 3, 5})
    assert build_plan_inputs(athlete).available_days == frozenset(range(7))


@pytest.mark.parametrize("level", LEVELS)
def test_the_fallback_uses_only_available_days_for_every_weekday_set(level: AthleteLevel) -> None:
    for available in WEEKDAY_SETS:
        inputs = inputs_for(available, level)
        kinds = fallback_plan_draft(inputs, ["c1"]).day_kinds

        assert sessions_on_unavailable(kinds, inputs) == [], (level, sorted(available))
        problems = spacing_violations(kinds, inputs.fixed_mask(), limits=inputs.limits())
        assert problems == [], (level, sorted(available), problems)


@settings(max_examples=300, derandomize=True, deadline=None)
@given(
    available=st.sampled_from(WEEKDAY_SETS),
    level=st.sampled_from(LEVELS),
    month=st.lists(st.sampled_from(KINDS), min_size=28, max_size=28),
)
def test_a_repaired_model_plan_never_keeps_a_session_on_an_unavailable_day(
    available: frozenset[int], level: AthleteLevel, month: list[str]
) -> None:
    inputs = inputs_for(available, level)
    draft = PlanDraft(week_focus=["mixed"] * 3, day_kinds=month, cited_chunk_ids=["c1"])
    repaired = repair_plan_draft(draft, inputs, ["c1"])

    if repaired is not None:
        assert sessions_on_unavailable(repaired.day_kinds, inputs) == []
        assert check_plan(repaired, inputs, ["c1"]) == []


def _weekday_names(days: frozenset[int]) -> list[str]:
    return [WEEKDAYS[d] for d in sorted(days)]


def test_weekday_sets_cover_all_127_choices() -> None:
    assert len(WEEKDAY_SETS) == 127
    assert _weekday_names(AVAILABLE) == ["monday", "tuesday", "wednesday", "saturday"]
