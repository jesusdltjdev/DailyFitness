"""Log-transformed HRV against a personal baseline, resting HR drift and sleep debt."""

from math import log
from statistics import fmean, pstdev, stdev
from typing import Literal

from app.domain.models import HRVMetricType, HRVRecoveryResult, MixedHRVMetricError
from app.domain.numeric import require_positive, round_half_up

type HrvStatus = Literal[
    "calibrating",
    "optimal",
    "suppressed_moderate",
    "suppressed_critical",
    "parasympathetic_saturation_alert",
]

BASELINE_MAX_DAYS = 28
MIN_BASELINE_DAYS = 7
MIN_WEEK_READINGS = 4
MIN_BASELINE_SD = 0.02


def _ln_readings(values: tuple[float | None, ...]) -> list[float]:
    return [log(value) for value in values if value is not None]


def _classify(
    *,
    mean_7d: float,
    z_today: float | None,
    base_mean: float,
    base_sd: float,
    rhr_delta: float | None,
) -> HrvStatus:
    if mean_7d < base_mean - base_sd or (z_today is not None and z_today < -1.5):
        return "suppressed_critical"
    if mean_7d < base_mean - 0.5 * base_sd:
        return "suppressed_moderate"
    if mean_7d > base_mean + base_sd and rhr_delta is not None and rhr_delta >= 5.0:
        return "parasympathetic_saturation_alert"
    return "optimal"


def _optional_round(value: float | None, digits: int) -> float | None:
    return None if value is None else round_half_up(value, digits)


def _band(mean: float, half_width: float) -> tuple[float, float]:
    return round_half_up(mean - half_width, 2), round_half_up(mean + half_width, 2)


def compute_hrv_recovery(
    *,
    hrv_metric_type: HRVMetricType,
    series_metric_types: tuple[HRVMetricType, ...],
    hrv_ms_history: tuple[float | None, ...],
    hr_rest_today: float | None,
    hr_rest_baseline: float | None,
    sleep_hours_last_7d: tuple[float | None, ...],
    target_sleep_hours: float = 8.0,
) -> HRVRecoveryResult:
    """`hrv_ms_history` is chronological and ends today (None = missing night)."""
    if any(metric != hrv_metric_type for metric in series_metric_types):
        raise MixedHRVMetricError("RMSSD and SDNN readings cannot be mixed")
    require_positive(target_sleep_hours=target_sleep_hours)
    require_positive(**{f"hrv_ms_{i}": v for i, v in enumerate(hrv_ms_history) if v is not None})

    today_ms = hrv_ms_history[-1] if hrv_ms_history else None
    ln_today = None if today_ms is None else log(today_ms)
    week = _ln_readings(hrv_ms_history[-7:])
    baseline = _ln_readings(hrv_ms_history[-(BASELINE_MAX_DAYS + 1) : -1])
    mean_7d = fmean(week) if week else None
    cv_7d = pstdev(week) / mean_7d * 100.0 if mean_7d else None
    rhr_delta = (
        None
        if hr_rest_today is None or hr_rest_baseline is None
        else round_half_up(hr_rest_today - hr_rest_baseline, 1)
    )
    slept = [hours for hours in sleep_hours_last_7d[-7:] if hours is not None]
    sleep_debt = sum(max(0.0, target_sleep_hours - hours) for hours in slept) if slept else None

    base_mean = base_sd = swc1 = swc2 = z_today = z_7d = None
    status: HrvStatus = "calibrating"
    if len(baseline) >= MIN_BASELINE_DAYS and mean_7d is not None:
        base_mean = fmean(baseline)
        base_sd = max(stdev(baseline), MIN_BASELINE_SD)
        swc1, swc2 = _band(base_mean, 0.5 * base_sd), _band(base_mean, base_sd)
        z_today = None if ln_today is None else (ln_today - base_mean) / base_sd
        z_7d = (mean_7d - base_mean) / base_sd
        status = _classify(
            mean_7d=mean_7d,
            z_today=z_today,
            base_mean=base_mean,
            base_sd=base_sd,
            rhr_delta=rhr_delta,
        )

    return HRVRecoveryResult(
        hrv_metric_type=hrv_metric_type,
        ln_hrv_today=_optional_round(ln_today, 2),
        ln_hrv_7d_mean=_optional_round(mean_7d, 2),
        cv_7d_pct=_optional_round(cv_7d, 2),
        low_confidence=len(week) < MIN_WEEK_READINGS,
        baseline_mean=_optional_round(base_mean, 2),
        baseline_sd=_optional_round(base_sd, 2),
        baseline_window_days=len(baseline),
        swc1_range=swc1,
        swc2_range=swc2,
        z_score_today=_optional_round(z_today, 2),
        z_score_7d=_optional_round(z_7d, 2),
        rhr_delta_bpm=rhr_delta,
        sleep_debt_7d_hours=_optional_round(sleep_debt, 2),
        hrv_status=status,
    )
