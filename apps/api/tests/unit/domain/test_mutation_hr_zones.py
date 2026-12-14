"""Mutation-testing additions for hr_zones: input ranges, error messages and output rounding."""

import pytest

from app.domain.hr_zones import compute_hr_zones
from app.domain.models import DomainValidationError, Sex


def zones(*, age: int = 30, hr_max: float | None = None, hr_rest: float | None = None):
    return compute_hr_zones(age_years=age, sex=Sex.MALE, hr_max=hr_max, hr_rest_7d_mean=hr_rest)


@pytest.mark.parametrize("hr_max", [120.0, 230.0])
def test_hr_max_range_edges_are_accepted(hr_max: float) -> None:
    assert zones(hr_max=hr_max).hr_max_source == "observed"


@pytest.mark.parametrize("hr_max", [119.9, 230.1])
def test_hr_max_outside_range_is_rejected_by_name(hr_max: float) -> None:
    with pytest.raises(DomainValidationError, match=r"^hr_max must be within"):
        zones(hr_max=hr_max)


def test_age_outside_range_is_rejected_by_name() -> None:
    with pytest.raises(DomainValidationError, match=r"^age_years must be within"):
        zones(age=13)


@pytest.mark.parametrize("hr_rest", [30.0, 110.0])
def test_hr_rest_range_edges_are_accepted(hr_rest: float) -> None:
    assert zones(hr_max=200.0, hr_rest=hr_rest).method == "karvonen_hrr"


@pytest.mark.parametrize("hr_rest", [29.9, 110.1])
def test_hr_rest_outside_range_is_rejected_by_name(hr_rest: float) -> None:
    with pytest.raises(DomainValidationError, match=r"^hr_rest must be within"):
        zones(hr_max=200.0, hr_rest=hr_rest)


def test_reserve_below_forty_bpm_has_a_specific_message() -> None:
    with pytest.raises(DomainValidationError, match=r"^hr_max - hr_rest must be >= 40 bpm$"):
        zones(hr_max=140.0, hr_rest=110.0)


def test_reserve_of_exactly_forty_is_accepted() -> None:
    assert zones(hr_max=150.0, hr_rest=110.0).hr_max_used == 150.0


def test_used_hr_values_are_rounded_to_one_decimal() -> None:
    result = zones(hr_max=190.14, hr_rest=50.14)
    assert (result.hr_max_used, result.hr_rest_used) == (190.1, 50.1)
