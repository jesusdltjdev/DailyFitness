"""Mutation-testing additions for daily_decision: closed options, partial inputs, messages."""

from dataclasses import FrozenInstanceError

import pytest

from app.domain.daily_decision import (
    ALTERNATIVE_ZONE,
    Alternative,
    AlternativeLog,
    DailyDecisionResult,
    Decision,
    Effort,
    InvalidAlternativeError,
    decide_daily,
)
from app.domain.models import SafetyDecision

FREE = SafetyDecision((), True, "Z5", 10, 0, False)


def test_closed_option_values_are_the_wire_values() -> None:
    assert [a.value for a in Alternative] == ["rest", "mobility", "walk", "easy_run_z2", "full_gym"]
    assert [e.value for e in Effort] == ["light", "moderate", "demanding", "maximal"]
    assert [d.value for d in Decision] == ["accept", "decline"]


def test_each_alternative_reaches_its_exact_zone() -> None:
    assert ALTERNATIVE_ZONE == {
        Alternative.REST: "REST",
        Alternative.MOBILITY: "Z1",
        Alternative.WALK: "Z1",
        Alternative.EASY_RUN_Z2: "Z2",
        Alternative.FULL_GYM: "Z5",
    }


def test_results_are_immutable_and_slotted() -> None:
    log = AlternativeLog(Alternative.WALK, 30, Effort.LIGHT, False)
    result = DailyDecisionResult("rest", "rest", False, False, None)
    for value, attribute in ((log, "duration_min"), (result, "saved_kind")):
        with pytest.raises(FrozenInstanceError):
            setattr(value, attribute, 1)
        assert not hasattr(value, "__dict__")


@pytest.mark.parametrize("extra", [{"duration_min": 30}, {"effort": Effort.LIGHT}])
def test_duration_or_effort_without_an_alternative_is_rejected(extra: dict) -> None:
    with pytest.raises(InvalidAlternativeError, match=r"^duration and effort need an alternative$"):
        decide_daily(saved_kind="rest", safety=FREE, decision=Decision.DECLINE, **extra)


@pytest.mark.parametrize("extra", [{"duration_min": 30}, {"effort": Effort.LIGHT}, {}])
def test_an_alternative_needs_both_duration_and_effort(extra: dict) -> None:
    with pytest.raises(
        InvalidAlternativeError, match=r"^an alternative needs duration and effort$"
    ):
        decide_daily(
            saved_kind="rest",
            safety=FREE,
            decision=Decision.DECLINE,
            alternative=Alternative.WALK,
            **extra,
        )


@pytest.mark.parametrize(
    "extra",
    [{"alternative": Alternative.WALK}, {"duration_min": 30}, {"effort": Effort.LIGHT}],
)
def test_accepting_takes_no_alternative_detail_at_all(extra: dict) -> None:
    with pytest.raises(InvalidAlternativeError, match=r"^accepting takes no alternative$"):
        decide_daily(saved_kind="rest", safety=FREE, decision=Decision.ACCEPT, **extra)
