"""Maps stored sessions to the progression screen. Arithmetic lives in app/domain/."""

from datetime import date

from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.progression import DatedSet, strength_progress, weekly_running_volume
from app.schemas.progression import Progression, StrengthGroup
from app.services.exercise_catalog import CATALOG


def _dated(row: dict, day: date) -> DatedSet:
    values = {k: v for k, v in row.items() if k != "workout_id"}
    values["primary_group"] = MuscleGroup(row["primary_group"])
    values["secondary_groups"] = tuple(MuscleGroup(g) for g in row["secondary_groups"])
    return DatedSet(day, str(row["workout_id"]), StrengthSetInput(**values))


def build_progression(activities: list[dict], sets: list[dict], as_of: date | None) -> Progression:
    if as_of is None:
        return Progression(as_of=None, running_weeks=[], strength=[])
    days = {a["id"]: a["date"] for a in activities}
    runs = tuple((a["date"], a["distance_m"]) for a in activities if a["discipline"] == "running")
    groups = strength_progress(tuple(_dated(s, days[s["workout_id"]]) for s in sets), as_of)
    return Progression(
        as_of=as_of,
        running_weeks=list(weekly_running_volume(runs, as_of)),
        strength=[
            StrengthGroup(
                muscle_group=g.muscle_group,
                relative_progress_pct=g.relative_progress_pct,
                compared_exercises=g.compared_exercises,
                fractional_sets_7d=g.fractional_sets_7d,
                sessions_30d=g.sessions_30d,
                top_exercise_name=CATALOG[g.top_exercise_id].name
                if g.top_exercise_id in CATALOG
                else None,
                top_e1rm_kg=g.top_e1rm_kg,
                trend=list(g.trend),
            )
            for g in groups
        ],
    )
