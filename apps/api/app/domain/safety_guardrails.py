"""Binding pre-LLM safety flags. When several fire, the most restrictive limit wins."""

from dataclasses import dataclass
from typing import Literal

from app.domain.models import (
    AthleteLevel,
    HRVRecoveryResult,
    HybridLoadResult,
    NutritionPlanResult,
    RunningEfficiencyResult,
    SafetyDecision,
    SafetyFlag,
)

type ZoneCeiling = Literal["REST", "Z1", "Z2", "Z3", "Z5"]

ZONE_ORDER: tuple[ZoneCeiling, ...] = ("REST", "Z1", "Z2", "Z3", "Z5")


@dataclass(frozen=True, slots=True)
class _Limit:
    zone: ZoneCeiling = "Z5"
    rpe: int = 10
    volume_reduction_pct: int = 0


LIMITS = {
    SafetyFlag.SEVERE_BIOMETRIC_ANOMALY: _Limit("REST", 0, 100),
    SafetyFlag.VETO_Z4_Z5: _Limit("Z1", 3),
    SafetyFlag.OVERLOAD_SPIKE: _Limit("Z2", 6, 20),
    SafetyFlag.MODULATE_TO_Z2: _Limit("Z2", 6, 20),
    SafetyFlag.COLD_START_SAFE: _Limit("Z3", 7),
}


# Flags that leave no training today: the day becomes rest or mobility.
P0_FLAGS = frozenset(
    {SafetyFlag.SEVERE_BIOMETRIC_ANOMALY, SafetyFlag.VETO_Z4_Z5, SafetyFlag.OVERLOAD_SPIKE}
)


def _at_least(value: float | None, threshold: float) -> bool:
    return value is not None and value >= threshold


def _above(value: float | None, threshold: float) -> bool:
    return value is not None and value > threshold


def _below(value: float | None, threshold: float) -> bool:
    return value is not None and value < threshold


def evaluate_safety_guardrails(
    *,
    history_days: int,
    hrv: HRVRecoveryResult,
    load: HybridLoadResult,
    running_eff: RunningEfficiencyResult | None,
    nutrition: NutritionPlanResult,
    sleep_hours_today: float | None,
    sleep_3d_avg: float | None,
    last_session_rpe: int | None,
    post_session_rating: int | None = None,
    runner_level: AthleteLevel = "experienced",
) -> SafetyDecision:
    # `sleep_3d_avg` is part of the contract, but its clause in the spec is already
    # covered by the unconditional "slept under 5 h" veto.
    critical = hrv.hrv_status == "suppressed_critical"
    # User decision 2026-12-07 (kept 2026-12-08): drift never limits a beginner runner.
    drift = (
        runner_level != "beginner"
        and running_eff is not None
        and _above(running_eff.pa_hr_pct, 8.0)
    )

    severe = critical and (
        _at_least(hrv.rhr_delta_bpm, 12.0)
        or (_below(sleep_hours_today, 4.0) and post_session_rating == 1)
    )
    veto = (
        _below(sleep_hours_today, 5.0)
        or hrv.hrv_status == "parasympathetic_saturation_alert"
        or _at_least(hrv.rhr_delta_bpm, 10.0)
        or _at_least(last_session_rpe, 9)
        or post_session_rating == 1
        or (critical and (_at_least(hrv.rhr_delta_bpm, 5.0) or _above(load.acwr, 1.30)))
        or (drift and (critical or _above(load.acwr, 1.30)))
    )
    overload = _above(load.acwr, 1.50) and (
        _at_least(last_session_rpe, 9) or _above(load.monotony_7d, 2.0)
    )
    modulate = not (severe or veto or overload) and (
        hrv.hrv_status == "suppressed_moderate" or drift
    )
    cold_start = history_days < 7 or load.acwr is None or hrv.hrv_status == "calibrating"

    triggered = (
        (SafetyFlag.SEVERE_BIOMETRIC_ANOMALY, severe),
        (SafetyFlag.VETO_Z4_Z5, veto),
        (SafetyFlag.OVERLOAD_SPIKE, overload),
        (SafetyFlag.MODULATE_TO_Z2, modulate),
        (SafetyFlag.COLD_START_SAFE, cold_start),
        (SafetyFlag.HYBRID_SPACING, load.interference_high),
        (SafetyFlag.REDS_FLOOR, nutrition.reds_floor_triggered),
    )
    return decision_for_flags(tuple(flag for flag, active in triggered if active))


def decision_for_flags(flags: tuple[SafetyFlag, ...]) -> SafetyDecision:
    """The decision a set of raised flags implies: the most restrictive limit wins.
    Only a severe biometric anomaly advises a medical referral."""
    limits = [LIMITS[flag] for flag in flags if flag in LIMITS] or [_Limit()]
    ceiling = min((limit.zone for limit in limits), key=ZONE_ORDER.index)
    return SafetyDecision(
        flags=flags,
        allow_z4_z5=ceiling == "Z5",
        max_allowed_zone=ceiling,
        max_allowed_rpe=min(limit.rpe for limit in limits),
        volume_reduction_pct=max(limit.volume_reduction_pct for limit in limits),
        medical_referral_advisory=SafetyFlag.SEVERE_BIOMETRIC_ANOMALY in flags,
    )
