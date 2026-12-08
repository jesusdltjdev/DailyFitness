"""Athlete levels in the daily Coach: today's session, the level checks and the fallback."""

from dataclasses import replace
from datetime import date, timedelta

import pytest

from app.agent.contracts import CoachDraft, PlannedSession, SessionContent
from app.agent.graph import evaluate_safety_guardrails
from app.agent.output_guardrails import check_draft, level_violations
from app.agent.session_plans import fallback_draft, planned_content
from app.domain.athlete_level import AthleteProfile, SessionProfile
from app.services.dashboard import _PlannedDay, _today_session
from tests.evals.profiles import EVAL_CASES

TODAY = date(2026, 12, 7)


def draft(content: SessionContent, kind: str = "easy_run") -> CoachDraft:
    return CoachDraft(
        **content.model_dump(),
        decision_status="maintain_plan",
        session_kind=kind,  # type: ignore[arg-type]
        session_title="Sesión",
        coach_rationale="Mantén la sesión.",
        cited_chunk_ids=["c1"],
    )


def codes(found: list[str]) -> list[str]:
    return [v.split(":")[0] for v in found]


def test_return_mode_turns_a_hard_day_into_a_short_easy_run() -> None:
    athlete = AthleteProfile(running_return_until=TODAY + timedelta(days=3))

    session = _today_session(_PlannedDay("long_run", 75.0, 800.0, "x"), athlete, TODAY)

    assert (session.kind, session.run_duration_min) == ("easy_run", 30.0)
    assert session.profile.running_return


def test_without_return_mode_the_planned_day_stays_and_carries_the_run_cap() -> None:
    athlete = AthleteProfile(recent_runs=((TODAY - timedelta(days=4), 50.0),))

    session = _today_session(_PlannedDay("long_run", 75.0, 800.0, "x"), athlete, TODAY)
    rest = _today_session(None, athlete, TODAY)

    assert (session.kind, session.run_duration_min) == ("long_run", 75.0)
    assert session.profile.max_run_min == 55.0
    assert planned_content(session).run_segments  # capped to 55 min by the content
    assert rest.kind == "rest"


def test_a_beginner_may_not_go_above_the_planned_zone() -> None:
    profile = SessionProfile("beginner")
    easy = planned_content(PlannedSession("easy_run", 30, profile))
    quality = planned_content(PlannedSession("quality_run", 45, SessionProfile("intermediate")))

    assert level_violations(draft(easy), easy, profile, None) == []
    assert codes(level_violations(draft(quality, "quality_run"), easy, profile, None)) == [
        "LEVEL_ZONE"
    ]
    rest = SessionContent(run_segments=[], strength_exercises=[], mobility_min=0)
    assert codes(level_violations(draft(quality, "quality_run"), rest, profile, None)) == [
        "LEVEL_ZONE"
    ]


def test_an_experienced_runner_is_not_held_to_the_planned_zone() -> None:
    profile = SessionProfile("experienced")
    easy = planned_content(PlannedSession("easy_run", 40, profile))
    quality = planned_content(PlannedSession("quality_run", 40, profile))

    assert level_violations(draft(quality, "quality_run"), easy, profile, None) == []


@pytest.mark.parametrize(
    ("update", "broken"),
    [({"target_rpe": 8}, True), ({"sets": 3}, True), ({"sets": 2}, False)],
)
def test_beginner_lifts_stay_at_rpe_seven_and_the_planned_sets(
    update: dict[str, int], broken: bool
) -> None:
    profile = SessionProfile(strength="beginner", strength_starter=True)
    planned = planned_content(PlannedSession("strength", profile=profile))
    lifts = [e.model_copy(update=update) for e in planned.strength_exercises]
    changed = planned.model_copy(update={"strength_exercises": lifts})

    found = codes(level_violations(draft(changed, "strength"), planned, profile, None))

    assert (found == ["LEVEL_STRENGTH"]) is broken


def test_no_run_longer_than_the_cap() -> None:
    profile = SessionProfile(max_run_min=55.0)
    long = planned_content(PlannedSession("long_run", 75, SessionProfile()))
    capped = planned_content(PlannedSession("long_run", 75, profile))

    assert codes(level_violations(draft(long, "long_run"), capped, profile, None)) == ["RUN_PEAK"]
    assert level_violations(draft(capped, "long_run"), capped, profile, None) == []


@pytest.mark.parametrize("kind", ["quality_run", "interval_run", "long_run", "strength"])
def test_the_coach_fallback_obeys_the_beginner_levels(kind: str) -> None:
    profile = SessionProfile("beginner", "beginner", strength_starter=True)
    athlete = AthleteProfile("beginner", "beginner", strength_starter=True)
    context = replace(
        EVAL_CASES[3].context,  # EVAL-04: no guardrail fires
        planned=PlannedSession(kind, 30, profile),  # type: ignore[arg-type]
        athlete=athlete,
    )
    safety = evaluate_safety_guardrails({"context": context})["safety"]

    fallback = fallback_draft(context, safety, ["c1"])

    assert check_draft(fallback, context, safety) == []
    zones = {s.zone for seg in fallback.run_segments for s in seg.steps}
    assert not zones & {"Z4", "Z5"}
    assert all(e.target_rpe <= 7 and e.sets <= 2 for e in fallback.strength_exercises)
