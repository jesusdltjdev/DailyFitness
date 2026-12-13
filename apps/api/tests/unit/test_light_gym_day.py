"""The light upper-body gym day in the daily Coach and the 4-week plan (ADR-012, 2026-12-13).

| Case | Input | Expected |
|---|---|---|
| today next to a hard day | stored plan: long run tomorrow, quality yesterday | upper_body |
| right after a heavy gym day | stored plan: strength, strength | the second is light |
| recorded hard yesterday | 80 min run recorded (long run) | upper_body |
| today away from hard days | strength, easy neighbours | full body (no flag) |
| upper-body content | PlannedSession(strength, upper_body) | no leg exercise, upper title |
| fallback and guardrail | no safety flag, light day | fallback passes; legs -> LIGHT_GYM_DAY |
| plan kcal | expand_plan, strength next to a long run | fewer kcal than a heavy day |
"""

from dataclasses import replace
from datetime import date, timedelta

import pytest

from app.agent.contracts import PlannedSession
from app.agent.output_guardrails import check_draft
from app.agent.session_plans import (
    UPPER_BODY_TITLE,
    fallback_draft,
    leg_exercises,
    planned_content,
    planned_title,
)
from app.agent.training_plan import PlanInputs, expand_plan
from app.db.history import PlanDayRow
from app.domain.athlete_level import AthleteProfile
from app.services.dashboard import _PlannedDay, _today_session, build_coach_context
from tests.evals.profiles import EVAL_CASES
from tests.unit.test_coach_agent import safety
from tests.unit.test_dashboard_service import TODAY as DASH_TODAY
from tests.unit.test_dashboard_service import history, session

TODAY = date(2026, 12, 7)
MONDAY = date(2026, 11, 30)
GYM = _PlannedDay("strength", 0.0, 300.0, "strength_or_easy_run")
CONTEXT = next(case.context for case in EVAL_CASES if case.eval_id == "EVAL-04")
NO_FLAGS = safety()


def _context(*kinds: str, recorded_hard_yesterday: bool = False) -> PlannedSession:
    """Today's planned session from stored plan days ending tomorrow: kinds[-2] is today."""
    base = history(list(range(13, -1, -1)))
    first = DASH_TODAY - timedelta(days=len(kinds) - 2)
    days = [
        PlanDayRow(
            first + timedelta(days=i),
            kind,
            40.0 if "run" in kind else 0.0,
            300.0,
            "strength_or_easy_run",
        )
        for i, kind in enumerate(kinds)
    ]
    workouts = [session(1, minutes=80, discipline="running")] if recorded_hard_yesterday else []
    planned = replace(base, plan_days=days, workouts=workouts)
    return build_coach_context(planned, "planned_workout").planned


@pytest.mark.parametrize(
    ("kinds", "light"),
    [
        (("rest", "strength", "long_run"), True),  # the day before a long run
        (("quality_run", "strength", "rest"), True),  # the day after a quality run
        (("rest", "strength", "easy_run"), False),
        (("rest", "strength", "strength", "rest"), True),  # right after a heavy gym day
        (("long_run", "strength", "strength", "rest"), False),  # after the light one
    ],
)
def test_a_gym_day_next_to_a_hard_day_or_a_heavy_gym_day_is_light(
    kinds: tuple[str, ...], light: bool
) -> None:
    planned = _context(*kinds)

    assert (planned.kind, planned.upper_body) == ("strength", light)


def test_a_recorded_hard_day_yesterday_makes_today_light() -> None:
    assert _context("rest", "strength", "rest", recorded_hard_yesterday=True).upper_body


def test_only_a_gym_day_becomes_light() -> None:
    easy = _PlannedDay("easy_run", 40.0, 400.0, "strength_or_easy_run")

    assert not _today_session(easy, AthleteProfile(), TODAY, light_gym=True).upper_body
    assert _today_session(GYM, AthleteProfile(), TODAY, light_gym=True).upper_body


def test_the_light_session_has_no_leg_exercise_and_its_own_title() -> None:
    light = PlannedSession("strength", upper_body=True)
    heavy = PlannedSession("strength")

    assert planned_content(light).strength_exercises
    assert leg_exercises(planned_content(light)) == []
    assert leg_exercises(planned_content(heavy))
    assert planned_title(light) == UPPER_BODY_TITLE
    assert planned_title(heavy) is None


def test_the_light_fallback_passes_and_legs_break_the_light_day() -> None:
    context = replace(CONTEXT, planned=PlannedSession("strength", upper_body=True))

    fallback = fallback_draft(context, NO_FLAGS, ["doc/a"])
    legs = planned_content(PlannedSession("strength")).strength_exercises
    with_legs = fallback.model_copy(update={"strength_exercises": legs})

    assert fallback.session_title == UPPER_BODY_TITLE
    assert check_draft(fallback, context, NO_FLAGS) == []
    assert any(v.startswith("LIGHT_GYM_DAY") for v in check_draft(with_legs, context, NO_FLAGS))


def test_the_plan_gives_the_light_gym_day_fewer_kcal() -> None:
    plan = PlanInputs(CONTEXT, safety(), MONDAY, {}, 10.0, 6.0)
    # Monday heavy (rest around it), Friday light (long run on Saturday).
    week = ["strength", "rest", "easy_run", "rest", "strength", "long_run", "rest"]
    kinds = week * 4

    weeks = expand_plan(kinds, plan, (1.0, 1.0, 1.0, 0.7), ["mixed"] * 4)  # type: ignore[arg-type]

    days = [day for week_ in weeks for day in week_.days]
    heavy = [d for d in days if d.session_kind == "strength" and d.plan_date.weekday() == 0]
    light = [d for d in days if d.session_kind == "strength" and d.plan_date.weekday() == 4]
    assert heavy and light
    assert all(not d.is_hard for d in heavy + light)
    assert max(d.planned_workout_kcal for d in light) < min(d.planned_workout_kcal for d in heavy)
