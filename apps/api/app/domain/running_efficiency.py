"""Efficiency Factor and aerobic decoupling (Pa:Hr) on completed runs."""

from statistics import fmean, pstdev
from typing import Literal

from app.domain.models import (
    DomainValidationError,
    RunningEfficiencyInput,
    RunningEfficiencyResult,
)
from app.domain.numeric import require_positive, require_range, round_half_up

type PaHrStatus = Literal["optimal", "moderate_drift", "drift_alert", "not_applicable"]


def _efficiency(distance_m: float, duration_min: float, hr_avg: float) -> float:
    require_positive(distance_m=distance_m, duration_min=duration_min, hr_avg=hr_avg)
    return distance_m / duration_min / hr_avg


def compute_speed_cv(speeds: list[float]) -> float | None:
    """Population coefficient of variation of the recorded speeds.

    None when it is undefined (fewer than two samples, no movement) or above 1.0.
    """
    if any(speed < 0 for speed in speeds):
        raise DomainValidationError("speeds must be >= 0")
    if len(speeds) < 2 or (mean := fmean(speeds)) == 0:
        return None
    # The limit applies to the raw value: 1.00001 is over 1.0 even though it rounds to 1.0.
    speed_cv = pstdev(speeds, mean) / mean
    return round_half_up(speed_cv, 4) if speed_cv <= 1.0 else None


def _half_efficiencies(payload: RunningEfficiencyInput) -> tuple[float, float] | None:
    halves = (
        (payload.half1_distance_m, payload.half1_duration_min, payload.half1_hr_avg),
        (payload.half2_distance_m, payload.half2_duration_min, payload.half2_hr_avg),
    )
    if any(value is None for half in halves for value in half):
        return None
    first, second = (_efficiency(*half) for half in halves)
    return first, second


def _is_steady_aerobic_run(payload: RunningEfficiencyInput) -> bool:
    return (
        not payload.is_interval
        and payload.duration_min >= 45.0
        and payload.speed_cv < 0.10
        and payload.primary_zone == "Z2"
    )


def _status(pa_hr_pct: float) -> PaHrStatus:
    if pa_hr_pct < 5.0:
        return "optimal"
    return "moderate_drift" if pa_hr_pct <= 8.0 else "drift_alert"


def compute_running_efficiency(payload: RunningEfficiencyInput) -> RunningEfficiencyResult:
    require_range("speed_cv", payload.speed_cv, 0.0, 1.0)
    overall = _efficiency(payload.distance_m, payload.duration_min, payload.hr_avg)
    halves = _half_efficiencies(payload) if _is_steady_aerobic_run(payload) else None
    ef_half1 = ef_half2 = pa_hr_pct = None
    status: PaHrStatus = "not_applicable"
    if halves is not None:
        first, second = halves
        ef_half1, ef_half2 = round_half_up(first, 2), round_half_up(second, 2)
        pa_hr_pct = round_half_up((first - second) / first * 100.0, 2)
        status = _status(pa_hr_pct)

    return RunningEfficiencyResult(
        speed_m_per_min=round_half_up(payload.distance_m / payload.duration_min, 2),
        ef_overall=round_half_up(overall, 2),
        ef_half1=ef_half1,
        ef_half2=ef_half2,
        pa_hr_pct=pa_hr_pct,
        pa_hr_status=status,
    )
