"""Budgets for server-paid live runs: daily provider calls and tokens per minute.

`DailyBudget` counts provider calls (global and per client IP): a run reserves its worst case
and refunds what it did not use. The counters live in a `BudgetStore`: Postgres (shared by every
API instance, `live_budget_usage`, migration 017) or, without a database, memory (one instance).
If the store is down or slow the run is refused with `budget_store_down` and the request serves
the snapshot (audit A-1, 2026-12-18): a per-instance fallback let every instance spend the whole
global cap, and a busy pool was enough to trigger it. The budget never causes a 5xx.
`TpmGovernor` keeps a run from asking a provider that is still inside its per-minute token
window; it stays per instance (a shared one is future work). The daily counters reset at the
start of each UTC day. Groq's free tier costs nothing; on a paid Mistral plan the hard money
ceiling is the spending limit set in its console (doc 12). Client IPs are kept only as an
HMAC under a secret and the day, never logged.
"""

import hashlib
import hmac
import logging
import secrets
import time
from collections import Counter
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from threading import Lock
from typing import Literal, Protocol

from psycopg import Connection, Rollback
from psycopg import Error as PsycopgError
from psycopg_pool import ConnectionPool, PoolTimeout

logger = logging.getLogger(__name__)

Denial = Literal["budget_ip", "budget_global", "budget_store_down"]
TPM_WINDOW_S = 60.0
DEFAULT_RUN_TOKENS = 6000  # one live run costs about 4000-5500 tokens on Groq (observed)
DEFAULT_BLOCK_S = 10.0  # a 429 without a retry-after


def utc_today() -> date:
    return datetime.now(UTC).date()


GLOBAL_SCOPE = "global"
STORE_TIMEOUT_S = 0.3  # a slower database is treated as down for that request
RETENTION_DAYS = 7


class BudgetStoreError(Exception):
    """The shared store is unreachable or too slow: the run is refused (snapshot)."""


class BudgetStore(Protocol):
    def reserve(
        self, day: date, client: str, units: int, global_limit: int, client_limit: int
    ) -> Denial | None: ...

    def refund(self, day: date, client: str, units: int) -> None: ...


_UPSERT = """
INSERT INTO live_budget_usage (day, scope, calls) VALUES (%(day)s, %(scope)s, %(units)s)
ON CONFLICT (day, scope) DO UPDATE SET calls = live_budget_usage.calls + %(units)s
WHERE live_budget_usage.calls + %(units)s <= %(limit)s
RETURNING calls
"""
_REFUND = """
UPDATE live_budget_usage SET calls = greatest(0, calls - %(units)s)
WHERE day = %(day)s AND scope = ANY(%(scopes)s)
"""
_RETENTION = "DELETE FROM live_budget_usage WHERE day < %(oldest)s"


@dataclass
class PostgresBudgetStore:
    """Atomic shared counters: one guarded UPSERT per scope inside one short transaction."""

    get_pool: Callable[[], ConnectionPool | None]
    timeout_s: float = STORE_TIMEOUT_S

    def reserve(
        self, day: date, client: str, units: int, global_limit: int, client_limit: int
    ) -> Denial | None:
        if units > global_limit:
            return "budget_global"
        if units > client_limit:
            return "budget_ip"
        denial: Denial | None = None
        with self._transaction() as conn:
            conn.execute(_RETENTION, {"oldest": day - timedelta(days=RETENTION_DAYS)})
            if not self._spend(conn, day, GLOBAL_SCOPE, units, global_limit):
                return "budget_global"
            if not self._spend(conn, day, client, units, client_limit):
                denial = "budget_ip"
                raise Rollback  # gives the global calls back with the rest of the transaction
        return denial

    def refund(self, day: date, client: str, units: int) -> None:
        with self._transaction() as conn:
            conn.execute(_REFUND, {"day": day, "units": units, "scopes": [GLOBAL_SCOPE, client]})

    @staticmethod
    def _spend(conn: Connection, day: date, scope: str, units: int, limit: int) -> bool:
        params = {"day": day, "scope": scope, "units": units, "limit": limit}
        return conn.execute(_UPSERT, params).fetchone() is not None

    @contextmanager
    def _transaction(self) -> Iterator[Connection]:
        pool = self.get_pool()
        if pool is None:
            raise BudgetStoreError("no pool")
        try:
            with pool.connection(timeout=self.timeout_s) as conn, conn.transaction():
                conn.execute(
                    "SELECT set_config('statement_timeout', %s, true)",
                    [str(int(self.timeout_s * 1000))],
                )
                yield conn
        except (PsycopgError, PoolTimeout) as exc:
            raise BudgetStoreError(type(exc).__name__) from exc


