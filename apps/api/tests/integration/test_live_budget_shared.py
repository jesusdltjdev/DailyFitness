"""Shared live budget on a real database (migration 017; invented data only).

Needs DATABASE_OWNER_URL and DATABASE_URL of a migrated disposable database.
"""

import threading
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import errors
from psycopg_pool import ConnectionPool

from app.config import Settings
from app.main import create_app
from app.services.live_budget import RETENTION_DAYS, DailyBudget, PostgresBudgetStore
from tests.integration.test_personal_profile_privacy import OWNER_URL, app_role_url

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

DAY = date(2026, 12, 14)
SECRET = b"shared-secret"


@pytest.fixture
def pool() -> Iterator[ConnectionPool]:
    with psycopg.connect(OWNER_URL, autocommit=True) as owner:
        owner.execute("DELETE FROM live_budget_usage")
    with ConnectionPool(app_role_url(), min_size=1, max_size=12, open=True) as pool:
        yield pool


def instance(pool: ConnectionPool, global_limit: int, per_ip: int) -> DailyBudget:
    return DailyBudget(
        global_limit,
        per_ip,
        today=lambda: DAY,
        store=PostgresBudgetStore(lambda: pool),
        secret=SECRET,
    )


def rows(pool: ConnectionPool) -> list[tuple[date, str, int]]:
    with pool.connection() as conn:
        return conn.execute("SELECT day, scope, calls FROM live_budget_usage").fetchall()


def test_two_instances_never_spend_more_than_the_shared_cap(pool: ConnectionPool) -> None:
    one, two = instance(pool, 8, 8), instance(pool, 8, 8)

    results = [one.reserve("203.0.113.1", 4), two.reserve("203.0.113.2", 4)]
    results += [one.reserve("203.0.113.3", 4), two.reserve("203.0.113.4", 4)]

    assert results == [None, None, "budget_global", "budget_global"]
    assert dict((scope, calls) for _, scope, calls in rows(pool))["global"] == 8


def test_the_per_ip_cap_is_shared_and_a_refusal_keeps_no_global_calls(
    pool: ConnectionPool,
) -> None:
    one, two = instance(pool, 90, 4), instance(pool, 90, 4)

    assert one.reserve("203.0.113.1", 4) is None
    assert two.reserve("203.0.113.1", 4) == "budget_ip"
    assert dict((scope, calls) for _, scope, calls in rows(pool))["global"] == 4


def test_twenty_concurrent_reservations_admit_exactly_ten(pool: ConnectionPool) -> None:
    budget = instance(pool, 40, 40)

    with ThreadPoolExecutor(max_workers=10) as executor:
        results = list(executor.map(lambda _: budget.reserve("203.0.113.1", 4), range(20)))

    assert results.count(None) == 10
    assert results.count("budget_global") == 10


def test_a_refund_gives_calls_back(pool: ConnectionPool) -> None:
    budget = instance(pool, 8, 8)
    budget.reserve("203.0.113.1", 4)
    budget.refund("203.0.113.1", 3)
    assert sorted(calls for _, _, calls in rows(pool)) == [1, 1]


def test_the_table_holds_no_raw_ip_and_no_user_id(pool: ConnectionPool) -> None:
    instance(pool, 8, 8).reserve("203.0.113.9", 4)

    scopes = {scope for _, scope, _ in rows(pool)}
    assert "global" in scopes
    assert not any("203.0.113.9" in scope for scope in scopes)
    assert all(scope == "global" or len(scope) == 64 for scope in scopes)
    with pool.connection() as conn:
        columns = conn.execute(
            "SELECT column_name FROM information_schema.columns "
            "WHERE table_name = 'live_budget_usage'"
        ).fetchall()
    assert {name for (name,) in columns} == {"day", "scope", "calls"}


def test_rows_older_than_a_week_are_removed_on_the_next_write(pool: ConnectionPool) -> None:
    old = DAY - timedelta(days=RETENTION_DAYS + 1)
    recent = DAY - timedelta(days=RETENTION_DAYS)
    with pool.connection() as conn:
        conn.execute(
            "INSERT INTO live_budget_usage VALUES (%s, 'global', 5), (%s, 'global', 5)",
            (old, recent),
        )

    instance(pool, 8, 8).reserve("203.0.113.1", 1)

    assert {day for day, _, _ in rows(pool)} == {recent, DAY}


def test_the_demo_role_still_cannot_write_demo_rows() -> None:
    with psycopg.connect(OWNER_URL) as conn:
        conn.execute("SET LOCAL ROLE dailyfitness_app")
        conn.execute(
            "SELECT set_config('app.current_user_id', 'demo-optimo', true), "
            "set_config('app.allow_personal_profile', 'false', true)"
        )
        with pytest.raises((errors.InsufficientPrivilege, errors.RaiseException)):
            conn.execute(
                "INSERT INTO daily_biometrics (user_id, metric_date, hrv_ms, hrv_metric_type, "
                "source_device) VALUES ('demo-optimo', '2000-01-02', 60, 'rmssd', 'test-device')"
            )
        conn.rollback()


def test_a_dead_database_never_breaks_the_coach_request(
    caplog: pytest.LogCaptureFixture,
) -> None:
    settings = Settings(database_url="postgresql://x:y@127.0.0.1:1/none")
    with TestClient(create_app(settings)) as client:
        budget: DailyBudget = client.app.state.live_budget  # type: ignore[attr-defined]
        assert budget.reserve("203.0.113.1", 4) == "budget_store_down"
    assert "budget_store_unavailable" in caplog.text


def test_a_busy_pool_serves_snapshots_instead_of_overspending() -> None:
    """Audit A-1: contention made each instance spend the whole cap from its own memory."""
    with psycopg.connect(OWNER_URL, autocommit=True) as owner:
        owner.execute("DELETE FROM live_budget_usage")
    with ConnectionPool(app_role_url(), min_size=1, max_size=1, open=True) as busy_pool:
        instances = [instance(busy_pool, 8, 8) for _ in "ab"]
        hold, release = threading.Event(), threading.Event()

        def another_request() -> None:  # holds the only connection
            with busy_pool.connection():
                hold.set()
                release.wait(10)

        holder = threading.Thread(target=another_request)
        holder.start()
        try:
            assert hold.wait(5)
            denials = [b.reserve(f"203.0.113.{n}", 4) for n, b in enumerate(instances * 2)]
        finally:
            release.set()
            holder.join()
        assert denials == ["budget_store_down"] * 4
        assert rows(busy_pool) == []
