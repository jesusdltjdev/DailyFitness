"""Connection pool and transaction-scoped RLS context (schema doc section 5.3)."""

import logging
from collections.abc import Iterator
from contextlib import contextmanager

from psycopg import Connection
from psycopg.errors import InsufficientPrivilege
from psycopg_pool import ConnectionPool

logger = logging.getLogger(__name__)


# Superusers, BYPASSRLS roles and the tables' owner all skip row-level security.
_BYPASSES_RLS = """
SELECT r.rolsuper OR r.rolbypassrls OR EXISTS (
    SELECT 1 FROM pg_tables t
    WHERE t.schemaname = 'public' AND t.tablename = 'users'
      AND pg_has_role(current_user, t.tableowner, 'USAGE')
)
FROM pg_roles r WHERE r.rolname = current_user
"""


def require_rls_role(conn: Connection) -> None:
    """Refuses a login that would silently ignore demo immutability and profile isolation."""
    with conn.transaction():
        row = conn.execute(_BYPASSES_RLS).fetchone()
    if row is None or row[0]:
        logger.error("Database login bypasses row-level security: use the dailyfitness_app role.")
        raise InsufficientPrivilege("RUNTIME_ROLE_BYPASSES_RLS")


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
        configure=require_rls_role,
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
