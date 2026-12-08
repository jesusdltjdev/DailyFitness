"""Gym sessions logged in the app. RLS limits writes to the personal profile."""

from collections.abc import Iterable
from datetime import timedelta
from uuid import UUID

from psycopg import Connection
from psycopg.rows import dict_row

from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.strength_records import DatedSet
from app.schemas.strength import LoggedSet, StrengthSessionRequest
from app.services.exercise_catalog import CATALOG
from app.services.session_names import name_of

SOURCE_APP = "DailyFitness Web"
RECENT_SESSIONS = 30

# The watch recording of the same session: app values win, watch-only columns stay.
ADOPT_WATCH_SESSION = """
UPDATE workouts SET
    external_activity_id = %(external_id)s, workout_date = %(workout_date)s,
    started_at = %(started_at)s, duration_min = %(duration_min)s, srpe = %(srpe)s,
    source_device = %(source_device)s, against_advice = %(against_advice)s
WHERE id = (
    SELECT id FROM workouts
    WHERE user_id = %(user_id)s AND discipline = 'strength'
      AND external_activity_id LIKE 'garmin:%%'
      AND started_at < %(ended_at)s
      AND started_at + duration_min * interval '1 minute' > %(started_at)s
    ORDER BY abs(extract(epoch FROM started_at - %(started_at)s))
    LIMIT 1
)
RETURNING id
"""

INSERT_SESSION = """
INSERT INTO workouts
    (user_id, external_activity_id, workout_date, started_at, discipline, duration_min, srpe,
     source_device, against_advice)
VALUES (%(user_id)s, %(external_id)s, %(workout_date)s, %(started_at)s, 'strength',
        %(duration_min)s, %(srpe)s, %(source_device)s, %(against_advice)s)
ON CONFLICT (user_id, external_activity_id) WHERE external_activity_id IS NOT NULL DO NOTHING
RETURNING id
"""

INSERT_SET = """
INSERT INTO strength_sets
    (workout_id, user_id, set_order, exercise_id, primary_group, secondary_groups, weight_kg,
     reps, load_convention, is_bilateral_pair, is_warmup)
VALUES (%(workout_id)s, %(user_id)s, %(set_order)s, %(exercise_id)s, %(primary_group)s,
        %(secondary_groups)s::text[]::muscle_group_type[], %(weight_kg)s, %(reps)s,
        %(load_convention)s, %(is_bilateral_pair)s, %(is_warmup)s)
"""

# Only a missing rating, or one given here, can be set: watch and app log ratings stay.
RATE_SESSION = """
UPDATE workouts SET srpe = %(srpe)s, srpe_rated_in_app = true
WHERE id = %(workout_id)s AND user_id = %(user_id)s AND discipline = 'strength'
  AND (srpe IS NULL OR srpe_rated_in_app)
"""

SELECT_SESSIONS = f"""
SELECT id AS workout_id, workout_date, started_at, duration_min::float8, srpe, hr_avg_bpm::float8,
       estimated_kcal::float8, source_device, against_advice
FROM workouts
WHERE user_id = %(user_id)s AND discipline = 'strength'
ORDER BY started_at DESC
LIMIT {RECENT_SESSIONS}
"""

SELECT_SETS = """
SELECT workout_id, exercise_id, primary_group::text, weight_kg::float8, reps, is_warmup
FROM strength_sets
WHERE workout_id = ANY(%(ids)s)
ORDER BY set_order
"""


def fetch_is_demo(conn: Connection, user_id: str) -> bool | None:
    """Returns None when the profile does not exist or RLS hides it."""
    row = conn.execute("SELECT is_demo FROM users WHERE user_id = %s", (user_id,)).fetchone()
    return row[0] if row else None