@dataclass
class DailyBudget:
    global_limit: int
    per_client_limit: int
    today: Callable[[], date] = utc_today
    store: BudgetStore | None = None
    # Shared by all instances when set (a secret every instance knows); else one per process.
    secret: bytes = field(default_factory=lambda: secrets.token_bytes(16), repr=False)
    _day: date | None = field(default=None, init=False)
    _total: int = field(default=0, init=False)
    _per_client: Counter[str] = field(default_factory=Counter, init=False)
    _lock: Lock = field(default_factory=Lock, init=False, repr=False)

    def __post_init__(self) -> None:
        self.secret = self.secret or secrets.token_bytes(16)

    def try_spend(self, client_ip: str, units: int = 1) -> bool:
        """Reserves `units` provider calls if both budgets allow it; False means snapshot."""
        return self.reserve(client_ip, units) is None

    def reserve(self, client_ip: str, units: int = 1) -> Denial | None:
        """Reserves `units` calls; the reason code of the budget that refused, or None."""
        day = self.today()
        client = self._client(client_ip, day)
        if self.store is not None:
            try:
                return self.store.reserve(
                    day, client, units, self.global_limit, self.per_client_limit
                )
            except BudgetStoreError as error:
                # Fail closed: the caller logs `live_fallback reason=budget_store_down`.
                logger.warning("budget_store_unavailable detail=%s", error)
                return "budget_store_down"
        with self._lock:
            self._roll_day(day)
            if self._total + units > self.global_limit:
                return "budget_global"
            if self._per_client[client] + units > self.per_client_limit:
                return "budget_ip"
            self._total += units
            self._per_client[client] += units
            return None

    def refund(self, client_ip: str, units: int) -> None:
        """Gives back reserved calls the run did not make (same UTC day only)."""
        if units <= 0:
            return
        day = self.today()
        client = self._client(client_ip, day)
        if self.store is not None:
            try:
                self.store.refund(day, client, units)
            except BudgetStoreError as error:
                # The calls stay counted: the safe direction.
                logger.warning("budget_refund_lost reason=budget_store_down detail=%s", error)
            return
        with self._lock:
            if day == self._day:
                self._total = max(0, self._total - units)
                self._per_client[client] = max(0, self._per_client[client] - units)

    def _client(self, client_ip: str, day: date) -> str:
        """HMAC of the IP under the secret and the day: a different key every day."""
        key = hashlib.sha256(self.secret + day.isoformat().encode()).digest()
        return hmac.new(key, client_ip.encode(), hashlib.sha256).hexdigest()

    def _roll_day(self, day: date) -> None:
        if day != self._day:
            self._day, self._total = day, 0
            self._per_client.clear()


@dataclass
class _Reservation:
    at: float
    tokens: int


@dataclass
class TpmGovernor:
    """Sliding one-minute token window for providers with a tokens-per-minute cap.

    `limit` 0 turns it off (paid plans, EU provider). A run is admitted when the window is
    empty or the window plus its estimate fits; the estimate is the previous run's real usage.
    A provider 429 blocks new runs until its own retry-after has passed.
    """

    limit: int
    clock: Callable[[], float] = time.monotonic
    default_run_tokens: int = DEFAULT_RUN_TOKENS
    _window: list[_Reservation] = field(default_factory=list, init=False)
    _estimate: int = field(default=0, init=False)
    _blocked_until: float = field(default=0.0, init=False)
    _lock: Lock = field(default_factory=Lock, init=False, repr=False)

    def reserve(self) -> _Reservation | None:
        """A ticket for one run, or None when it would exceed the window (serve the snapshot)."""
        if not self.limit:
            return _Reservation(0.0, 0)
        with self._lock:
            now = self.clock()
            self._window = [r for r in self._window if now - r.at < TPM_WINDOW_S]
            if now < self._blocked_until:
                return None
            estimate = self._estimate or self.default_run_tokens
            used = sum(r.tokens for r in self._window)
            # An empty window always admits: a run bigger than the cap would otherwise
            # never fit and every later run would wait (or serve the snapshot) forever.
            if self._window and used + estimate > self.limit:
                return None
            ticket = _Reservation(now, estimate)
            self._window.append(ticket)
            return ticket

    def settle(self, ticket: _Reservation, tokens: int) -> None:
        """Replaces the estimate with the tokens the run really used."""
        if not self.limit:
            return
        with self._lock:
            ticket.tokens = tokens
            if tokens:
                self._estimate = tokens

    def rate_limited(
        self, ticket: _Reservation, retry_after: float | None, tokens_used: int | None
    ) -> None:
        """A 429: hold new runs for `retry-after` and trust the provider's own token count."""
        if not self.limit:
            return
        with self._lock:
            now = self.clock()
            self._blocked_until = max(self._blocked_until, now + (retry_after or DEFAULT_BLOCK_S))
            if tokens_used:
                ticket.tokens = max(ticket.tokens, tokens_used)
