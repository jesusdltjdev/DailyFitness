"""Gym routines. RLS limits writes to the personal profile; demo routines come from the seed."""

from uuid import UUID

from psycopg import Connection
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.schemas.routines import Routine, RoutineRequest

SELECT_ROUTINES = """
SELECT id AS routine_id, name, CASE WHEN is_fixed_name THEN name END AS fixed_name, exercises
FROM gym_routines
WHERE user_id = %s
ORDER BY position
"""

INSERT_ROUTINE = """
INSERT INTO gym_routines (user_id, position, name, is_fixed_name, exercises)
SELECT %(user_id)s, count(*) + 1, %(name)s, %(is_fixed_name)s, %(exercises)s
FROM gym_routines WHERE user_id = %(user_id)s
RETURNING id
"""

UPDATE_ROUTINE = """
UPDATE gym_routines SET
    name = %(name)s, is_fixed_name = %(is_fixed_name)s, exercises = %(exercises)s,
    updated_at = now()
WHERE id = %(routine_id)s AND user_id = %(user_id)s
"""

# The unique position constraint is deferred, so rows may swap places within the transaction.
CLOSE_GAP = """
WITH removed AS (
    DELETE FROM gym_routines WHERE id = %(routine_id)s AND user_id = %(user_id)s
    RETURNING position
)
UPDATE gym_routines SET position = position - 1
WHERE user_id = %(user_id)s AND position > (SELECT position FROM removed)
"""

REORDER = """
UPDATE gym_routines SET position = array_position(%(ids)s::uuid[], id)
WHERE user_id = %(user_id)s
"""


def lock_routines(conn: Connection, user_id: str) -> None:
    """Serialises writes of one athlete, so the limit, letters and positions stay consistent."""
    conn.execute(
        "SELECT pg_advisory_xact_lock(hashtextextended('gym_routines:' || %s, 0))", (user_id,)
    )


def fetch_routines(conn: Connection, user_id: str) -> list[Routine]:
    with conn.cursor(row_factory=dict_row) as cursor:
        rows = cursor.execute(SELECT_ROUTINES, (user_id,)).fetchall()
    return [Routine.model_validate(row) for row in rows]


def _params(user_id: str, name: str, routine: RoutineRequest) -> dict[str, object]:
    return {
        "user_id": user_id,
        "name": name,
        "is_fixed_name": routine.fixed_name is not None,
        "exercises": Jsonb(routine.model_dump(mode="json")["exercises"]),
    }


def insert_routine(conn: Connection, user_id: str, name: str, routine: RoutineRequest) -> UUID:
    return conn.execute(INSERT_ROUTINE, _params(user_id, name, routine)).fetchone()[0]


def update_routine(
    conn: Connection, user_id: str, routine_id: UUID, name: str, routine: RoutineRequest
) -> None:
    conn.execute(UPDATE_ROUTINE, _params(user_id, name, routine) | {"routine_id": routine_id})


def delete_routine(conn: Connection, user_id: str, routine_id: UUID) -> None:
    """Past sessions logged from the routine are not linked to it and stay."""
    conn.execute(CLOSE_GAP, {"user_id": user_id, "routine_id": routine_id})


def reorder_routines(conn: Connection, user_id: str, routine_ids: list[UUID]) -> None:
    conn.execute(REORDER, {"user_id": user_id, "ids": routine_ids})
