"""Validation helpers reject NaN and infinities like any out-of-bounds value (audit O-7).

Case | Input | Expected
require_positive / require_non_negative / require_range | nan, inf, -inf | DomainValidationError
same helpers | finite valid value | no error
compute_hrv_recovery | a NaN reading | DomainValidationError, never a status
"""

import math

import pytest

from app.domain.hrv_recovery import compute_hrv_recovery
from app.domain.models import DomainValidationError, HRVMetricType
from app.domain.numeric import require_non_negative, require_positive, require_range

NOT_FINITE = [math.nan, math.inf, -math.inf]


@pytest.mark.parametrize("value", NOT_FINITE)
def test_require_positive_rejects_non_finite(value: float) -> None:
    with pytest.raises(DomainValidationError):
        require_positive(x=value)


@pytest.mark.parametrize("value", NOT_FINITE)
def test_require_non_negative_rejects_non_finite(value: float) -> None:
    with pytest.raises(DomainValidationError):
        require_non_negative(x=value)


@pytest.mark.parametrize("value", NOT_FINITE)
def test_require_range_rejects_non_finite(value: float) -> None:
    with pytest.raises(DomainValidationError):
        require_range("x", value, 0.0, 10.0)


def test_finite_values_still_pass() -> None:
    require_positive(x=1e-9)
    require_non_negative(x=0.0)
    require_range("x", 10.0, 0.0, 10.0)


def test_a_nan_hrv_reading_is_an_input_error() -> None:
    with pytest.raises(DomainValidationError):
        compute_hrv_recovery(
            hrv_metric_type=HRVMetricType.RMSSD,
            series_metric_types=(),
            hrv_ms_history=(50.0,) * 10 + (math.nan,),
            hr_rest_today=None,
            hr_rest_baseline=None,
            sleep_hours_last_7d=(),
        )
