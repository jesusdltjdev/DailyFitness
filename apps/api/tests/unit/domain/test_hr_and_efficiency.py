import pytest
from builders import decide

from app.domain.hr_zones import compute_hr_zones
from app.domain.models import DomainValidationError, RunningEfficiencyInput, SafetyFlag, Sex
from app.domain.running_efficiency import compute_running_efficiency, compute_speed_cv


def bounds(result) -> list[tuple[float, float]]:
    return [(zone.min_bpm, zone.max_bpm) for zone in result.zones]


def test_tc01_karvonen_zones() -> None:
    result = compute_hr_zones(age_years=30, sex=Sex.MALE, hr_max=190.0, hr_rest_7d_mean=50.0)

    assert (result.method, result.hr_max_source) == ("karvonen_hrr", "observed")
    assert bounds(result) == [(120, 134), (134, 148), (148, 162), (162, 176), (176, 190)]


def test_tc02_gulati_percent_of_max_fallback() -> None:
    result = compute_hr_zones(age_years=30, sex=Sex.FEMALE, hr_max=None, hr_rest_7d_mean=None)

    assert (result.method, result.hr_max_source) == ("percent_hr_max", "gulati_estimated")
    assert result.hr_max_used == 179.6
    assert bounds(result) == [
        (89.8, 107.8),
        (107.8, 125.7),
        (125.7, 143.7),
        (143.7, 161.6),
        (161.6, 179.6),
    ]


def test_tanaka_estimate_for_non_female() -> None:
    result = compute_hr_zones(age_years=30, sex=Sex.UNSPECIFIED, hr_max=None, hr_rest_7d_mean=None)

    assert (result.hr_max_used, result.hr_max_source) == (187.0, "tanaka_estimated")


@pytest.mark.parametrize(("hr_max", "hr_rest"), [(125.0, 90.0), (300.0, 50.0), (190.0, 20.0)])
def test_impossible_heart_rates_are_rejected(hr_max: float, hr_rest: float) -> None:
    with pytest.raises(DomainValidationError):
        compute_hr_zones(age_years=30, sex=Sex.MALE, hr_max=hr_max, hr_rest_7d_mean=hr_rest)


def steady_run(**overrides: object) -> RunningEfficiencyInput:
    fields = {
        "duration_min": 60.0,
        "distance_m": 12000.0,
        "hr_avg": 141.0,
        "is_interval": False,
        "primary_zone": "Z2",
        "speed_cv": 0.04,
        "half1_distance_m": 5000.0,
        "half1_duration_min": 25.0,
        "half1_hr_avg": 140.0,
        "half2_distance_m": 4900.0,
        "half2_duration_min": 25.0,
        "half2_hr_avg": 142.0,
    }
    return RunningEfficiencyInput(**(fields | overrides))


def test_tc03_optimal_decoupling_raises_no_flags() -> None:
    result = compute_running_efficiency(steady_run())

    assert (result.ef_half1, result.ef_half2) == (1.43, 1.38)
    assert (result.pa_hr_pct, result.pa_hr_status) == (3.38, "optimal")
    assert decide(running_eff=result).flags == ()


def test_tc04_drift_alert_modulates_to_z2() -> None:
    result = compute_running_efficiency(
        steady_run(duration_min=55.0, speed_cv=0.05, half2_distance_m=4625.0, half2_hr_avg=145.0)
    )
    decision = decide(running_eff=result)

    assert (result.pa_hr_pct, result.pa_hr_status) == (10.69, "drift_alert")
    assert decision.flags == (SafetyFlag.MODULATE_TO_Z2,)
    assert (decision.allow_z4_z5, decision.max_allowed_zone) == (False, "Z2")


def test_tc17_drift_never_limits_a_beginner() -> None:
    result = compute_running_efficiency(
        steady_run(duration_min=55.0, speed_cv=0.05, half2_distance_m=4625.0, half2_hr_avg=145.0)
    )
    decision = decide(running_eff=result, runner_level="beginner")

    assert (result.pa_hr_pct, result.pa_hr_status) == (10.69, "drift_alert")
    assert decision.flags == ()
    assert (decision.allow_z4_z5, decision.max_allowed_zone) == (True, "Z5")


def test_tc05_intervals_are_not_applicable() -> None:
    result = compute_running_efficiency(
        steady_run(
            duration_min=38.0,
            distance_m=8000.0,
            hr_avg=165.0,
            is_interval=True,
            primary_zone="Z4",
            speed_cv=0.18,
        )
    )

    assert (result.speed_m_per_min, result.ef_overall) == (210.53, 1.28)
    assert (result.pa_hr_pct, result.pa_hr_status) == (None, "not_applicable")


@pytest.mark.parametrize(
    ("second_half_m", "status"), [(4650.0, "moderate_drift"), (4500.0, "drift_alert")]
)
def test_drift_bands(second_half_m: float, status: str) -> None:
    result = compute_running_efficiency(
        steady_run(half2_distance_m=second_half_m, half2_hr_avg=140.0)
    )

    assert result.pa_hr_status == status


def test_missing_halves_are_not_applicable() -> None:
    assert compute_running_efficiency(steady_run(half2_hr_avg=None)).pa_hr_pct is None


def test_zero_heart_rate_is_rejected() -> None:
    with pytest.raises(DomainValidationError):
        compute_running_efficiency(steady_run(hr_avg=0.0))


@pytest.mark.parametrize(
    ("speeds", "expected"),
    [
        ([3.0, 3.0, 3.0], 0.0),
        ([2.0, 4.0], 0.3333),
        ([], None),
        ([3.0], None),
        ([0.0, 0.0], None),
        ([0.0, 0.0, 9.0], None),
    ],
)
def test_speed_cv(speeds: list[float], expected: float | None) -> None:
    assert compute_speed_cv(speeds) == expected


def test_speed_cv_rejects_negative_speed() -> None:
    with pytest.raises(DomainValidationError):
        compute_speed_cv([3.0, -1.0])
