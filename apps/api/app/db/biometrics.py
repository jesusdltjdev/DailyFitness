"""Reads behind the Salud screens. RLS decides what is visible."""

from datetime import date

from psycopg import Connection


def fetch_session_dates(conn: Connection, user_id: str, since: date) -> list[date]:
    rows = conn.execute(
        "SELECT workout_date FROM workouts WHERE user_id = %s AND workout_date >= %s",
        (user_id, since),
    ).fetchall()
    return [row[0] for row in rows]


def fetch_nights(conn: Connection, user_id: str, since: date) -> list[tuple]:
    return conn.execute(
        """
        SELECT metric_date, sleep_hours::float8, sleep_efficiency_pct::float8,
               hrv_ms::float8, hr_rest_bpm::float8
        FROM daily_biometrics
        WHERE user_id = %s AND metric_date >= %s
        ORDER BY metric_date
        """,
        (user_id, since),
    ).fetchall()
