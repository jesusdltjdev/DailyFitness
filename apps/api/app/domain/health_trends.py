"""Descriptive trends over recent nights and monthly training consistency."""

from dataclasses import dataclass
from datetime import date, timedelta
from math import exp
from statistics import fmean

from app.domain.health_bands import HealthBand, resting_hr_band
from app.domain.numeric import round_half_up

WEEK_DAYS = 7
TREND_DAYS = 30


@dataclass(frozen=True)
class NightReading:
    date: date
    sleep_hours: float | None
    hrv_ms: float | None
    hr_rest_bpm: float | None
    steps: int | None = None


@dataclass(frozen=True)
class HealthTrends:
    sleep_avg_7d_hours: float | None
    hrv_avg_7d_ms: float | None
    hrv_peak_30d_ms: float | None
    hrv_band_ms: tuple[float, float] | None
    hr_rest_avg_30d_bpm: float | None
    hr_rest_delta_bpm: float | None
    hr_rest_band: HealthBand | None
    hr_rest_range_30d_bpm: tuple[float, float] | None
    steps_total_7d: int | None
    steps_avg_7d: int | None


@dataclass(frozen=True)
class MonthConsistency:
    active_dates: tuple[date, ...]
    sessions: int
    active_days_per_week: float


def _mean(values: list[float], digits: int) -> float | None:
    return round_half_up(fmean(values), digits) if values else None


def compute_health_trends(
    *,
    nights: tuple[NightReading, ...],
    as_of: date,
    ln_hrv_band: tuple[float, float] | None,
) -> HealthTrends:
    """The resting HR delta compares `as_of` with the mean of the previous nights."""

    def recent(days: int) -> list[NightReading]:
        start = as_of - timedelta(days=days - 1)
        return [n for n in nights if start <= n.date <= as_of]

    week, month = recent(WEEK_DAYS), recent(TREND_DAYS)
    hrv_month = [n.hrv_ms for n in month if n.hrv_ms is not None]
    rhr_month = [n.hr_rest_bpm for n in month if n.hr_rest_bpm is not None]
    previous = [n.hr_rest_bpm for n in month if n.date < as_of and n.hr_rest_bpm is not None]
    today = next((n.hr_rest_bpm for n in month if n.date == as_of), None)
    steps = [n.steps for n in week if n.steps is not None]
    delta = None if today is None or not previous else round_half_up(today - fmean(previous), 1)
    return HealthTrends(
        sleep_avg_7d_hours=_mean([n.sleep_hours for n in week if n.sleep_hours is not None], 2),
        hrv_avg_7d_ms=_mean([n.hrv_ms for n in week if n.hrv_ms is not None], 1),
        hrv_peak_30d_ms=max(hrv_month, default=None),
        # The recovery band is computed on ln(ms): convert it back to milliseconds.
        hrv_band_ms=None
        if ln_hrv_band is None
        else (round_half_up(exp(ln_hrv_band[0]), 1), round_half_up(exp(ln_hrv_band[1]), 1)),
        hr_rest_avg_30d_bpm=_mean(rhr_month, 1),
        hr_rest_delta_bpm=delta,
        hr_rest_band=resting_hr_band(delta),
        hr_rest_range_30d_bpm=(min(rhr_month), max(rhr_month)) if rhr_month else None,
        steps_total_7d=sum(steps) if steps else None,
        steps_avg_7d=int(round_half_up(fmean(steps), 0)) if steps else None,
    )


def compute_month_consistency(*, session_dates: tuple[date, ...], as_of: date) -> MonthConsistency:
    """Month to date. One date per session; weekly rate uses at least one full week."""
    in_month = [d for d in session_dates if as_of.replace(day=1) <= d <= as_of]
    active = tuple(sorted(set(in_month)))
    weeks = max(as_of.day, WEEK_DAYS) / WEEK_DAYS
    return MonthConsistency(
        active_dates=active,
        sessions=len(in_month),
        active_days_per_week=round_half_up(len(active) / weeks, 1),
    )
