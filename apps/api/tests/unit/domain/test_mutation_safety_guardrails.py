"""Mutation-testing additions for safety_guardrails: thresholds, limits table, flag wiring."""

from dataclasses import FrozenInstanceError, replace

import pytest
from builders import decide, hrv, load

from app.domain.models import RunningEfficiencyResult, SafetyFlag
from app.domain.safety_guardrails import LIMITS, _Limit, decision_for_flags


def efficiency(drift_pct: float | None) -> RunningEfficiencyResult:
    return RunningEfficiencyResult(160.0, 1.0, 1.0, 1.0, drift_pct, "optimal")


def with_acwr(acwr: float | None):
    return replace(load(), acwr=acwr)


def test_limit_defaults_do_not_reduce_volume() -> None:
    assert _Limit().volume_reduction_pct == 0
    assert decision_for_flags((SafetyFlag.COLD_START_SAFE,)).volume_reduction_pct == 0
    assert decision_for_flags((SafetyFlag.VETO_Z4_Z5,)).volume_reduction_pct == 0


def test_limit_is_immutable_and_slotted() -> None:
    limit = _Limit()
    with pytest.raises(FrozenInstanceError):
        limit.rpe = 1  # type: ignore[misc]
    assert not hasattr(limit, "__dict__")


@pytest.mark.parametrize(
    ("flag", "zone", "rpe", "volume"),
    [
        (SafetyFlag.SEVERE_BIOMETRIC_ANOMALY, "REST", 0, 100),
        (SafetyFlag.VETO_Z4_Z5, "Z1", 3, 0),
        (SafetyFlag.OVERLOAD_SPIKE, "Z2", 6, 20),
        (SafetyFlag.MODULATE_TO_Z2, "Z2", 6, 20),
        (SafetyFlag.COLD_START_SAFE, "Z3", 7, 0),
    ],
)
def test_each_flag_maps_to_its_exact_limit(
    flag: SafetyFlag, zone: str, rpe: int, volume: int
) -> None:
    decision = decision_for_flags((flag,))
    assert (decision.max_allowed_zone, decision.max_allowed_rpe, decision.volume_reduction_pct) == (
        zone,
        rpe,
        volume,
    )
    assert LIMITS[flag] == _Limit(zone, rpe, volume)  # type: ignore[arg-type]


def test_flags_without_limit_leave_the_defaults() -> None:
    decision = decision_for_flags((SafetyFlag.HYBRID_SPACING,))
    assert (decision.max_allowed_zone, decision.max_allowed_rpe, decision.volume_reduction_pct) == (
        "Z5",
        10,
        0,
    )
    assert decision.allow_z4_z5


@pytest.mark.parametrize(("drift", "expected"), [(8.0, False), (8.1, True)])
def test_drift_threshold_is_strictly_above_eight_percent(drift: float, expected: bool) -> None:
    flags = decide(running_eff=efficiency(drift)).flags
    assert (SafetyFlag.MODULATE_TO_Z2 in flags) is expected


def test_runner_level_defaults_to_a_non_beginner_for_drift() -> None:
    assert SafetyFlag.MODULATE_TO_Z2 in decide(running_eff=efficiency(12.0)).flags
    assert (
        SafetyFlag.MODULATE_TO_Z2
        not in decide(running_eff=efficiency(12.0), runner_level="beginner").flags
    )


def test_critical_hrv_with_a_five_bpm_rise_alone_vetoes() -> None:
    critical = hrv(hrv_status="suppressed_critical", rhr_delta_bpm=5.0)
    assert SafetyFlag.VETO_Z4_Z5 in decide(hrv=critical, load=with_acwr(1.0)).flags
    below = hrv(hrv_status="suppressed_critical", rhr_delta_bpm=4.9)
    assert SafetyFlag.VETO_Z4_Z5 not in decide(hrv=below, load=with_acwr(1.0)).flags


@pytest.mark.parametrize(("acwr", "vetoes"), [(1.3, False), (1.31, True)])
def test_critical_hrv_with_acwr_alone_vetoes_above_one_point_three(
    acwr: float, vetoes: bool
) -> None:
    critical = hrv(hrv_status="suppressed_critical", rhr_delta_bpm=0.0)
    assert (SafetyFlag.VETO_Z4_Z5 in decide(hrv=critical, load=with_acwr(acwr)).flags) is vetoes


def test_overload_needs_a_nine_rpe_session_with_a_high_acwr() -> None:
    flags = decide(load=replace(with_acwr(1.6), monotony_7d=1.0), last_session_rpe=9).flags
    assert SafetyFlag.OVERLOAD_SPIKE in flags
    flags = decide(load=replace(with_acwr(1.6), monotony_7d=1.0), last_session_rpe=8).flags
    assert SafetyFlag.OVERLOAD_SPIKE not in flags


def test_calibrating_hrv_is_a_cold_start_even_with_long_history() -> None:
    decision = decide(history_days=30, hrv=hrv(hrv_status="calibrating"), load=with_acwr(1.0))
    assert SafetyFlag.COLD_START_SAFE in decision.flags
    steady = decide(history_days=30, load=with_acwr(1.0))
    assert SafetyFlag.COLD_START_SAFE not in steady.flags
