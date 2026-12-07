"""Deterministic numbers of a structured session (RF-14): loads, heart rate and durations.

Figures marked as DailyFitness conventions are app choices, not literature values.
"""

from math import floor

from app.domain.models import HRZonesResult, StrengthSetInput, Zone
from app.domain.numeric import require_positive, require_range, round_half_up
from app.domain.strength_progression import compute_epley_e1rm

# DailyFitness conventions for timing a strength session.
WORKING_SET_S = 40
APPROACH_SET_S = 60
# Load steps: barbell and machine loads by 2.5 kg, dumbbells by 1 kg (DailyFitness convention).
LOAD_STEP_KG = {"total_load": 2.5, "per_hand": 1.0}
# Pace used to time distance steps when the athlete has no recorded run (10 km/h).
DEFAULT_RUN_SPEED_M_PER_MIN = 166.7


def best_e1rm_by_exercise(sets: tuple[StrengthSetInput, ...]) -> dict[str, float]:
    """Best Epley e1RM per exercise over working sets (warm-ups and sets over 10 reps skipped)."""
    best: dict[str, float] = {}
    for item in sets:
        if item.is_warmup:
            continue
        e1rm = compute_epley_e1rm(weight_kg=item.weight_kg, reps=item.reps)
        if e1rm is not None:
            best[item.exercise_id] = max(e1rm, best.get(item.exercise_id, 0.0))
    return best


def target_load_kg(
    e1rm_kg: float | None, *, reps: int, rpe: int, load_convention: str
) -> float | None:
    """Epley inverted at the reps to failure that the RPE implies, rounded down to a load step.

    Reps in reserve = 10 - RPE (DailyFitness convention). None without an e1RM history.
    """
    if e1rm_kg is None:
        return None
    require_range("rpe", rpe, 1, 10)
    require_positive(reps=reps)
    reps_to_failure = reps + (10 - rpe)
    raw = e1rm_kg if reps_to_failure == 1 else e1rm_kg / (1.0 + reps_to_failure / 30.0)
    step = LOAD_STEP_KG[load_convention]
    return round_half_up(floor(raw / step) * step, 1)


def heart_rate_range(zones: HRZonesResult, zone: Zone) -> tuple[int, int]:
    """Whole-bpm bounds of one Karvonen (or %HRmax) zone."""
    band = next(z for z in zones.zones if z.zone == zone)
    return int(round_half_up(band.min_bpm, 0)), int(round_half_up(band.max_bpm, 0))


def step_seconds(
    *, duration_s: int | None, distance_m: int | None, speed_m_per_min: float | None
) -> int:
    """Duration of one run step; distance steps are timed at the athlete's recent pace."""
    if duration_s is not None:
        return duration_s
    if distance_m is None:
        raise ValueError("a run step needs a duration or a distance")
    speed = speed_m_per_min or DEFAULT_RUN_SPEED_M_PER_MIN
    require_positive(speed_m_per_min=speed)
    return round(distance_m / speed * 60)


def exercise_seconds(*, approach_sets: int, sets: int, rest_s: int) -> int:
    """Approach sets plus working sets, each followed by its rest (DailyFitness convention)."""
    return approach_sets * APPROACH_SET_S + sets * (WORKING_SET_S + rest_s)


def recent_run_speed(distances_m: tuple[float, ...], minutes: tuple[float, ...]) -> float | None:
    """Mean speed over the recorded runs, in metres per minute."""
    total_min = sum(minutes)
    if not distances_m or total_min <= 0:
        return None
    return round_half_up(sum(distances_m) / total_min, 1)
