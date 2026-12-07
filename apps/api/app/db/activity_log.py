"""Reads behind the history screen. RLS decides what is visible."""

from psycopg import Connection
from psycopg.rows import dict_row

MAX_ACTIVITIES = 200

SELECT_ACTIVITIES = f"""
SELECT id, workout_date AS date, started_at, discipline::text, duration_min::float8, srpe,
       distance_m::float8, hr_avg_bpm::float8, source_device
FROM workouts
WHERE user_id = %(user_id)s
ORDER BY started_at DESC
LIMIT {MAX_ACTIVITIES}
"""

SELECT_SETS = """
SELECT workout_id, exercise_id, primary_group::text, secondary_groups::text[] AS secondary_groups,
       weight_kg::float8, reps, load_convention::text, is_bilateral_pair, is_warmup
FROM strength_sets
WHERE user_id = %(user_id)s AND workout_id = ANY(%(ids)s)
"""

SELECT_LAST_NIGHT = "SELECT max(metric_date) FROM daily_biometrics WHERE user_id = %(user_id)s"

SELECT_NIGHTS = """
SELECT metric_date AS date, sleep_hours::float8, sleep_efficiency_pct::float8
FROM daily_biometrics
WHERE user_id = %(user_id)s AND metric_date >= %(since)s
"""


def fetch_activities(conn: Connection, user_id: str) -> list[dict]:
    """Most recent first."""
    with conn.cursor(row_factory=dict_row) as cursor:
        return cursor.execute(SELECT_ACTIVITIES, {"user_id": user_id}).fetchall()


def fetch_sets(conn: Connection, user_id: str, workout_ids: list) -> list[dict]:
    with conn.cursor(row_factory=dict_row) as cursor:
        return cursor.execute(SELECT_SETS, {"user_id": user_id, "ids": workout_ids}).fetchall()


def fetch_last_night(conn: Connection, user_id: str):
    return conn.execute(SELECT_LAST_NIGHT, {"user_id": user_id}).fetchone()[0]


def fetch_week_nights(conn: Connection, user_id: str, since) -> list[dict]:
    with conn.cursor(row_factory=dict_row) as cursor:
        return cursor.execute(SELECT_NIGHTS, {"user_id": user_id, "since": since}).fetchall()
