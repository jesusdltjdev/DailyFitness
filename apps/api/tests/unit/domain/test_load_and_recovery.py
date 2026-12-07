from math import exp, log
from statistics import fmean, stdev

import pytest
from builders import decide, hrv, load

from app.domain.hrv_recovery import compute_hrv_recovery
from app.domain.models import (
    DomainValidationError,
    HRVMetricType,
    MixedHRVMetricError,
    SafetyFlag,
)


def test_tc06_cardio_and_systemic_lanes_stay_separate() -> None:
    result = load(
        today_zone_minutes={1: 5, 2: 25, 3: 15, 4: 10, 5: 0},
        today_running_srpe=385.0,
        today_strength_srpe=400.0,
        has_leg_strength_24h=True,
        has_high_or_long_run_24h=True,
    )

    assert result.edwards_trimp_today == 140.0
    assert result.daily_systemic_load_au == 785.0
    assert result.interference_high
    assert SafetyFlag.HYBRID_SPACING in decide(load=result).flags


def test_tc07_constant_load_is_stable() -> None:
    result = load((300.0,) * 14)

    assert (result.ewma_7, result.ewma_28, result.acwr) == (300.0, 300.0, 1.00)
    assert (result.acwr_status, result.monotony_7d) == ("optimal", 10.0)
    assert result.monotony_zero_variance


def test_tc08_two_days_of_history_is_cold_start() -> None:
    result = load((250.0, 300.0))
    decision = decide(load=result, history_days=2)

    assert (result.acwr, result.acwr_status) == (None, "cold_start")
    assert decision.flags == (SafetyFlag.COLD_START_SAFE,)
    assert (decision.max_allowed_zone, decision.max_allowed_rpe) == ("Z3", 7)


def test_tc09_load_spike() -> None:
    result = load((200.0,) * 10 + (600.0,) * 4)
    decision = decide(load=result, last_session_rpe=9)

    assert (result.ewma_7, result.ewma_28, result.acwr) == (473.44, 299.45, 1.58)
    assert result.acwr_status == "spike"
    assert SafetyFlag.OVERLOAD_SPIKE in decision.flags
    # RPE 9 also fires VETO_Z4_Z5, so the stricter Z1 applies (the TC-09 table says Z2).
    assert (decision.allow_z4_z5, decision.max_allowed_zone) == (False, "Z1")


def test_load_spike_without_rpe_veto_caps_at_z2() -> None:
    decision = decide(load=load((200.0,) * 10 + (600.0,) * 4), last_session_rpe=8)

    assert decision.flags == (SafetyFlag.OVERLOAD_SPIKE,)
    assert (decision.max_allowed_zone, decision.max_allowed_rpe) == ("Z2", 6)


@pytest.mark.parametrize(
    ("loads", "status"),
    [
        ((400.0,) * 10 + (100.0,) * 4, "underloaded"),
        ((200.0,) * 10 + (400.0,) * 4, "caution"),
        ((10.0,) * 14, "cold_start"),
    ],
)
def test_acwr_bands(loads: tuple[float, ...], status: str) -> None:
    assert load(loads).acwr_status == status


def test_rest_week_has_zero_monotony() -> None:
    result = load((0.0,) * 14)

    assert (result.monotony_7d, result.strain_7d, result.monotony_zero_variance) == (0, 0, False)


def test_negative_load_is_rejected() -> None:
    with pytest.raises(DomainValidationError):
        load((-1.0,) * 14)


def baseline_ms(mean: float = 4.20, sd: float = 0.10) -> tuple[float, ...]:
    """13 readings whose ln values have exactly this mean and sample deviation."""
    pattern = [-1.0, 1.0] * 6 + [0.0]
    scale = sd / stdev(pattern)
    return tuple(exp(mean + value * scale) for value in pattern)


def analyse(history: tuple[float | None, ...], **overrides: object):
    arguments = {
        "hrv_metric_type": HRVMetricType.RMSSD,
        "series_metric_types": (HRVMetricType.RMSSD,) * len(history),
        "hrv_ms_history": history,
        "hr_rest_today": 52.0,
        "hr_rest_baseline": 52.0,
        "sleep_hours_last_7d": (8.0,) * 7,
    }
    return compute_hrv_recovery(**(arguments | overrides))


def test_tc10_critical_suppression_vetoes_high_intensity() -> None:
    # The table's 7-day mean of 4.02 cannot coexist with its baseline, so it is not asserted.
    history = (*baseline_ms(), 52.0)
    result = analyse(history, hr_rest_today=58.0, sleep_hours_last_7d=(4.2,))
    decision = decide(hrv=result, sleep_hours_today=4.2)
    week_mean = fmean(log(value) for value in history[-7:])

    assert (result.baseline_mean, result.baseline_sd) == (4.20, 0.10)
    assert result.hrv_status == "suppressed_critical"
    assert result.z_score_7d == pytest.approx((week_mean - 4.20) / 0.10, abs=0.01)
    assert (result.rhr_delta_bpm, result.sleep_debt_7d_hours) == (6.0, 3.8)
    assert SafetyFlag.VETO_Z4_Z5 in decision.flags
    assert (decision.allow_z4_z5, decision.max_allowed_zone) == (False, "Z1")


def test_tc11_mixed_metrics_are_rejected() -> None:
    series = (HRVMetricType.RMSSD,) * 10 + (HRVMetricType.SDNN,)

    with pytest.raises(MixedHRVMetricError):
        analyse((60.0,) * 11, series_metric_types=series)


@pytest.mark.parametrize(
    ("week_ln", "rhr_today", "status"),
    [
        (4.13, 52.0, "suppressed_moderate"),
        (4.36, 57.0, "parasympathetic_saturation_alert"),
        (4.36, 52.0, "optimal"),
    ],
)
def test_hrv_status_bands(week_ln: float, rhr_today: float, status: str) -> None:
    # 22 prior days alternating around 4.20, then a full week at the level under test.
    older = tuple(exp(4.20 + (0.1 if day % 2 else -0.1)) for day in range(22))
    result = analyse((*older, *(exp(week_ln),) * 7), hr_rest_today=rhr_today)

    assert result.hrv_status == status


def test_short_history_is_calibrating() -> None:
    result = analyse((60.0, None, 61.0), hr_rest_today=None, sleep_hours_last_7d=(None,))

    assert (result.hrv_status, result.swc1_range, result.z_score_7d) == ("calibrating", None, None)
    assert (result.rhr_delta_bpm, result.sleep_debt_7d_hours) == (None, None)


def test_flat_sensor_uses_the_deviation_floor() -> None:
    assert hrv().baseline_sd == 0.02


def test_non_positive_hrv_is_rejected() -> None:
    with pytest.raises(DomainValidationError):
        analyse((0.0,) * 10)
