"""Reads behind the Salud screens. RLS decides what is visible."""

from datetime import date

from psycopg import Connection
from psycopg.rows import dict_row


def fetch_session_dates(conn: Connection, user_id: str, since: date) -> list[date]:
    rows = conn.execute(
        "SELECT workout_date FROM workouts WHERE user_id = %s AND workout_date >= %s",
        (user_id, since),
    ).fetchall()
    return [row[0] for row in rows]


def fetch_nights(conn: Connection, user_id: str, since: date) -> list[dict[str, object]]:
    with conn.cursor(row_factory=dict_row) as cursor:
        return cursor.execute(
            """
            SELECT metric_date AS date, sleep_hours::float8, sleep_efficiency_pct::float8,
                   hrv_ms::float8, hr_rest_bpm::float8, sleep_score, sleep_deep_min,
                   sleep_light_min, sleep_rem_min, sleep_awake_min, sleep_start_local,
                   sleep_end_local, sleep_hr_avg_bpm::float8, sleep_respiration::float8,
                   sleep_spo2_pct::float8, steps, step_goal, steps_distance_m::float8,
                   fitness_age::float8
            FROM daily_biometrics
            WHERE user_id = %s AND metric_date >= %s
            ORDER BY metric_date
            """,
            (user_id, since),
        ).fetchall()
