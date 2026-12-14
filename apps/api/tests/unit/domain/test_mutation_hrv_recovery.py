"""Mutation-testing additions for hrv_recovery: oracle figures, status boundaries, sleep debt."""

from decimal import ROUND_HALF_UP, Decimal
from math import log
from statistics import fmean, pstdev, stdev

import pytest

from app.domain.hrv_recovery import _classify, compute_hrv_recovery
from app.domain.models import HRVMetricType, MixedHRVMetricError

RMSSD = HRVMetricType.RMSSD
HISTORY = (
    62.0, 58.5, 71.2, 66.1, 49.9, 60.3, 64.8, 57.7, 69.4, 61.0,
    55.2, 63.9, 59.1, 67.3, 52.8, 65.5, 58.0, 62.7, 54.4, 48.6,
)  # fmt: skip
SLEEP = (7.0, 6.5, 9.0, 5.25, 8.0, 7.5, 6.1, 4.333)


def rnd(value: float, digits: int) -> float:
    quantum = Decimal(1).scaleb(-digits)
    return float(Decimal(repr(value)).quantize(quantum, rounding=ROUND_HALF_UP))


def compute(history=HISTORY, **overrides):
    args = {
        "hrv_metric_type": RMSSD,
        "series_metric_types": (RMSSD,) * len(history),
        "hrv_ms_history": history,
        "hr_rest_today": 58.04,
        "hr_rest_baseline": 52.0,
        "sleep_hours_last_7d": SLEEP,
    }
    return compute_hrv_recovery(**(args | overrides))


def test_every_figure_matches_an_independent_oracle() -> None:
    """Kills hrv_recovery #37 #39 #54 #55 #56 #62 #64 #66 #74 #75 #85 #88 #89 #91 #92."""
    result = compute()
    ln = [log(v) for v in HISTORY]
    week, baseline = ln[-7:], ln[-29:-1]
    base_mean, base_sd = fmean(baseline), stdev(baseline)
    week_mean = fmean(week)
    debt = sum(max(0.0, 8.0 - h) for h in SLEEP[-7:])

    assert result.ln_hrv_today == rnd(ln[-1], 2)
    assert result.ln_hrv_7d_mean == rnd(week_mean, 2)
    assert result.cv_7d_pct == rnd(pstdev(week) / week_mean * 100.0, 2)
    assert (result.baseline_mean, result.baseline_sd) == (rnd(base_mean, 2), rnd(base_sd, 2))
    assert result.baseline_window_days == len(baseline)
    assert result.swc1_range == (
        rnd(base_mean - 0.5 * base_sd, 2),
        rnd(base_mean + 0.5 * base_sd, 2),
    )
    assert result.swc2_range == (rnd(base_mean - base_sd, 2), rnd(base_mean + base_sd, 2))
    assert result.z_score_today == rnd((ln[-1] - base_mean) / base_sd, 2)
    assert result.z_score_7d == rnd((week_mean - base_mean) / base_sd, 2)
    assert result.rhr_delta_bpm == 6.0
    assert result.sleep_debt_7d_hours == rnd(debt, 2)
    assert result.sleep_debt_7d_hours == 10.32


def test_sleep_debt_ignores_surplus_nights_and_the_eighth_day() -> None:
    """Kills #64 (window 8) and #66 (max floor 0 -> 1): 9 h of sleep owes nothing."""
    result = compute(sleep_hours_last_7d=(0.0, 9.0, 9.0, 9.0, 9.0, 9.0, 9.0, 9.0))
    assert result.sleep_debt_7d_hours == 0.0
    assert compute(sleep_hours_last_7d=(None, None)).sleep_debt_7d_hours is None


def test_mixed_metrics_message_is_exact() -> None:
    """Kills #42."""
    with pytest.raises(MixedHRVMetricError, match=r"^RMSSD and SDNN readings cannot be mixed$"):
        compute(series_metric_types=(HRVMetricType.SDNN,) * len(HISTORY))


def classify(**overrides):
    args = {"mean_7d": 2.0, "z_today": 0.0, "base_mean": 2.0, "base_sd": 1.0, "rhr_delta": 0.0}
    return _classify(**(args | overrides))


def test_critical_boundaries() -> None:
    """Kills #6 (mean exactly one sd below is only moderate) and #10 (z exactly -1.5)."""
    assert classify(mean_7d=1.0) == "suppressed_moderate"
    assert classify(mean_7d=0.99) == "suppressed_critical"
    assert classify(z_today=-1.5) == "optimal"
    assert classify(z_today=-1.51) == "suppressed_critical"


def test_moderate_boundary() -> None:
    """Kills #19 (mean exactly half an sd below is optimal)."""
    assert classify(mean_7d=1.5) == "optimal"
    assert classify(mean_7d=1.49) == "suppressed_moderate"


def test_saturation_needs_mean_above_baseline_plus_sd() -> None:
    """Kills #23 (Add -> Sub) and #24 (strict greater-than)."""
    assert classify(mean_7d=3.01, rhr_delta=5.0) == "parasympathetic_saturation_alert"
    assert classify(mean_7d=3.0, rhr_delta=5.0) == "optimal"
    assert classify(mean_7d=2.5, rhr_delta=5.0) == "optimal"
    assert classify(mean_7d=3.01, rhr_delta=4.9) == "optimal"
