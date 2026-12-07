from datetime import date, timedelta
from math import log

from app.domain.health_trends import (
    NightReading,
    compute_health_trends,
    compute_month_consistency,
)

AS_OF = date(2026, 3, 10)


def night(days_ago: int, sleep=None, hrv=None, rhr=None) -> NightReading:
    return NightReading(AS_OF - timedelta(days=days_ago), sleep, hrv, rhr)


def test_trends_use_their_own_windows():
    trends = compute_health_trends(
        nights=(
            night(40, hrv=200.0),
            night(10, sleep=4.0, hrv=90.0, rhr=50.0),
            night(1, sleep=7.0, hrv=60.0, rhr=52.0),
            night(0, sleep=8.0, hrv=70.0, rhr=48.0),
        ),
        as_of=AS_OF,
        ln_hrv_band=(log(60), log(75)),
    )

    assert trends.sleep_avg_7d_hours == 7.5
    assert trends.hrv_avg_7d_ms == 65.0
    assert trends.hrv_peak_30d_ms == 90.0
    assert trends.hrv_band_ms == (60.0, 75.0)
    assert trends.hr_rest_avg_30d_bpm == 50.0
    assert trends.hr_rest_delta_bpm == -3.0
    assert trends.hr_rest_range_30d_bpm == (48.0, 52.0)


def test_missing_data_stays_none():
    trends = compute_health_trends(nights=(night(0),), as_of=AS_OF, ln_hrv_band=None)

    assert set(vars(trends).values()) == {None}


def test_month_consistency_counts_days_and_sessions_to_date():
    result = compute_month_consistency(
        session_dates=(date(2026, 2, 28), date(2026, 3, 2), date(2026, 3, 2), date(2026, 3, 9)),
        as_of=AS_OF,
    )

    assert result.active_dates == (date(2026, 3, 2), date(2026, 3, 9))
    assert result.sessions == 3
    assert result.active_days_per_week == 1.4
