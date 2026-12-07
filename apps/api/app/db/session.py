"""Connection pool and transaction-scoped RLS context (schema doc section 5.3)."""

from collections.abc import Iterator
from contextlib import contextmanager

from psycopg import Connection
from psycopg_pool import ConnectionPool


def create_pool(database_url: str) -> ConnectionPool:
    # Neon's PgBouncer runs in transaction mode: no server-side prepared statements.
    # check_connection discards sockets dropped while Neon was suspended.
    return ConnectionPool(
        database_url,
        min_size=1,
        max_size=5,
        timeout=10.0,
        kwargs={"prepare_threshold": None},
        check=ConnectionPool.check_connection,
        open=False,
    )


def bind_rls_context(conn: Connection, *, user_id: str, enable_personal_profile: bool) -> None:
    conn.execute(
        "SELECT set_config('app.current_user_id', %s, true), "
        "set_config('app.allow_personal_profile', %s, true)",
        (user_id, "true" if enable_personal_profile else "false"),
    )


@contextmanager
def rls_transaction(
    pool: ConnectionPool, *, user_id: str = "", enable_personal_profile: bool = False
) -> Iterator[Connection]:
    with pool.connection() as conn, conn.transaction():
        bind_rls_context(conn, user_id=user_id, enable_personal_profile=enable_personal_profile)
        yield conn
