"""Exact thresholds, missing data and week limits of docs/core/02-DOMAIN_MATH_ENGINE.md."""

from dataclasses import replace
from datetime import date
from math import exp, log
from statistics import stdev

import pytest
from builders import decide, hrv, load, nutrition

from app.domain.fitness_score import compute_fitness_score
from app.domain.health_trends import NightReading, compute_health_trends
from app.domain.history import SessionRecord, WeekNight, compute_week_summary
from app.domain.hr_zones import compute_hr_zones
from app.domain.hrv_recovery import compute_hrv_recovery
from app.domain.models import (
    DomainValidationError,
    HRVMetricType,
    RunningEfficiencyInput,
    SafetyFlag,
    Sex,
)
from app.domain.running_efficiency import compute_running_efficiency, compute_speed_cv
from app.domain.strength_progression import compute_epley_e1rm
from app.domain.training_load import _acwr_status

# --- 2.1 Heart rate zones -------------------------------------------------------------


@pytest.mark.parametrize("age", [14, 90])
def test_age_limits_are_inclusive(age: int) -> None:
    assert compute_hr_zones(age_years=age, sex=Sex.MALE, hr_max=None, hr_rest_7d_mean=None)


@pytest.mark.parametrize("age", [13, 91])
def test_age_outside_the_range_is_rejected(age: int) -> None:
    with pytest.raises(DomainValidationError):
        compute_hr_zones(age_years=age, sex=Sex.MALE, hr_max=None, hr_rest_7d_mean=None)


def test_heart_rate_reserve_of_exactly_40_is_accepted() -> None:
    result = compute_hr_zones(age_years=30, sex=Sex.MALE, hr_max=150.0, hr_rest_7d_mean=110.0)

    assert result.zones[0].min_bpm == 130.0


def test_heart_rate_reserve_under_40_is_rejected() -> None:
    with pytest.raises(DomainValidationError):
        compute_hr_zones(age_years=30, sex=Sex.MALE, hr_max=149.9, hr_rest_7d_mean=110.0)


def test_estimated_maximum_also_needs_40_bpm_of_reserve() -> None:
    # Gulati at 90 years: 206 - 0.88 * 90 = 126.8 bpm, only 26.8 above a 100 bpm rest.
    with pytest.raises(DomainValidationError):
        compute_hr_zones(age_years=90, sex=Sex.FEMALE, hr_max=None, hr_rest_7d_mean=100.0)


# --- 2.2 Running efficiency -----------------------------------------------------------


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
        "half1_hr_avg": 100.0,
        "half2_distance_m": 5000.0,
        "half2_duration_min": 25.0,
        "half2_hr_avg": 100.0,
    }
    return RunningEfficiencyInput(**(fields | overrides))


@pytest.mark.parametrize(
    ("overrides", "applies"),
    [
        ({"duration_min": 45.0}, True),
        ({"duration_min": 44.9}, False),
        ({"speed_cv": 0.0999}, True),
        ({"speed_cv": 0.10}, False),
        ({"primary_zone": "Z3"}, False),
        ({"is_interval": True}, False),
    ],
)
def test_pa_hr_applicability_limits(overrides: dict, applies: bool) -> None:
    result = compute_running_efficiency(steady_run(**overrides))

    assert (result.pa_hr_status != "not_applicable") is applies


@pytest.mark.parametrize(
    ("second_half_hr", "pa_hr_pct", "status"),
    [
        # Equal speed in both halves: Pa:Hr = 1 - HR1 / HR2. The band reads the reported
        # (2-decimal) value, the same one the guardrails compare with 8.0.
        (105.0, 4.76, "optimal"),
        (105.263157894737, 5.0, "moderate_drift"),
        (108.695652173913, 8.0, "moderate_drift"),
        (109.0, 8.26, "drift_alert"),
    ],
)
def test_pa_hr_band_edges(second_half_hr: float, pa_hr_pct: float, status: str) -> None:
    result = compute_running_efficiency(steady_run(half2_hr_avg=second_half_hr))

    assert (result.pa_hr_pct, result.pa_hr_status) == (pa_hr_pct, status)


