"""Writes to the profile row. RLS lets the runtime role change only the local personal profile."""

from psycopg import Connection

from app.domain.models import RunnerLevel


def save_runner_level(conn: Connection, user_id: str, runner_level: RunnerLevel) -> None:
    conn.execute(
        "UPDATE users SET runner_level = %s, updated_at = now() WHERE user_id = %s",
        (runner_level, user_id),
    )
