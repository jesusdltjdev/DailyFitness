"""Math engine section 2.9: ranges of the Salud screens."""

import pytest

from app.domain.health_bands import resting_hr_band, sleep_band
from app.domain.models import DomainValidationError


@pytest.mark.parametrize(
    ("hours", "target", "band"),
    [
        (None, 8.0, None),
        (4.99, 8.0, "red"),
        (5.0, 8.0, "amber"),
        (6.0, 8.0, "amber"),
        (7.99, 8.0, "amber"),
        (8.0, 8.0, "green"),
        (9.5, 8.0, "green"),
        # Under 5 h stays red even with the lowest target the schema allows.
        (4.9, 5.0, "red"),
        (5.0, 5.0, "green"),
    ],
)
def test_sleep_band(hours: float | None, target: float, band: str | None) -> None:
    assert sleep_band(sleep_hours=hours, target_sleep_hours=target) == band


@pytest.mark.parametrize(("hours", "target"), [(-1.0, 8.0), (7.0, 0.0)])
def test_sleep_band_rejects_impossible_values(hours: float, target: float) -> None:
    with pytest.raises(DomainValidationError):
        sleep_band(sleep_hours=hours, target_sleep_hours=target)


@pytest.mark.parametrize(
    ("delta", "band"),
    [
        (None, None),
        (-8.0, "green"),
        (0.0, "green"),
        (4.9, "green"),
        (5.0, "amber"),
        (9.9, "amber"),
        (10.0, "red"),
    ],
)
def test_resting_hr_band(delta: float | None, band: str | None) -> None:
    assert resting_hr_band(delta) == band
