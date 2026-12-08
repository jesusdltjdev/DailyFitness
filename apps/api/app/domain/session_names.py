"""Deterministic Spanish names of recorded sessions (requirements document, section 8)."""

from app.domain.models import MuscleGroup, Zone
from app.domain.numeric import require_positive, round_half_up
from app.domain.plan_rules import LONG_RUN_FROM_MIN
from app.domain.run_detail import IntervalSet

UPPER_BODY = frozenset({MuscleGroup.PECHO_HOMBRO, MuscleGroup.ESPALDA})
# Share of leg sets, over leg plus upper-body sets, that names one half of the body.
ONE_HALF_SHARE = 2 / 3
OTHER_DISCIPLINES = {"mobility": "Movilidad", "other_cardio": "Cardio"}
EASY_ZONES = ("Z1", "Z2")


def format_duration(minutes: float) -> str:
    require_positive(minutes=minutes)
    total = max(1, int(round_half_up(minutes, 0)))
    hours, rest = divmod(total, 60)
    if not hours:
        return f"{rest} min"
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"


def _rep_length(intervals: IntervalSet) -> str | None:
    if intervals.rep_distance_m:
        return f"{int(intervals.rep_distance_m)} m"
    if not intervals.rep_duration_s:
        return None
    seconds = int(intervals.rep_duration_s)
    return f"{seconds // 60} min" if seconds % 60 == 0 else f"{seconds} s"


def _interval_name(duration_min: float, intervals: IntervalSet | None) -> str:
    if intervals is None:
        return f"Series · {format_duration(duration_min)}"
    length = _rep_length(intervals)
    if length is None:
        return f"Series · {intervals.reps} repeticiones"
    return f"Series {intervals.reps} × {length}"


def run_name(
    *,
    duration_min: float,
    is_interval: bool,
    primary_zone: Zone | None,
    intervals: IntervalSet | None = None,
) -> str:
    if is_interval:
        return _interval_name(duration_min, intervals)
    duration = format_duration(duration_min)
    if duration_min >= LONG_RUN_FROM_MIN:
        return f"Tirada larga · {duration}"
    if primary_zone is None:
        return f"Carrera · {duration}"
    kind = "Rodaje" if primary_zone in EASY_ZONES else "Carrera"
    return f"{kind} {primary_zone} · {duration}"


def strength_name(*, duration_min: float, working_groups: tuple[MuscleGroup, ...]) -> str:
    """`working_groups` holds the primary group of every set that is not a warm-up."""
    if not working_groups:
        return f"Fuerza · {format_duration(duration_min)}"
    legs = sum(group is MuscleGroup.PIERNA for group in working_groups)
    upper = sum(group in UPPER_BODY for group in working_groups)
    if not legs + upper:
        return "Fuerza: brazos y core"
    share = legs / (legs + upper)
    if share >= ONE_HALF_SHARE:
        return "Fuerza: tren inferior"
    if share <= 1 - ONE_HALF_SHARE:
        return "Fuerza: tren superior"
    return "Fuerza: cuerpo completo"


def session_name(
    *,
    discipline: str,
    duration_min: float,
    is_interval: bool = False,
    primary_zone: Zone | None = None,
    intervals: IntervalSet | None = None,
    working_groups: tuple[MuscleGroup, ...] = (),
) -> str:
    if discipline == "running":
        return run_name(
            duration_min=duration_min,
            is_interval=is_interval,
            primary_zone=primary_zone,
            intervals=intervals,
        )
    if discipline == "strength":
        return strength_name(duration_min=duration_min, working_groups=working_groups)
    return f"{OTHER_DISCIPLINES.get(discipline, 'Sesión')} · {format_duration(duration_min)}"
