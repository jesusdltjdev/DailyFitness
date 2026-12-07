"""Heart rate zones Z1-Z5: Karvonen %HRR with Tanaka/Gulati and %HRmax fallbacks."""

from typing import Literal

from app.domain.models import DomainValidationError, HRZoneRange, HRZonesResult, Sex, Zone
from app.domain.numeric import require_range, round_half_up

ZONE_BOUNDS: tuple[tuple[Zone, float, float], ...] = (
    ("Z1", 0.50, 0.60),
    ("Z2", 0.60, 0.70),
    ("Z3", 0.70, 0.80),
    ("Z4", 0.80, 0.90),
    ("Z5", 0.90, 1.00),
)
MIN_HR_RESERVE = 40.0


def _resolve_hr_max(
    age_years: int, sex: Sex, hr_max: float | None
) -> tuple[float, Literal["observed", "tanaka_estimated", "gulati_estimated"]]:
    if hr_max is not None:
        require_range("hr_max", hr_max, 120.0, 230.0)
        return hr_max, "observed"
    if sex is Sex.FEMALE:
        return 206.0 - 0.88 * age_years, "gulati_estimated"
    return 208.0 - 0.7 * age_years, "tanaka_estimated"


def compute_hr_zones(
    *,
    age_years: int,
    sex: Sex,
    hr_max: float | None,
    hr_rest_7d_mean: float | None,
) -> HRZonesResult:
    require_range("age_years", age_years, 14, 90)
    maximum, source = _resolve_hr_max(age_years, sex, hr_max)
    floor = 0.0
    if hr_rest_7d_mean is not None:
        require_range("hr_rest", hr_rest_7d_mean, 30.0, 110.0)
        if maximum - hr_rest_7d_mean < MIN_HR_RESERVE:
            raise DomainValidationError("hr_max - hr_rest must be >= 40 bpm")
        floor = hr_rest_7d_mean

    def bound(fraction: float) -> float:
        return round_half_up(floor + fraction * (maximum - floor), 1)

    return HRZonesResult(
        method="percent_hr_max" if hr_rest_7d_mean is None else "karvonen_hrr",
        hr_max_used=round_half_up(maximum, 1),
        hr_max_source=source,
        hr_rest_used=None if hr_rest_7d_mean is None else round_half_up(hr_rest_7d_mean, 1),
        zones=tuple(HRZoneRange(zone, bound(low), bound(high)) for zone, low, high in ZONE_BOUNDS),
    )
