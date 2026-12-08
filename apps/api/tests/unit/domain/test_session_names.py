"""Generated session names and the interval summary they read."""

import pytest

from app.domain.models import MuscleGroup
from app.domain.run_detail import IntervalSet, RunLap, compute_intervals
from app.domain.session_names import format_duration, session_name

CHEST, BACK, LEGS, ARMS = (
    MuscleGroup.PECHO_HOMBRO,
    MuscleGroup.ESPALDA,
    MuscleGroup.PIERNA,
    MuscleGroup.BRAZOS_CORE,
)


def repeats(reps: int, distance_m: float | None, duration_s: float | None) -> list[RunLap]:
    work = RunLap("interval", distance_m, duration_s)
    return [RunLap("warmup"), *[work, RunLap("recovery")] * reps, RunLap("cooldown")]


@pytest.mark.parametrize(
    ("laps", "expected"),
    [
        (repeats(6, 401.3, 97.4), IntervalSet(6, rep_distance_m=400.0)),
        (repeats(5, 480.0, 120.0), IntervalSet(5, rep_duration_s=120.0)),
        (repeats(4, None, None), IntervalSet(4)),
        (repeats(2, 400.0, 97.0), None),
        (
            [RunLap("interval", d, 90.0 + d / 17) for d in (200.0,)]
            + [RunLap("recovery"), RunLap("interval", 400.0, 101.0)]
            + [RunLap("recovery"), RunLap("interval", 800.0, 203.0)],
            IntervalSet(3),
        ),
        (
            [RunLap("active", 500.0, 125.2), RunLap("active", 500.0, 126.9), RunLap("rest")] * 3,
            IntervalSet(3, rep_distance_m=1000.0),
        ),
    ],
    ids=["by distance", "by time", "no lap totals", "two reps", "pyramid", "split reps"],
)
def test_interval_summary(laps: list[RunLap], expected: IntervalSet | None) -> None:
    assert compute_intervals(laps) == expected


@pytest.mark.parametrize(
    ("kwargs", "expected"),
    [
        ({"duration_min": 45, "primary_zone": "Z2"}, "Rodaje Z2 · 45 min"),
        ({"duration_min": 30, "primary_zone": "Z1"}, "Rodaje Z1 · 30 min"),
        ({"duration_min": 40, "primary_zone": "Z4"}, "Carrera Z4 · 40 min"),
        ({"duration_min": 40}, "Carrera · 40 min"),
        ({"duration_min": 80, "primary_zone": "Z2"}, "Tirada larga · 1 h 20"),
        ({"duration_min": 120, "primary_zone": "Z2"}, "Tirada larga · 2 h"),
        (
            {"duration_min": 50, "is_interval": True, "intervals": IntervalSet(6, 400.0)},
            "Series 6 × 400 m",
        ),
        (
            {"duration_min": 50, "is_interval": True, "intervals": IntervalSet(5, None, 120.0)},
            "Series 5 × 2 min",
        ),
        (
            {"duration_min": 50, "is_interval": True, "intervals": IntervalSet(8, None, 90.0)},
            "Series 8 × 90 s",
        ),
        (
            {"duration_min": 50, "is_interval": True, "intervals": IntervalSet(3)},
            "Series · 3 repeticiones",
        ),
        ({"duration_min": 90, "is_interval": True}, "Series · 1 h 30"),
    ],
)
def test_run_names(kwargs: dict, expected: str) -> None:
    assert session_name(discipline="running", **kwargs) == expected


@pytest.mark.parametrize(
    ("groups", "expected"),
    [
        ([CHEST, CHEST, BACK, ARMS], "Fuerza: tren superior"),
        ([LEGS, LEGS, ARMS], "Fuerza: tren inferior"),
        ([LEGS, LEGS, CHEST], "Fuerza: tren inferior"),
        ([LEGS, CHEST, BACK], "Fuerza: tren superior"),
        ([LEGS, CHEST], "Fuerza: cuerpo completo"),
        ([ARMS, ARMS], "Fuerza: brazos y core"),
        ([], "Fuerza · 1 h"),
    ],
)
def test_strength_names(groups: list[MuscleGroup], expected: str) -> None:
    assert (
        session_name(discipline="strength", duration_min=60, working_groups=tuple(groups))
        == expected
    )


@pytest.mark.parametrize(
    ("discipline", "expected"),
    [("mobility", "Movilidad · 20 min"), ("other_cardio", "Cardio · 20 min")],
)
def test_other_names(discipline: str, expected: str) -> None:
    assert session_name(discipline=discipline, duration_min=20) == expected


def test_duration_rounds_to_whole_minutes() -> None:
    assert format_duration(59.5) == "1 h"
    assert format_duration(0.2) == "1 min"
    assert format_duration(65.4) == "1 h 05"
