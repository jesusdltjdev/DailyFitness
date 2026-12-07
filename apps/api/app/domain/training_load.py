"""Cardio load (Edwards TRIMP), systemic load (Foster sRPE), monotony and EWMA ACWR."""

from statistics import fmean, pstdev
from typing import Literal

from app.domain.models import HybridLoadResult, ZoneMinutes
from app.domain.numeric import require_non_negative, round_half_up

type AcwrStatus = Literal["underloaded", "optimal", "caution", "spike", "cold_start"]

ACUTE_LAMBDA = 2.0 / (7 + 1)
CHRONIC_LAMBDA = 2.0 / (28 + 1)
MIN_CHRONIC_LOAD_AU = 30.0
MONOTONY_CAP = 10.0
WINDOW_DAYS = 7


def compute_edwards_trimp(zone_minutes: ZoneMinutes) -> float:
    require_non_negative(**{f"z{zone}_minutes": mins for zone, mins in zone_minutes.items()})
    return round_half_up(float(sum(zone * minutes for zone, minutes in zone_minutes.items())), 1)


def _ewma(loads: tuple[float, ...], smoothing: float) -> float:
    # Day 1 is seeded with the first-week mean (never 0.0) to avoid false spikes.
    value = fmean(loads[:WINDOW_DAYS])
    for load in loads[1:]:
        value = load * smoothing + (1.0 - smoothing) * value
    return value


def _acwr_status(acwr: float | None) -> AcwrStatus:
    if acwr is None:
        return "cold_start"
    if acwr < 0.80:
        return "underloaded"
    if acwr <= 1.30:
        return "optimal"
    return "caution" if acwr <= 1.50 else "spike"


def _monotony_and_strain(week: tuple[float, ...]) -> tuple[float, float, bool]:
    mean, deviation = fmean(week), pstdev(week)
    if deviation > 0:
        monotony, zero_variance = mean / deviation, False
    elif mean > 0:
        monotony, zero_variance = MONOTONY_CAP, True
    else:
        monotony, zero_variance = 0.0, False
    return monotony, sum(week) * monotony, zero_variance


def compute_hybrid_load(
    *,
    daily_systemic_loads: tuple[float, ...],
    today_zone_minutes: ZoneMinutes,
    today_running_srpe: float,
    today_strength_srpe: float,
    strength_loads_last_7d: tuple[float, ...],
    has_leg_strength_24h: bool,
    has_high_or_long_run_24h: bool,
) -> HybridLoadResult:
    """`daily_systemic_loads` is chronological, ends today and includes rest days as 0.0."""
    require_non_negative(
        today_running_srpe=today_running_srpe,
        today_strength_srpe=today_strength_srpe,
        lowest_daily_load=min(daily_systemic_loads, default=0.0),
        lowest_strength_load=min(strength_loads_last_7d, default=0.0),
    )
    ewma_7 = ewma_28 = acwr = monotony = strain = None
    zero_variance = False
    if len(daily_systemic_loads) >= WINDOW_DAYS:
        acute = _ewma(daily_systemic_loads, ACUTE_LAMBDA)
        chronic = _ewma(daily_systemic_loads, CHRONIC_LAMBDA)
        ewma_7, ewma_28 = round_half_up(acute, 2), round_half_up(chronic, 2)
        if chronic >= MIN_CHRONIC_LOAD_AU:
            acwr = round_half_up(acute / chronic, 2)
        raw_monotony, raw_strain, zero_variance = _monotony_and_strain(
            daily_systemic_loads[-WINDOW_DAYS:]
        )
        monotony, strain = round_half_up(raw_monotony, 2), round_half_up(raw_strain, 1)

    return HybridLoadResult(
        edwards_trimp_today=compute_edwards_trimp(today_zone_minutes),
        srpe_running_today=round_half_up(today_running_srpe, 1),
        srpe_strength_today=round_half_up(today_strength_srpe, 1),
        daily_systemic_load_au=round_half_up(today_running_srpe + today_strength_srpe, 1),
        srpe_strength_7d=round_half_up(float(sum(strength_loads_last_7d)), 1),
        ewma_7=ewma_7,
        ewma_28=ewma_28,
        acwr=acwr,
        acwr_status=_acwr_status(acwr),
        monotony_7d=monotony,
        strain_7d=strain,
        monotony_zero_variance=zero_variance,
        interference_high=has_leg_strength_24h and has_high_or_long_run_24h,
    )
