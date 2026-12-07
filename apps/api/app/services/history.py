"""Maps stored sessions to the history screen. Arithmetic lives in app/domain/."""

from datetime import date

from app.domain.history import (
    SessionRecord,
    WeekNight,
    compute_week_summary,
    pace_s_per_km,
    session_load_au,
    sessions_in_month,
)
from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.strength_progression import compute_session_volume
from app.schemas.history import History, HistoryActivity


def _set(row: dict) -> StrengthSetInput:
    values = {k: v for k, v in row.items() if k != "workout_id"}
    return StrengthSetInput(
        **values
        | {
            "primary_group": MuscleGroup(row["primary_group"]),
            "secondary_groups": tuple(MuscleGroup(g) for g in row["secondary_groups"]),
        }
    )


def _activity(row: dict, sets: list[StrengthSetInput]) -> HistoryActivity:
    values = {k: v for k, v in row.items() if k != "id"}
    tonnage, working_sets = compute_session_volume(tuple(sets)) if sets else (None, None)
    return HistoryActivity(
        **values,
        workout_id=row["id"],
        load_au=session_load_au(duration_min=row["duration_min"], srpe=row["srpe"]),
        pace_s_per_km=pace_s_per_km(duration_min=row["duration_min"], distance_m=row["distance_m"])
        if row["discipline"] == "running" and row["distance_m"]
        else None,
        tonnage_kg=tonnage,
        working_sets=working_sets,
    )


def reference_day(activities: list[dict], last_night: date | None) -> date | None:
    """The latest day with anything recorded."""
    days = [d for d in (last_night, *(a["date"] for a in activities[:1])) if d]
    return max(days, default=None)


def build_history(
    activities: list[dict], sets: list[dict], nights: list[dict], as_of: date | None
) -> History:
    by_workout: dict[object, list[StrengthSetInput]] = {}
    for row in sets:
        by_workout.setdefault(row["workout_id"], []).append(_set(row))
    if as_of is None:
        return History(as_of=None, month_sessions=0, week=None, activities=[])
    return History(
        as_of=as_of,
        month_sessions=sessions_in_month(dates=tuple(a["date"] for a in activities), as_of=as_of),
        week=compute_week_summary(
            sessions=tuple(
                SessionRecord(
                    a["date"], a["discipline"], a["duration_min"], a["srpe"], a["distance_m"]
                )
                for a in activities
            ),
            nights=tuple(WeekNight(**n) for n in nights),
            as_of=as_of,
        ),
        activities=[_activity(a, by_workout.get(a["id"], [])) for a in activities],
    )
