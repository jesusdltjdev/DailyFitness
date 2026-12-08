"""Green, amber and red ranges of the Salud screens (math engine section 2.9)."""

from typing import Literal

from app.domain.numeric import require_non_negative, require_positive

type HealthBand = Literal["green", "amber", "red"]

# The same limits that make the guardrails veto intensity (section 4).
SHORT_SLEEP_HOURS = 5.0
HR_REST_RAISED_BPM = 5.0
HR_REST_HIGH_BPM = 10.0


def sleep_band(*, sleep_hours: float | None, target_sleep_hours: float) -> HealthBand | None:
    require_positive(target_sleep_hours=target_sleep_hours)
    if sleep_hours is None:
        return None
    require_non_negative(sleep_hours=sleep_hours)
    if sleep_hours < SHORT_SLEEP_HOURS:
        return "red"
    return "green" if sleep_hours >= target_sleep_hours else "amber"


def resting_hr_band(delta_bpm: float | None) -> HealthBand | None:
    """`delta_bpm` is today minus the personal baseline; a lower value is never flagged."""
    if delta_bpm is None:
        return None
    if delta_bpm >= HR_REST_HIGH_BPM:
        return "red"
    return "amber" if delta_bpm >= HR_REST_RAISED_BPM else "green"
