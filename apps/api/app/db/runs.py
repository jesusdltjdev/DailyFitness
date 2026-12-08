"""Recorded runs and their interval mark. RLS decides what is visible."""

from uuid import UUID

from psycopg import Connection
from psycopg.rows import dict_row

MAX_RUNS = 50

COLUMNS = """
    id AS run_id, workout_date AS date, started_at, duration_min::float8,
    distance_m::float8, hr_avg_bpm::float8, hr_max_bpm::float8, estimated_kcal::float8,
    zone_minutes, source_device, is_interval, primary_zone::text
"""

LIST_RUNS = f"""
SELECT {COLUMNS}, run_detail->'intervals' AS intervals FROM workouts
WHERE user_id = %(user_id)s AND discipline = 'running'
ORDER BY started_at DESC
LIMIT {MAX_RUNS}
"""

ONE_RUN = f"""
SELECT {COLUMNS}, run_detail, speed_cv::float8, half_splits, interval_origin
FROM workouts
WHERE user_id = %(user_id)s AND discipline = 'running' AND id = %(run_id)s
"""


# A value set here wins over detection and survives a later sync. The automatic result is kept
# aside (SET reads the old row) so the mark can be cleared.
SET_INTERVAL = """
UPDATE workouts SET is_interval = %(is_interval)s, interval_origin = 'manual',
    auto_is_interval = CASE WHEN interval_origin = 'auto' THEN is_interval
                            ELSE auto_is_interval END
WHERE user_id = %(user_id)s AND discipline = 'running' AND id = %(run_id)s
"""


def set_interval(conn: Connection, user_id: str, run_id: UUID, is_interval: bool) -> bool:
    """False when the profile has no such run."""
    params = {"user_id": user_id, "run_id": run_id, "is_interval": is_interval}
    return conn.execute(SET_INTERVAL, params).rowcount == 1


# An unknown automatic result keeps the current value until the next sync.
CLEAR_INTERVAL = """
UPDATE workouts SET is_interval = coalesce(auto_is_interval, is_interval),
    interval_origin = 'auto'
WHERE user_id = %(user_id)s AND discipline = 'running' AND id = %(run_id)s
"""


def clear_interval(conn: Connection, user_id: str, run_id: UUID) -> bool:
    """False when the profile has no such run."""
    return conn.execute(CLEAR_INTERVAL, {"user_id": user_id, "run_id": run_id}).rowcount == 1


def fetch_runs(conn: Connection, user_id: str) -> list[dict]:
    with conn.cursor(row_factory=dict_row) as cursor:
        return cursor.execute(LIST_RUNS, {"user_id": user_id}).fetchall()


def fetch_run(conn: Connection, user_id: str, run_id: UUID) -> dict | None:
    with conn.cursor(row_factory=dict_row) as cursor:
        return cursor.execute(ONE_RUN, {"user_id": user_id, "run_id": run_id}).fetchone()
