"""Mutation-testing additions for health_trends: window edges, rounding digits, month edges."""

from dataclasses import FrozenInstanceError
from datetime import date, timedelta
from math import exp, log

import pytest

from app.domain.health_trends import (
    HealthTrends,
    MonthConsistency,
    NightReading,
    compute_health_trends,
    compute_month_consistency,
)

AS_OF = date(2026, 3, 10)


# Python 3.14.4 (CI) raises TypeError here, 3.14.6 FrozenInstanceError (slotted frozen dataclass).
FROZEN_ERRORS = (FrozenInstanceError, TypeError)


def night(days_ago: int, sleep=None, hrv=None, rhr=None, steps=None) -> NightReading:
    return NightReading(AS_OF - timedelta(days=days_ago), sleep, hrv, rhr, steps)


def trends(*nights: NightReading, band=None) -> HealthTrends:
    return compute_health_trends(nights=nights, as_of=AS_OF, ln_hrv_band=band)


def test_month_window_is_exactly_thirty_days() -> None:
    """Kills health_trends #1 (31 days): the night 30 days back is out, 29 days back is in."""
    result = trends(night(30, hrv=300.0), night(29, hrv=90.0))
    assert result.hrv_peak_30d_ms == 90.0


def test_every_average_is_rounded_to_its_own_precision() -> None:
    """Kills #28 #30 #33 #35 #37 #25 #40 (rounding digits of each figure)."""
    result = trends(
        night(0, sleep=6.0, hrv=70.0, rhr=48.04, steps=1001),
        night(1, sleep=7.123, hrv=60.14, rhr=50.04, steps=1000),
        night(2, rhr=51.0),
        band=(log(54.37), 4.1),
    )
    assert result.sleep_avg_7d_hours == 6.56
    assert result.hrv_avg_7d_ms == 65.1
    assert result.hrv_band_ms == (54.4, round(exp(4.1), 1))
    assert result.hr_rest_avg_30d_bpm == 49.7
    assert result.hr_rest_delta_bpm == -2.5
    assert (result.steps_total_7d, result.steps_avg_7d) == (2001, 1001)


def test_delta_needs_both_today_and_earlier_nights() -> None:
    """Kills #23 (or -> and): today without earlier nights, and earlier nights without today."""
    assert trends(night(0, rhr=50.0)).hr_rest_delta_bpm is None
    assert trends(night(0), night(1, rhr=50.0)).hr_rest_delta_bpm is None


def test_band_is_converted_back_from_ln_milliseconds() -> None:
    assert trends(band=(log(60), log(75))).hrv_band_ms == (60.0, 75.0)


@pytest.mark.parametrize(
    "record", [night(0), HealthTrends(*(None,) * 10), MonthConsistency((), 0, 0.0)]
)
def test_records_are_frozen(record: object) -> None:
    """Kills #2 #3 #4 (frozen=True)."""
    with pytest.raises(FROZEN_ERRORS):
        record.__setattr__("extra", 1)


def test_month_runs_from_the_first_to_today_inclusive() -> None:
    """Kills #42 #43 (first of the month counts) and #45 (today counts)."""
    sessions = (date(2026, 2, 28), date(2026, 3, 1), date(2026, 3, 10), date(2026, 3, 11))
    result = compute_month_consistency(session_dates=sessions, as_of=AS_OF)
    assert result.active_dates == (date(2026, 3, 1), date(2026, 3, 10))
    assert result.sessions == 2


def test_weekly_rate_is_rounded_to_one_decimal() -> None:
    """Kills #49: 4 active days by the 9th is 3.111 per week."""
    days = tuple(date(2026, 3, d) for d in (1, 3, 5, 9))
    result = compute_month_consistency(session_dates=days, as_of=date(2026, 3, 9))
    assert result.active_days_per_week == 3.1
