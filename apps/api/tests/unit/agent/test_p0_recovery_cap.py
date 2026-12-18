"""Under any P0 decision, active recovery is Z1 only and lasts at most 20 min (audit O-2).

Case | Input | Expected
VETO, planned 75-min long run, 75-min Z1 active recovery | check_draft | VOLUME violation
VETO, 20-min Z1 steady run | check_draft | accepted
OVERLOAD_SPIKE (Z2 ceiling), 15-min Z2 active recovery | check_draft | P0_RECOVERY violation
VETO, planned 15-min run | session_limit_s | 12 min (never above a milder flag's 20 % cut)
"""

from dataclasses import replace

from app.agent.contracts import CoachDraft, DraftRunSegment, DraftRunStep, PlannedSession
from app.agent.output_guardrails import check_draft
from app.agent.session_plans import P0_RECOVERY_MAX_S, session_limit_s
from app.domain.models import SafetyFlag
from app.domain.safety_guardrails import decision_for_flags
from tests.evals.profiles import EVAL_CASES

CONTEXT = replace(EVAL_CASES[0].context, planned=PlannedSession("long_run", 75.0))
VETO = decision_for_flags((SafetyFlag.VETO_Z4_Z5,))


def _recovery_run(minutes: int, zone: str = "Z1") -> CoachDraft:
    step = DraftRunStep(
        step_type="steady", duration_s=minutes * 60, distance_m=None, zone=zone, target_rpe=3
    )
    return CoachDraft(
        decision_status="active_recovery",
        session_kind="easy_run",
        session_title="Rodaje regenerativo",
        run_segments=[DraftRunSegment(repeat_count=1, steps=[step])],
        strength_exercises=[],
        mobility_min=0,
        coach_rationale="Hoy conviene moverse suave para recuperar.",
        cited_chunk_ids=["doc/a"],
    )


def test_a_long_active_recovery_under_a_veto_is_rejected() -> None:
    violations = check_draft(_recovery_run(75), CONTEXT, VETO)
    assert any(v.startswith("VOLUME") for v in violations)


def test_twenty_minutes_of_z1_under_a_veto_is_accepted() -> None:
    assert check_draft(_recovery_run(20), CONTEXT, VETO) == []


def test_active_recovery_under_overload_stays_in_z1() -> None:
    overload = decision_for_flags((SafetyFlag.OVERLOAD_SPIKE,))
    violations = check_draft(_recovery_run(15, "Z2"), CONTEXT, overload)
    assert any(v.startswith("P0_RECOVERY") for v in violations)


def test_p0_limit_is_never_looser_than_a_milder_flag() -> None:
    modulate = decision_for_flags((SafetyFlag.MODULATE_TO_Z2,))
    for planned_s in (600, 900, 1500, 2700, 4500, 9000):
        assert session_limit_s(planned_s, VETO) <= session_limit_s(planned_s, modulate)
        assert session_limit_s(planned_s, VETO) <= P0_RECOVERY_MAX_S
    assert session_limit_s(900, VETO) == 720
