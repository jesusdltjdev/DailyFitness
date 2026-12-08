"""Deterministic Spanish names of the athlete's gym routines: never typed by a person (RF-05)."""

from app.domain.models import MuscleGroup

GROUP_LABELS = {
    MuscleGroup.PECHO_HOMBRO: "Pecho y hombro",
    MuscleGroup.ESPALDA: "Espalda",
    MuscleGroup.PIERNA: "Pierna y glúteo",
    MuscleGroup.BRAZOS_CORE: "Brazos y core",
}
FULL_BODY_FROM_GROUPS = 3
LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"


def routine_base_name(set_groups: tuple[MuscleGroup, ...]) -> str:
    """`set_groups` holds the primary muscle group of every set; the busiest group goes first."""
    # A stable sort: on a tie, the group that appears first.
    groups = sorted(dict.fromkeys(set_groups), key=set_groups.count, reverse=True)
    if len(groups) >= FULL_BODY_FROM_GROUPS:
        return "Cuerpo completo"
    return " + ".join(GROUP_LABELS[group] for group in groups)


def lettered_name(base: str, *, current: str | None, taken: set[str]) -> str:
    """Keeps the current name while its muscle groups hold; else takes the next free letter.
    `taken` holds the names of the athlete's other routines."""
    candidates = [f"{base} · {letter}" for letter in LETTERS]
    if current in candidates and current not in taken:
        return current
    return next(name for name in candidates if name not in taken)