def test_speed_cv_of_exactly_one_is_kept() -> None:
    assert compute_speed_cv([0.0, 2.0]) == 1.0


def test_speed_cv_just_above_one_is_undefined() -> None:
    # Raw value 1.0000115: the spec drops any result over 1.0, even one that rounds to 1.0.
    assert compute_speed_cv([0.0, 1.0, 3.7322]) is None


@pytest.mark.parametrize("field", ["distance_m", "duration_min", "half1_hr_avg"])
def test_zero_division_inputs_are_rejected(field: str) -> None:
    with pytest.raises(DomainValidationError):
        compute_running_efficiency(steady_run(**{field: 0.0}))


# --- 2.3 Training load ----------------------------------------------------------------


def test_seven_days_is_the_first_window_with_an_acwr() -> None:
    assert load((300.0,) * 6).acwr is None
    assert load((300.0,) * 7).acwr == 1.0


def test_chronic_load_of_exactly_30_au_gives_an_acwr() -> None:
    assert load((30.0,) * 7).acwr == 1.0
    assert load((29.99,) * 7).acwr is None


@pytest.mark.parametrize(
    ("acwr", "status"),
    [
        (0.79, "underloaded"),
        (0.80, "optimal"),
        (1.30, "optimal"),
        (1.31, "caution"),
        (1.50, "caution"),
        (1.51, "spike"),
    ],
)
def test_acwr_band_edges(acwr: float, status: str) -> None:
    assert _acwr_status(acwr) == status


def test_monotony_uses_only_the_last_seven_days() -> None:
    # Old variable days must not change a flat final week.
    result = load((0.0, 900.0) * 4 + (200.0,) * 7)

    assert (result.monotony_7d, result.strain_7d, result.monotony_zero_variance) == (
        10.0,
        14000.0,
        True,
    )


def test_empty_zone_minutes_give_zero_trimp() -> None:
    assert load(today_zone_minutes={}).edwards_trimp_today == 0.0


# --- 2.4 HRV recovery -----------------------------------------------------------------


def hrv_days(prior_days: int, today_ms: float | None = 60.0):
    history = tuple(60.0 + (day % 2) for day in range(prior_days)) + (today_ms,)
    return compute_hrv_recovery(
        hrv_metric_type=HRVMetricType.RMSSD,
        series_metric_types=(),
        hrv_ms_history=history,
        hr_rest_today=None,
        hr_rest_baseline=None,
        sleep_hours_last_7d=(),
    )


def test_seven_prior_readings_end_calibration() -> None:
    assert hrv_days(6).hrv_status == "calibrating"
    assert hrv_days(7).hrv_status != "calibrating"
    assert hrv_days(7).baseline_window_days == 7


def test_baseline_excludes_today_and_stops_at_28_days() -> None:
    result = hrv_days(40, today_ms=10.0)

    assert result.baseline_window_days == 28
    assert result.ln_hrv_today == round(log(10.0), 2)


def test_missing_reading_today_still_classifies_from_the_week() -> None:
    result = hrv_days(13, today_ms=None)

    assert (result.ln_hrv_today, result.z_score_today) == (None, None)
    assert result.hrv_status != "calibrating"


def test_empty_history_is_calibrating_without_error() -> None:
    result = compute_hrv_recovery(
        hrv_metric_type=HRVMetricType.SDNN,
        series_metric_types=(),
        hrv_ms_history=(),
        hr_rest_today=None,
        hr_rest_baseline=None,
        sleep_hours_last_7d=(),
    )

    assert (result.hrv_status, result.ln_hrv_7d_mean, result.cv_7d_pct) == (
        "calibrating",
        None,
        None,
    )


@pytest.mark.parametrize(("readings", "low"), [(3, True), (4, False)])
def test_tc20_fewer_than_four_readings_in_seven_days_is_low_confidence(
    readings: int, low: bool
) -> None:
    week = (None,) * (7 - readings) + (60.0,) * readings
    result = compute_hrv_recovery(
        hrv_metric_type=HRVMetricType.RMSSD,
        series_metric_types=(),
        hrv_ms_history=(60.0,) * 14 + week,
        hr_rest_today=None,
        hr_rest_baseline=None,
        sleep_hours_last_7d=(),
    )

    assert result.low_confidence is low
    assert result.ln_hrv_7d_mean == round(log(60.0), 2)


