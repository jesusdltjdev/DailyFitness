import pytest

from app.domain.hr_zones import compute_hr_zones
from app.domain.models import DomainValidationError, MuscleGroup, Sex, StrengthSetInput
from app.domain.session_targets import (
    DEFAULT_RUN_SPEED_M_PER_MIN,
    best_e1rm_by_exercise,
    exercise_seconds,
    heart_rate_range,
    recent_run_speed,
    step_seconds,
    target_load_kg,
)


def lift(weight: float, reps: int, *, warmup: bool = False, exercise: str = "bench_press"):
    return StrengthSetInput(
        exercise_id=exercise,
        primary_group=MuscleGroup.PECHO_HOMBRO,
        secondary_groups=(),
        weight_kg=weight,
        reps=reps,
        load_convention="total_load",
        is_bilateral_pair=False,
        is_warmup=warmup,
    )


def test_best_e1rm_skips_warmups_and_sets_over_ten_reps() -> None:
    sets = (lift(100.0, 5), lift(90.0, 8), lift(140.0, 3, warmup=True), lift(120.0, 12))
    # Epley: 100 * (1 + 5/30) = 116.67 beats 90 * (1 + 8/30) = 114.
    assert best_e1rm_by_exercise(sets) == {"bench_press": 116.67}


@pytest.mark.parametrize(
    ("reps", "rpe", "convention", "expected"),
    [
        # 100 / (1 + (8 + 2) / 30) = 75 -> 75.0 on a 2.5 kg step.
        (8, 8, "total_load", 75.0),
        # 100 / (1 + (6 + 3) / 30) = 76.9 -> rounded down to 75.0.
        (6, 7, "total_load", 75.0),
        # Same figure on a 1 kg dumbbell step: 76.0.
        (6, 7, "per_hand", 76.0),
        # 1 rep at RPE 10 (0 RIR) matches the exact 1-rep Epley guard: e1RM(w, 1) = w.
        (1, 10, "total_load", 100.0),
    ],
)
def test_target_load_inverts_epley_at_the_reps_in_reserve(
    reps: int, rpe: int, convention: str, expected: float
) -> None:
    assert target_load_kg(100.0, reps=reps, rpe=rpe, load_convention=convention) == expected


def test_no_history_means_no_load_and_bodyweight_stays_zero() -> None:
    assert target_load_kg(None, reps=8, rpe=7, load_convention="total_load") is None
    assert target_load_kg(0.0, reps=8, rpe=7, load_convention="total_load") == 0.0


def test_target_load_rejects_out_of_range_inputs() -> None:
    with pytest.raises(DomainValidationError):
        target_load_kg(100.0, reps=8, rpe=11, load_convention="total_load")
    with pytest.raises(DomainValidationError):
        target_load_kg(100.0, reps=0, rpe=7, load_convention="total_load")


def test_heart_rate_range_uses_the_karvonen_band() -> None:
    zones = compute_hr_zones(age_years=30, sex=Sex.MALE, hr_max=190.0, hr_rest_7d_mean=50.0)
    # Z2 = 50 + 0.60..0.70 * 140 = 134..148 bpm.
    assert heart_rate_range(zones, "Z2") == (134, 148)
    assert heart_rate_range(zones, "Z5") == (176, 190)


def test_step_seconds_times_distance_steps_at_the_recent_pace() -> None:
    assert step_seconds(duration_s=600, distance_m=None, speed_m_per_min=None) == 600
    assert step_seconds(duration_s=None, distance_m=1000, speed_m_per_min=200.0) == 300
    default = step_seconds(duration_s=None, distance_m=1000, speed_m_per_min=None)
    assert default == round(1000 / DEFAULT_RUN_SPEED_M_PER_MIN * 60)
    with pytest.raises(ValueError):
        step_seconds(duration_s=None, distance_m=None, speed_m_per_min=None)


def test_exercise_seconds_counts_approach_and_working_sets() -> None:
    # 2 * 60 + 3 * (40 + 120)
    assert exercise_seconds(approach_sets=2, sets=3, rest_s=120) == 600


def test_recent_run_speed() -> None:
    assert recent_run_speed((5000.0, 10000.0), (25.0, 50.0)) == 200.0
    assert recent_run_speed((), ()) is None
    assert recent_run_speed((1000.0,), (0.0,)) is None
