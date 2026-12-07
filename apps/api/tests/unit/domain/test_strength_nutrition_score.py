import pytest
from builders import decide, nutrition

from app.domain.fitness_score import compute_fitness_score
from app.domain.models import (
    DomainValidationError,
    MuscleGroup,
    SafetyFlag,
    Sex,
    StrengthSetInput,
)
from app.domain.strength_progression import compute_epley_e1rm, compute_strength_progression


def bench(weight_kg: float, reps: int, **overrides: object) -> StrengthSetInput:
    fields = {
        "exercise_id": "bench_press",
        "primary_group": MuscleGroup.PECHO_HOMBRO,
        "secondary_groups": (MuscleGroup.BRAZOS_CORE,),
        "weight_kg": weight_kg,
        "reps": reps,
    }
    return StrengthSetInput(**(fields | overrides))


def test_tc12_strength_progression() -> None:
    result = compute_strength_progression(
        baseline_sets=(bench(100.0, 2),),
        current_sets=(
            bench(100.0, 1),
            bench(95.0, 8),
            bench(60.0, 15),
            bench(40.0, 5, is_warmup=True),
        ),
    )
    chest = result[MuscleGroup.PECHO_HOMBRO]
    cases = ((100.0, 1), (95.0, 8), (60.0, 15), (100.0, 2))

    assert [compute_epley_e1rm(weight_kg=w, reps=r) for w, r in cases] == [
        100.0,
        120.33,
        None,
        106.67,
    ]
    assert (chest.relative_progress_pct, chest.compared_exercises) == (12.81, 1)
    assert (chest.fractional_sets, chest.tonnage_kg) == (3.0, 1760.0)
    assert result[MuscleGroup.BRAZOS_CORE].fractional_sets == 1.5


def test_dumbbell_pairs_double_tonnage_and_unloaded_sets_are_not_compared() -> None:
    pair = bench(20.0, 10, load_convention="per_hand", is_bilateral_pair=True)
    result = compute_strength_progression(baseline_sets=(bench(0.0, 8),), current_sets=(pair,))
    chest = result[MuscleGroup.PECHO_HOMBRO]

    assert (chest.tonnage_kg, chest.relative_progress_pct) == (400.0, None)


@pytest.mark.parametrize(("weight_kg", "reps"), [(-1.0, 5), (50.0, 0)])
def test_impossible_sets_are_rejected(weight_kg: float, reps: int) -> None:
    with pytest.raises(DomainValidationError):
        compute_epley_e1rm(weight_kg=weight_kg, reps=reps)


TC13 = {"goal_delta_kcal": -300.0, "weekly_bank_net_kcal": 800.0}


def test_tc13_training_day_and_postponed_day() -> None:
    training = nutrition(**TC13, kcal_workout=500.0, day_fueling_profile="moderate_endurance")
    rest = nutrition(**TC13)

    assert (training.bmr_kcal, training.kcal_base) == (1717.5, 2146.9)
    assert (training.kcal_base_goal, training.weekly_bank_adj_kcal) == (1846.9, 277.0)
    assert (training.kcal_today, training.protein_g, training.fat_g) == (2623.9, 135.0, 52.5)
    # The table says 402.8, which comes from rounding kcal_today before this step.
    assert training.carbs_g == 402.9
    assert (rest.kcal_today, rest.carbs_g) == (2123.9, 262.5)
    assert rest.planned_intra_cho_g_per_h_range == (0.0, 0.0)


def test_tc14_reds_floor() -> None:
    result = nutrition(
        sex=Sex.FEMALE,
        weight_kg=60.0,
        height_cm=165.0,
        age_years=28,
        ffm_kg=50.0,
        neat_factor=1.20,
        goal_delta_kcal=-500.0,
        kcal_workout=400.0,
        weekly_bank_net_kcal=-100.0,
        day_fueling_profile="strength_or_easy_run",
    )

    assert (result.bmr_kcal, result.kcal_base) == (1330.3, 1596.3)
    assert (result.kcal_reds_floor, result.kcal_today) == (1900.0, 1900.0)
    assert result.reds_floor_triggered
    assert SafetyFlag.REDS_FLOOR in decide(nutrition=result).flags


def test_tc16_long_run_fueling_plan() -> None:
    result = nutrition(
        weight_kg=70.0,
        day_fueling_profile="long_run_over_150m",
        planned_run_duration_min=160.0,
    )

    assert result.pre_workout_cho_g_range == (70.0, 280.0)
    assert result.planned_intra_cho_g_per_h_range == (60.0, 90.0)
    assert result.requires_glucose_fructose_mix
    assert result.post_workout_cho_g_range == (70.0, 84.0)
    assert (result.post_workout_pro_g, result.delivery_mode) == (21.0, "pre_session_plan_only")


@pytest.mark.parametrize(("duration", "intra"), [(60.0, (0.0, 0.0)), (90.0, (30.0, 60.0))])
def test_high_intensity_intra_fuel_only_over_75_minutes(duration: float, intra: tuple) -> None:
    result = nutrition(
        day_fueling_profile="high_intensity_or_double", planned_run_duration_min=duration
    )

    assert result.planned_intra_cho_g_per_h_range == intra


def test_last_day_of_week_ignores_the_bank() -> None:
    result = nutrition(weekly_bank_net_kcal=900.0, remaining_days_in_week=0)

    assert result.weekly_bank_adj_kcal == 0.0


def score(**overrides: object):
    # Defaults give sub-scores rest=80, nutrition=90, activity=85.
    arguments = {
        "sleep_hours": 6.4,
        "target_sleep_hours": 8.0,
        "hrv_z_score_today": None,
        "actual_kcal": 2600.0,
        "target_kcal": 2400.0,
        "actual_protein_g": 150.0,
        "target_protein_g": 150.0,
        "acwr": 1.0,
        "session_adherence_pct": 62.5,
    }
    return compute_fitness_score(**(arguments | overrides))


def test_tc15a_complete_score() -> None:
    result = score()

    assert (result.rest_score, result.nutrition_score, result.activity_score) == (80, 90, 85)
    assert (result.fitness_score, result.status) == (85.0, "complete")


def test_tc15b_missing_night_is_renormalized() -> None:
    result = score(sleep_hours=None)

    assert (result.fitness_score, result.status) == (87.1, "partial_renormalized")
    assert result.active_weights == {"rest": 0.0, "nutrition": 0.4286, "activity": 0.5714}


def test_tc15c_two_missing_pillars() -> None:
    result = score(sleep_hours=None, actual_kcal=None)

    assert (result.fitness_score, result.status) == (None, "insufficient_data")


def test_hrv_cold_start_acwr_and_missing_adherence() -> None:
    assert score(hrv_z_score_today=2.0).rest_score == 90.0
    assert score(acwr=None).activity_score == 62.5
    assert score(session_adherence_pct=None).activity_score is None


def test_zero_calorie_target_is_rejected() -> None:
    with pytest.raises(DomainValidationError):
        score(target_kcal=0.0)
