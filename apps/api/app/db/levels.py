"""Reads and writes of the athlete levels. RLS and the demo guard let the runtime role change
only the local personal profile."""

from dataclasses import dataclass
from datetime import date

from psycopg import Connection, sql
from psycopg.rows import class_row

from app.db.history import LEVEL_LOOKBACK_DAYS, ActivityRow
from app.domain.athlete_level import WEEK_DAYS, WINDOW_WEEKS, LevelChange
from app.domain.models import AthleteLevel, LevelDiscipline, LevelOrigin

# Column prefix of each discipline: running kept the column name of migration 008.
COLUMN: dict[LevelDiscipline, str] = {"running": "runner_level", "strength": "strength_level"}


@dataclass(frozen=True, slots=True)
class LevelRow:
    level: AthleteLevel
    origin: LevelOrigin | None
    changed_on: date | None
    previous: AthleteLevel | None


@dataclass(frozen=True, slots=True)
class LevelsRow:
    is_demo: bool
    running: LevelRow
    strength: LevelRow
    # Latest night with biometrics: the reference day of the automatic rules.
    as_of: date | None


def _columns(discipline: LevelDiscipline) -> sql.Composable:
    prefix = COLUMN[discipline]
    return sql.SQL("COALESCE({level}, 'experienced'), {origin}, {changed_on}, {previous}").format(
        level=sql.Identifier(prefix),
        origin=sql.Identifier(f"{prefix}_origin"),
        changed_on=sql.Identifier(f"{prefix}_changed_on"),
        previous=sql.Identifier(f"{prefix}_previous"),
    )


def fetch_levels(conn: Connection, user_id: str) -> LevelsRow | None:
    """None when the profile does not exist or RLS hides it."""
    query = sql.SQL(
        "SELECT is_demo, {running}, {strength}, "
        "(SELECT max(metric_date) FROM daily_biometrics b WHERE b.user_id = u.user_id) "
        "FROM users u WHERE user_id = %s"
    ).format(running=_columns("running"), strength=_columns("strength"))
    row = conn.execute(query, (user_id,)).fetchone()
    if row is None:
        return None
    return LevelsRow(row[0], LevelRow(*row[1:5]), LevelRow(*row[5:9]), row[9])


def fetch_activity(conn: Connection, user_id: str, as_of: date) -> list[ActivityRow]:
    """Sessions of the 156-week window ending on `as_of`."""
    with conn.cursor(row_factory=class_row(ActivityRow)) as cursor:
        return cursor.execute(
            "SELECT workout_date, discipline::text, duration_min::float8 FROM workouts "
            "WHERE user_id = %s AND workout_date BETWEEN %s::date - %s AND %s "
            "ORDER BY workout_date",
            (user_id, as_of, LEVEL_LOOKBACK_DAYS, as_of),
        ).fetchall()


def count_biometric_days(conn: Connection, user_id: str, as_of: date) -> int:
    """Days with biometrics in the 26-week window ending on `as_of`."""
    row = conn.execute(
        "SELECT count(DISTINCT metric_date) FROM daily_biometrics "
        "WHERE user_id = %s AND metric_date BETWEEN %s::date - %s AND %s",
        (user_id, as_of, WINDOW_WEEKS * WEEK_DAYS - 1, as_of),
    ).fetchone()
    return int(row[0]) if row else 0


def _update(
    conn: Connection,
    user_id: str,
    discipline: LevelDiscipline,
    assignments: str,
    params: tuple[object, ...],
    condition: str = "",
) -> bool:
    prefix = COLUMN[discipline]
    query = sql.SQL(
        "UPDATE users SET " + assignments + ", updated_at = now() WHERE user_id = %s" + condition
    ).format(
        level=sql.Identifier(prefix),
        origin=sql.Identifier(f"{prefix}_origin"),
        changed_on=sql.Identifier(f"{prefix}_changed_on"),
        previous=sql.Identifier(f"{prefix}_previous"),
    )
    return conn.execute(query, (*params, user_id)).rowcount == 1


def save_manual_level(
    conn: Connection, user_id: str, discipline: LevelDiscipline, level: AthleteLevel
) -> None:
    """A choice in Perfil always wins and starts the 12-week lock (no undo)."""
    _update(
        conn,
        user_id,
        discipline,
        "{level} = %s, {origin} = 'manual', {changed_on} = CURRENT_DATE, {previous} = NULL",
        (level,),
    )


def save_automatic_change(conn: Connection, user_id: str, change: LevelChange, on: date) -> None:
    _update(
        conn,
        user_id,
        change.discipline,
        "{level} = %s, {origin} = 'auto', {changed_on} = %s, {previous} = %s",
        (change.to_level, on, change.from_level),
    )


def undo_automatic_change(conn: Connection, user_id: str, discipline: LevelDiscipline) -> bool:
    """Back to the level before the last automatic change; counts as a manual choice.
    False when the last change was not automatic."""
    return _update(
        conn,
        user_id,
        discipline,
        "{level} = {previous}, {origin} = 'manual', {changed_on} = CURRENT_DATE, {previous} = NULL",
        (),
        " AND {origin} = 'auto' AND {previous} IS NOT NULL",
    )
