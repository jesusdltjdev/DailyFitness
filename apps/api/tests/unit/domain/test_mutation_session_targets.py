"""Mutation-testing additions for session_targets: load steps, default pace, rounding, errors."""

import pytest

from app.domain.models import (
    DomainValidationError,
    HRZoneRange,
    HRZonesResult,
    MuscleGroup,
    StrengthSetInput,
)
from app.domain.session_targets import (
    best_e1rm_by_exercise,
    heart_rate_range,
    recent_run_speed,
    step_seconds,
    target_load_kg,
)


def test_dumbbell_loads_step_by_one_kilo() -> None:
    """Kills session_targets #5 (per_hand step 1.0 -> 2.0)."""
    assert target_load_kg(33.0, reps=1, rpe=10, load_convention="per_hand") == 33.0
    assert target_load_kg(33.0, reps=1, rpe=10, load_convention="total_load") == 32.5


def test_distance_steps_default_to_ten_kilometres_per_hour() -> None:
    """Kills #6 (166.7 -> 167.7): 1 km at 166.7 m/min is 360 s."""
    assert step_seconds(duration_s=None, distance_m=1000, speed_m_per_min=None) == 360


def test_best_e1rm_keeps_a_sub_kilo_lift() -> None:
    """Kills #9 (default 0.0 -> 1.0)."""
    assert best_e1rm_by_exercise((lift(0.5, 1),)) == {"bench_press": 0.5}


@pytest.mark.parametrize("rpe", [0, 11])
def test_rpe_outside_one_to_ten_is_rejected_by_name(rpe: int) -> None:
    """Kills #13 (name) and #14 (lower bound)."""
    with pytest.raises(DomainValidationError, match=r"^rpe must be within"):
        target_load_kg(100.0, reps=5, rpe=rpe, load_convention="total_load")


def test_rpe_one_is_accepted() -> None:
    """Kills #14 (1 -> 2)."""
    assert target_load_kg(100.0, reps=5, rpe=1, load_convention="total_load") is not None


def test_heart_rate_bounds_round_to_whole_bpm_half_up() -> None:
    """Kills #31 #32 (round digits 0 -> 1): 120.6 -> 121 and 150.5 -> 151."""
    zones = HRZonesResult(
        method="karvonen_hrr",
        hr_max_used=190.0,
        hr_max_source="observed",
        hr_rest_used=50.0,
        zones=(HRZoneRange("Z2", 120.6, 150.5),),
    )
    assert heart_rate_range(zones, "Z2") == (121, 151)


def test_a_step_without_duration_or_distance_has_a_clear_error() -> None:
    """Kills #36 (exact message)."""
    with pytest.raises(ValueError, match=r"^a run step needs a duration or a distance$"):
        step_seconds(duration_s=None, distance_m=None, speed_m_per_min=None)


def test_recent_run_speed_with_under_a_minute_and_one_decimal() -> None:
    """Kills #47 (total_min <= 0 -> <= 1) and #53 (digits 1 -> 2)."""
    assert recent_run_speed((100.0,), (0.5,)) == 200.0
    assert recent_run_speed((1000.0,), (3.0,)) == 333.3


def lift(weight: float, reps: int) -> StrengthSetInput:
    return StrengthSetInput(
        exercise_id="bench_press",
        primary_group=MuscleGroup.PECHO_HOMBRO,
        secondary_groups=(),
        weight_kg=weight,
        reps=reps,
    )