def test_tc10_z_score_today() -> None:
    # ln(52) = 3.951; (3.951 - 4.20) / 0.10 = -2.49 with the TC-10 baseline.
    pattern = [-1.0, 1.0] * 6 + [0.0]
    scale = 0.10 / stdev(pattern)
    baseline = tuple(exp(4.20 + value * scale) for value in pattern)
    result = compute_hrv_recovery(
        hrv_metric_type=HRVMetricType.RMSSD,
        series_metric_types=(HRVMetricType.RMSSD,) * 14,
        hrv_ms_history=(*baseline, 52.0),
        hr_rest_today=58.0,
        hr_rest_baseline=52.0,
        sleep_hours_last_7d=(4.2,),
    )

    assert (result.z_score_today, result.ln_hrv_today) == (-2.49, 3.95)
    assert result.swc2_range == (4.10, 4.30)


# --- 2.5 Strength ---------------------------------------------------------------------


@pytest.mark.parametrize(("reps", "e1rm"), [(1, 100.0), (2, 106.67), (10, 133.33), (11, None)])
def test_epley_rep_limits(reps: int, e1rm: float | None) -> None:
    assert compute_epley_e1rm(weight_kg=100.0, reps=reps) == e1rm


def test_zero_weight_is_valid_and_gives_zero() -> None:
    assert compute_epley_e1rm(weight_kg=0.0, reps=5) == 0.0


# --- 2.6 Nutrition --------------------------------------------------------------------


def test_bank_clamps_symmetrically_at_15_percent() -> None:
    # Base goal 2146.875 kcal; 15 % = 322.03 kcal.
    assert nutrition(weekly_bank_net_kcal=-5000.0).weekly_bank_adj_kcal == -322.0
    assert nutrition(weekly_bank_net_kcal=5000.0).weekly_bank_adj_kcal == 322.0


def test_bank_inside_the_limit_is_spread_over_remaining_days() -> None:
    assert nutrition(weekly_bank_net_kcal=600.0, remaining_days_in_week=6).weekly_bank_adj_kcal == (
        100.0
    )


@pytest.mark.parametrize("days", [-1, 7])
def test_remaining_days_outside_the_week_are_rejected(days: int) -> None:
    with pytest.raises(DomainValidationError):
        nutrition(remaining_days_in_week=days)


def test_raw_budget_equal_to_the_floor_does_not_trigger_reds() -> None:
    # Floor without FFM: 27 * 75 = 2025 kcal; base goal 2146.875 + delta lands exactly there.
    result = nutrition(goal_delta_kcal=2025.0 - 2146.875)

    assert (result.kcal_today, result.reds_floor_triggered) == (2025.0, False)


def test_one_kcal_under_the_floor_triggers_reds() -> None:
    result = nutrition(goal_delta_kcal=2024.0 - 2146.875)

    assert (result.kcal_today, result.reds_floor_triggered) == (2025.0, True)


def test_intra_fuel_at_exactly_75_minutes_is_zero() -> None:
    result = nutrition(
        day_fueling_profile="high_intensity_or_double", planned_run_duration_min=75.0
    )

    assert result.planned_intra_cho_g_per_h_range == (0.0, 0.0)


def test_non_positive_base_goal_is_rejected() -> None:
    with pytest.raises(DomainValidationError):
        nutrition(goal_delta_kcal=-3000.0)


def test_macros_always_reconcile_to_the_budget() -> None:
    for profile in ("rest", "moderate_endurance", "long_run_over_150m"):
        result = nutrition(day_fueling_profile=profile, kcal_workout=800.0)
        total = 4 * result.protein_g + 4 * result.carbs_g + 9 * result.fat_g

        assert total == pytest.approx(result.kcal_today, abs=1.0), profile


# --- 2.7 Fitness score ----------------------------------------------------------------


def activity(acwr: float | None) -> float | None:
    return compute_fitness_score(
        sleep_hours=None,
        target_sleep_hours=8.0,
        hrv_z_score_today=None,
        actual_kcal=None,
        target_kcal=None,
        actual_protein_g=None,
        target_protein_g=None,
        acwr=acwr,
        session_adherence_pct=100.0,
    ).activity_score


