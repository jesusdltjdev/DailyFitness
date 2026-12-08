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
from app.domain.records import (
    RecordedRun,
    RunningWeek,
    compute_longest_week,
    compute_run_records,
)
from app.domain.strength_progression import compute_session_volume
from app.domain.strength_records import DatedSet, compute_lift_records
from app.schemas.history import History, HistoryActivity, LiftRecordItem, Records, RunRecordItem
from app.services.exercise_catalog import CATALOG
from app.services.session_names import name_of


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
    naming_only = ("id", "is_interval", "primary_zone", "intervals")
    values = {k: v for k, v in row.items() if k not in naming_only}
    groups = [item.primary_group for item in sets if not item.is_warmup]
    tonnage, working_sets = compute_session_volume(tuple(sets)) if sets else (None, None)
    return HistoryActivity(
        **values,
        workout_id=row["id"],
        name=name_of(row, row["discipline"], groups),
        load_au=None
        if row["srpe"] is None
        else session_load_au(duration_min=row["duration_min"], srpe=row["srpe"]),
        pace_s_per_km=pace_s_per_km(duration_min=row["duration_min"], distance_m=row["distance_m"])
        if row["discipline"] == "running" and row["distance_m"]
        else None,
        tonnage_kg=tonnage,
        working_sets=working_sets,
    )


def _run_records(runs: list[dict]) -> tuple[list[RunRecordItem], RunningWeek | None]:
    rows = {str(row["id"]): row for row in runs}
    recorded = [
        RecordedRun(key, row["date"], row["duration_min"], row["distance_m"])
        for key, row in rows.items()
    ]
    items = [
        RunRecordItem(
            kind=record.kind,
            workout_id=record.run.key,
            name=name_of(rows[record.run.key], "running"),
            date=record.run.date,
            distance_m=record.run.distance_m,
            duration_min=record.run.duration_min,
            pace_s_per_km=record.pace_s_per_km,
        )
        for record in compute_run_records(recorded)
    ]
    return items, compute_longest_week(recorded)


def _lift_records(history: list[DatedSet], durations: dict[str, float]) -> list[LiftRecordItem]:
    """Ordered by exercise name."""
    # Sets stored on a session of another discipline have no strength session to show.
    history = [entry for entry in history if entry.session_key in durations]
    groups: dict[str, list[str]] = {}
    for entry in history:
        if not entry.item.is_warmup:
            groups.setdefault(entry.session_key, []).append(entry.item.primary_group)
    items = []
    for record in compute_lift_records(history):
        session = {"duration_min": durations[record.session_key]}
        # An exercise no longer in the catalog keeps its identifier.
        exercise = CATALOG.get(record.exercise_id)
        items.append(
            LiftRecordItem(
                exercise_id=record.exercise_id,
                exercise_name=exercise.name if exercise else record.exercise_id,
                e1rm_kg=record.e1rm_kg,
                weight_kg=record.weight_kg,
                reps=record.reps,
                workout_id=record.session_key,
                name=name_of(session, "strength", groups[record.session_key]),
                date=record.workout_date,
            )
        )
    return sorted(items, key=lambda item: item.exercise_name)


def build_records(
    runs: list[dict], set_history: list[DatedSet], strength_durations: dict[str, float]
) -> Records:
    run_records, longest_week = _run_records(runs)
    return Records(
        runs=run_records,
        longest_week=longest_week,
        lifts=_lift_records(set_history, strength_durations),
    )


def reference_day(activities: list[dict], last_night: date | None) -> date | None:
    """The latest day with anything recorded."""
    days = [d for d in (last_night, *(a["date"] for a in activities[:1])) if d]
    return max(days, default=None)


def build_history(
    activities: list[dict],
    sets: list[dict],
    nights: list[dict],
    as_of: date | None,
    records: Records,
) -> History:
    by_workout: dict[object, list[StrengthSetInput]] = {}
    for row in sets:
        by_workout.setdefault(row["workout_id"], []).append(_set(row))
    if as_of is None:
        return History(as_of=None, month_sessions=0, week=None, activities=[], records=records)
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
        records=records,
    )