def save_session(
    conn: Connection, user_id: str, session: StrengthSessionRequest, *, against_advice: bool
) -> None:
    """Saving the same session_id again changes nothing."""
    external_id = f"app:{session.session_id}"
    exists = conn.execute(
        "SELECT 1 FROM workouts WHERE user_id = %s AND external_activity_id = %s",
        (user_id, external_id),
    ).fetchone()
    if exists:
        return
    params = {
        "user_id": user_id,
        "external_id": external_id,
        "workout_date": session.started_at.date(),
        "started_at": session.started_at,
        "ended_at": session.started_at + timedelta(minutes=session.duration_min),
        "duration_min": session.duration_min,
        "srpe": session.srpe,
        "source_device": SOURCE_APP,
        "against_advice": against_advice,
    }
    row = (
        conn.execute(ADOPT_WATCH_SESSION, params).fetchone()
        or conn.execute(INSERT_SESSION, params).fetchone()
    )
    if row is None:  # A concurrent request saved it first.
        return
    # What the app logged replaces any sets imported from the watch recording.
    conn.execute("DELETE FROM strength_sets WHERE workout_id = %s", (row[0],))
    insert_sets(conn, row[0], user_id, session.sets)


def insert_sets(
    conn: Connection, workout_id: object, user_id: str, logged_sets: Iterable[LoggedSet]
) -> None:
    sets = []
    for order, logged in enumerate(logged_sets, start=1):
        exercise = CATALOG[logged.exercise_id]
        sets.append(
            logged.model_dump()
            | {
                "workout_id": workout_id,
                "user_id": user_id,
                "set_order": order,
                "primary_group": exercise.primary_group,
                "secondary_groups": list(exercise.secondary_groups),
                "load_convention": exercise.load_convention,
                "is_bilateral_pair": exercise.is_bilateral_pair,
            }
        )
    with conn.cursor() as cursor:
        cursor.executemany(INSERT_SET, sets)


def fetch_sessions(conn: Connection, user_id: str) -> list[dict[str, object]]:
    """Most recent first, each with its sets."""
    with conn.cursor(row_factory=dict_row) as cursor:
        sessions = cursor.execute(SELECT_SESSIONS, {"user_id": user_id}).fetchall()
        ids = [s["workout_id"] for s in sessions]
        sets = cursor.execute(SELECT_SETS, {"ids": ids}).fetchall()
    by_workout: dict[object, list[dict[str, object]]] = {i: [] for i in ids}
    for item in sets:
        by_workout[item.pop("workout_id")].append(item)
    return [_with_sets(s, by_workout[s["workout_id"]]) for s in sessions]


def _with_sets(session: dict, sets: list[dict]) -> dict:
    groups = [item["primary_group"] for item in sets if not item["is_warmup"]]
    stored = [{k: v for k, v in item.items() if k != "primary_group"} for item in sets]
    return session | {"name": name_of(session, "strength", groups), "sets": stored}


def rate_session(conn: Connection, user_id: str, workout_id: UUID, srpe: int) -> bool:
    """False when there is no gym session of this athlete that accepts a rating."""
    params = {"user_id": user_id, "workout_id": workout_id, "srpe": srpe}
    return conn.execute(RATE_SESSION, params).rowcount == 1


def has_strength_session(conn: Connection, user_id: str, workout_id: UUID) -> bool:
    row = conn.execute(
        "SELECT 1 FROM workouts WHERE id = %s AND user_id = %s AND discipline = 'strength'",
        (workout_id, user_id),
    ).fetchone()
    return row is not None


SELECT_ALL_SETS = """
SELECT w.id::text AS session_key, w.workout_date, s.exercise_id, s.primary_group::text,
       s.secondary_groups::text[], s.weight_kg::float8, s.reps, s.load_convention::text,
       s.is_bilateral_pair, s.is_warmup
FROM strength_sets s JOIN workouts w ON w.id = s.workout_id
WHERE s.user_id = %(user_id)s
ORDER BY w.started_at, w.id, s.set_order
"""


def fetch_set_history(conn: Connection, user_id: str) -> list[DatedSet]:
    """Every stored set, oldest first: a record may be older than the recent sessions."""
    with conn.cursor(row_factory=dict_row) as cursor:
        rows = cursor.execute(SELECT_ALL_SETS, {"user_id": user_id}).fetchall()
    return [
        DatedSet(
            workout_date=row.pop("workout_date"),
            session_key=row.pop("session_key"),
            item=StrengthSetInput(
                **row
                | {
                    "primary_group": MuscleGroup(row["primary_group"]),
                    "secondary_groups": tuple(map(MuscleGroup, row["secondary_groups"])),
                }
            ),
        )
        for row in rows
    ]