@pytest.mark.parametrize(
    ("acwr", "score"),
    [(0.80, 100.0), (1.30, 100.0), (0.70, 91.0), (1.40, 91.0), (2.30, 40.0), (0.0, 40.0)],
)
def test_acwr_sub_score_edges(acwr: float, score: float) -> None:
    assert activity(acwr) == score


def test_target_protein_of_zero_is_rejected() -> None:
    with pytest.raises(DomainValidationError):
        compute_fitness_score(
            sleep_hours=8.0,
            target_sleep_hours=8.0,
            hrv_z_score_today=None,
            actual_kcal=2000.0,
            target_kcal=2000.0,
            actual_protein_g=100.0,
            target_protein_g=0.0,
            acwr=None,
            session_adherence_pct=None,
        )


def test_no_pillar_gives_insufficient_data_and_zero_weights() -> None:
    result = compute_fitness_score(
        sleep_hours=None,
        target_sleep_hours=8.0,
        hrv_z_score_today=None,
        actual_kcal=None,
        target_kcal=None,
        actual_protein_g=None,
        target_protein_g=None,
        acwr=None,
        session_adherence_pct=None,
    )

    assert (result.fitness_score, result.status) == (None, "insufficient_data")
    assert set(result.active_weights.values()) == {0.0}


# --- 4 Guardrails ---------------------------------------------------------------------


@pytest.mark.parametrize(
    "overrides",
    [
        {"sleep_hours_today": 5.0},
        {"last_session_rpe": 8},
        {"post_session_rating": 2},
        {"hrv": hrv(rhr_delta_bpm=9.9)},
        {"sleep_hours_today": None, "sleep_3d_avg": None, "last_session_rpe": None},
    ],
)
def test_values_just_inside_the_limits_raise_no_flag(overrides: dict) -> None:
    assert decide(**overrides).flags == ()


def test_history_of_exactly_seven_days_is_not_cold_start() -> None:
    assert SafetyFlag.COLD_START_SAFE not in decide(history_days=7).flags
    assert SafetyFlag.COLD_START_SAFE in decide(history_days=6).flags


@pytest.mark.parametrize(
    ("overrides", "severe"),
    [
        ({"hrv": hrv(hrv_status="suppressed_critical", rhr_delta_bpm=11.9)}, False),
        ({"hrv": hrv(hrv_status="optimal", rhr_delta_bpm=12.0)}, False),
        (
            {
                "hrv": hrv(hrv_status="suppressed_critical"),
                "sleep_hours_today": 4.0,
                "post_session_rating": 1,
            },
            False,
        ),
    ],
)
def test_severe_anomaly_needs_every_part_of_its_clause(overrides: dict, severe: bool) -> None:
    decision = decide(**overrides)

    assert (SafetyFlag.SEVERE_BIOMETRIC_ANOMALY in decision.flags) is severe
    assert decision.medical_referral_advisory is severe


def test_overload_needs_acwr_strictly_above_1_50() -> None:
    at_limit = replace(load(), acwr=1.50, monotony_7d=3.0)
    above = replace(at_limit, acwr=1.51)

    assert SafetyFlag.OVERLOAD_SPIKE not in decide(load=at_limit).flags
    assert SafetyFlag.OVERLOAD_SPIKE in decide(load=above).flags
    assert SafetyFlag.OVERLOAD_SPIKE not in decide(load=replace(above, monotony_7d=2.0)).flags


def test_most_restrictive_limits_win_when_flags_combine() -> None:
    spike = replace(load(), acwr=1.60, monotony_7d=3.0)
    decision = decide(load=spike, history_days=3)

    assert decision.flags == (SafetyFlag.OVERLOAD_SPIKE, SafetyFlag.COLD_START_SAFE)
    assert (decision.max_allowed_zone, decision.max_allowed_rpe) == ("Z2", 6)
    assert decision.volume_reduction_pct == 20


# --- Week limits ----------------------------------------------------------------------

SUNDAY = date(2026, 12, 13)
MONDAY = date(2026, 12, 14)


