"""Closed exercise catalog: the app never accepts a typed exercise name (RF-05)."""

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class Exercise:
    exercise_id: str
    name: str
    primary_group: str
    secondary_groups: tuple[str, ...] = ()
    load_convention: str = "total_load"
    is_bilateral_pair: bool = False


_EXERCISES = (
    Exercise("bench_press", "Press de banca con barra", "pecho_hombro", ("brazos_core",)),
    Exercise(
        "incline_dumbbell_press",
        "Press inclinado con mancuernas",
        "pecho_hombro",
        ("brazos_core",),
        "per_hand",
        True,
    ),
    Exercise("overhead_press", "Press militar", "pecho_hombro", ("brazos_core",)),
    Exercise(
        "lateral_raise",
        "Elevaciones laterales",
        "pecho_hombro",
        load_convention="per_hand",
        is_bilateral_pair=True,
    ),
    Exercise("dip", "Fondos en paralelas", "pecho_hombro", ("brazos_core",)),
    Exercise("barbell_row", "Remo con barra", "espalda", ("brazos_core",)),
    Exercise("lat_pulldown", "Jalón al pecho", "espalda", ("brazos_core",)),
    Exercise("pull_up", "Dominadas", "espalda", ("brazos_core",)),
    Exercise("back_squat", "Sentadilla trasera", "pierna", ("brazos_core",)),
    Exercise("romanian_deadlift", "Peso muerto rumano", "pierna", ("espalda",)),
    Exercise("leg_press", "Prensa de piernas", "pierna"),
    Exercise(
        "walking_lunge",
        "Zancadas caminando",
        "pierna",
        load_convention="per_hand",
        is_bilateral_pair=True,
    ),
    Exercise(
        "dumbbell_curl",
        "Curl con mancuernas",
        "brazos_core",
        load_convention="per_hand",
        is_bilateral_pair=True,
    ),
    Exercise("triceps_pushdown", "Extensión de tríceps en polea", "brazos_core"),
)

CATALOG: dict[str, Exercise] = {e.exercise_id: e for e in _EXERCISES}
