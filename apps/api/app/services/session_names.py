"""Names a stored session from its row and, for strength, its sets."""

from collections.abc import Iterable, Mapping

from app.domain.models import MuscleGroup
from app.domain.run_detail import IntervalSet
from app.domain.session_names import session_name


def name_of(row: Mapping, discipline: str, groups: Iterable[str] = ()) -> str:
    """`groups` holds the primary muscle group of every working set."""
    intervals = row.get("intervals")
    return session_name(
        discipline=discipline,
        duration_min=row["duration_min"],
        is_interval=row.get("is_interval", False),
        primary_zone=row.get("primary_zone"),
        intervals=IntervalSet(**intervals) if intervals else None,
        working_groups=tuple(map(MuscleGroup, groups)),
    )
