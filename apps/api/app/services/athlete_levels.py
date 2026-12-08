"""Applies the automatic level rules (app/domain/athlete_level.py) to stored history."""

from psycopg import Connection

from app.db.levels import (
    LevelRow,
    LevelsRow,
    count_biometric_days,
    fetch_activity,
    fetch_levels,
    save_automatic_change,
)
from app.domain.athlete_level import LevelChange, LevelState, TrainingRecord, evaluate_level
from app.domain.models import LevelDiscipline
from app.schemas.levels import AthleteLevels, DisciplineLevel

DISCIPLINES: tuple[LevelDiscipline, ...] = ("running", "strength")


def _row(levels: LevelsRow, discipline: LevelDiscipline) -> LevelRow:
    return levels.running if discipline == "running" else levels.strength


def refresh_levels(conn: Connection, user_id: str) -> list[LevelChange]:
    """Evaluates and stores the automatic changes of a personal profile, applied at once.
    Demo profiles keep their fixed levels; without biometrics nothing is evaluated."""
    levels = fetch_levels(conn, user_id)
    if levels is None or levels.is_demo or levels.as_of is None:
        return []
    as_of = levels.as_of
    records = [
        TrainingRecord(a.workout_date, a.discipline, a.duration_min)
        for a in fetch_activity(conn, user_id, as_of)
    ]
    biometric_days = count_biometric_days(conn, user_id, as_of)
    changes = []
    for discipline in DISCIPLINES:
        row = _row(levels, discipline)
        state = LevelState(row.level, row.origin, row.changed_on)
        change = evaluate_level(discipline, state, records, biometric_days, as_of)
        if change is not None:
            save_automatic_change(conn, user_id, change, as_of)
            changes.append(change)
    return changes


def _discipline_level(row: LevelRow) -> DisciplineLevel:
    return DisciplineLevel(
        level=row.level,
        origin=row.origin,
        changed_on=row.changed_on,
        previous_level=row.previous,
        can_undo=row.origin == "auto" and row.previous is not None,
    )


def build_levels(levels: LevelsRow) -> AthleteLevels:
    return AthleteLevels(
        running=_discipline_level(levels.running), strength=_discipline_level(levels.strength)
    )
