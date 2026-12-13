"""CU-09 acceptance table: accept or decline the daily suggestion under the safety decision."""

import pytest

from app.domain.daily_decision import (
    Alternative,
    Decision,
    Effort,
    InvalidAlternativeError,
    InvalidDecisionError,
    InvalidDurationError,
    decide_daily,
    parse_decision,
)
from app.domain.models import SafetyDecision, SafetyFlag

VETO = SafetyDecision((SafetyFlag.VETO_Z4_Z5,), False, "Z1", 3, 0, False)
MODULATE = SafetyDecision((SafetyFlag.MODULATE_TO_Z2,), False, "Z2", 6, 20, False)
FREE = SafetyDecision((), True, "Z5", 10, 0, False)


def test_accept_with_veto_downgrades_day_and_keeps_stored_plan() -> None:
    result = decide_daily(saved_kind="quality_run", safety=VETO, decision=Decision.ACCEPT)
    assert result.proposed_kind == "rest"
    assert result.adjusted_by_safety
    assert result.saved_kind == "quality_run"
    assert not result.stored_plan_changed
    assert result.log is None


def test_decline_with_veto_and_easy_run_logs_without_raising_proposal() -> None:
    result = decide_daily(
        saved_kind="long_run",
        safety=VETO,
        decision=Decision.DECLINE,
        alternative=Alternative.EASY_RUN_Z2,
        duration_min=40,
        effort=Effort.MODERATE,
    )
    assert result.proposed_kind == "rest"
    assert result.log is not None
    assert (result.log.alternative, result.log.duration_min, result.log.effort) == (
        Alternative.EASY_RUN_Z2,
        40,
        Effort.MODERATE,
    )


def test_decline_full_gym_against_veto_is_flagged_and_proposal_unchanged() -> None:
    baseline = decide_daily(saved_kind="strength", safety=VETO, decision=Decision.ACCEPT)
    result = decide_daily(
        saved_kind="strength",
        safety=VETO,
        decision=Decision.DECLINE,
        alternative=Alternative.FULL_GYM,
        duration_min=60,
        effort=Effort.DEMANDING,
    )
    assert result.against_recommendation
    assert result.proposed_kind == baseline.proposed_kind == "rest"


def test_decline_without_veto_keeps_plan() -> None:
    result = decide_daily(saved_kind="quality_run", safety=FREE, decision=Decision.DECLINE)
    assert result.proposed_kind == "quality_run"
    assert not result.adjusted_by_safety
    assert not result.against_recommendation


def test_moderate_limit_swaps_intensity_to_easy_run() -> None:
    result = decide_daily(saved_kind="interval_run", safety=MODULATE, decision=Decision.ACCEPT)
    assert result.proposed_kind == "easy_run"
    assert result.adjusted_by_safety


def test_logging_within_limit_is_not_against_recommendation() -> None:
    result = decide_daily(
        saved_kind="easy_run",
        safety=MODULATE,
        decision=Decision.DECLINE,
        alternative=Alternative.EASY_RUN_Z2,
        duration_min=30,
        effort=Effort.LIGHT,
    )
    assert not result.against_recommendation


def test_keep_plan_does_not_exist() -> None:
    with pytest.raises(InvalidDecisionError):
        parse_decision("keep_plan")
    assert parse_decision("accept") is Decision.ACCEPT


@pytest.mark.parametrize("minutes", [130, -5, 42])
def test_invalid_duration_raises(minutes: int) -> None:
    with pytest.raises(InvalidDurationError):
        decide_daily(
            saved_kind="easy_run",
            safety=FREE,
            decision=Decision.DECLINE,
            alternative=Alternative.WALK,
            duration_min=minutes,
            effort=Effort.LIGHT,
        )


@pytest.mark.parametrize("minutes", [0, 120])
def test_duration_bounds_are_valid(minutes: int) -> None:
    result = decide_daily(
        saved_kind="easy_run",
        safety=FREE,
        decision=Decision.DECLINE,
        alternative=Alternative.WALK,
        duration_min=minutes,
        effort=Effort.LIGHT,
    )
    assert result.log is not None
    assert result.log.duration_min == minutes


def test_incomplete_or_misplaced_alternative_raises() -> None:
    with pytest.raises(InvalidAlternativeError):
        decide_daily(
            saved_kind="rest", safety=FREE, decision=Decision.DECLINE, alternative=Alternative.WALK
        )
    with pytest.raises(InvalidAlternativeError):
        decide_daily(saved_kind="rest", safety=FREE, decision=Decision.DECLINE, duration_min=30)
    with pytest.raises(InvalidAlternativeError):
        decide_daily(
            saved_kind="rest",
            safety=FREE,
            decision=Decision.ACCEPT,
            alternative=Alternative.WALK,
            duration_min=30,
            effort=Effort.LIGHT,
        )


def test_deterministic() -> None:
    args = {"saved_kind": "long_run", "safety": VETO, "decision": Decision.ACCEPT}
    assert decide_daily(**args) == decide_daily(**args)