def test_week_summary_on_sunday_keeps_monday_and_excludes_next_monday() -> None:
    sessions = (
        SessionRecord(date(2026, 12, 7), "running", 30.0, 5, 5000.0),
        SessionRecord(SUNDAY, "strength", 40.0, 6),
        SessionRecord(MONDAY, "running", 30.0, 5, 5000.0),
        SessionRecord(date(2026, 12, 6), "running", 30.0, 5, 5000.0),
    )
    nights = (WeekNight(date(2026, 12, 7), 7.0, None), WeekNight(MONDAY, 3.0, None))
    week = compute_week_summary(sessions=sessions, nights=nights, as_of=SUNDAY)

    assert (week.start, week.end) == (date(2026, 12, 7), SUNDAY)
    assert (week.sessions, week.running_distance_m, week.sleep_avg_hours) == (2, 5000.0, 7.0)


def test_week_summary_on_monday_starts_a_new_week() -> None:
    sessions = (SessionRecord(SUNDAY, "running", 30.0, 5, 5000.0),)
    week = compute_week_summary(sessions=sessions, nights=(), as_of=MONDAY)

    assert (week.start, week.sessions, week.running_distance_m) == (MONDAY, 0, None)


def test_health_trends_seven_day_window_is_inclusive_of_today() -> None:
    nights = (
        NightReading(date(2026, 12, 7), 6.0, None, None, steps=1000),
        NightReading(date(2026, 12, 6), 2.0, None, None, steps=99_000),
        NightReading(SUNDAY, 8.0, None, None, steps=3000),
    )
    trends = compute_health_trends(nights=nights, as_of=SUNDAY, ln_hrv_band=None)

    assert (trends.sleep_avg_7d_hours, trends.steps_total_7d) == (7.0, 4000)


# --- 1.1.6 vs 4: thresholds read the rounded result ------------------------------------


def test_tc18_acwr_of_1_504_shows_1_50_and_raises_no_overload() -> None:
    # Raw EWMA ratio: 372.25 / 247.517 = 1.50394.
    result = load((200.0,) * 13 + (889.0,))

    assert (result.acwr, result.acwr_status) == (1.5, "caution")
    assert SafetyFlag.OVERLOAD_SPIKE not in decide(load=result, last_session_rpe=9).flags


# --- 2.6 Protein range and post-session refuel ----------------------------------------


@pytest.mark.parametrize(
    ("per_kg", "goal_delta"), [(1.6, 0.0), (2.2, 0.0), (2.2, 300.0), (2.4, -1.0)]
)
def test_tc19_protein_inside_the_range(per_kg: float, goal_delta: float) -> None:
    result = nutrition(protein_g_per_kg=per_kg, goal_delta_kcal=goal_delta)

    assert result.protein_g == per_kg * 75.0


@pytest.mark.parametrize(
    ("per_kg", "goal_delta"), [(1.2, 0.0), (1.59, -300.0), (2.21, 0.0), (2.41, -300.0)]
)
def test_tc19_protein_outside_the_range_is_rejected(per_kg: float, goal_delta: float) -> None:
    with pytest.raises(DomainValidationError):
        nutrition(protein_g_per_kg=per_kg, goal_delta_kcal=goal_delta)


@pytest.mark.parametrize("hours", [None, 24.0, 36.0])
def test_tc21_no_refuel_without_a_session_within_24_hours(hours: float | None) -> None:
    result = nutrition(day_fueling_profile="moderate_endurance", hours_to_next_session=hours)

    assert (result.post_workout_cho_g_range, result.post_workout_pro_g) == ((0.0, 0.0), 0.0)
    assert result.pre_workout_cho_g_range == (75.0, 150.0)


def test_tc21_moderate_refuel_when_the_next_session_is_close() -> None:
    result = nutrition(day_fueling_profile="moderate_endurance", hours_to_next_session=12.0)

    assert (result.post_workout_cho_g_range, result.post_workout_pro_g) == ((75.0, 75.0), 22.5)


def test_negative_hours_to_the_next_session_are_rejected() -> None:
    with pytest.raises(DomainValidationError):
        nutrition(hours_to_next_session=-1.0)
