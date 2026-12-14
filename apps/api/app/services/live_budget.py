"""Budgets for server-paid live runs: daily provider calls and tokens per minute.

`DailyBudget` counts provider calls (global and per client IP): a run reserves its worst case
and refunds what it did not use. `TpmGovernor` keeps a run from asking a provider that is
still inside its per-minute token window. Both live in this API instance only (not shared
between Vercel instances); the daily counters reset at the start of each UTC day. They bound
the spend of one instance. Groq's free tier costs nothing; on a paid Mistral plan the hard money
ceiling is the spending limit set in its console (doc 12). Client IPs are kept only
as a salted hash, for one day, never logged.
"""

import hashlib
import secrets
import time
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from threading import Lock
from typing import Literal

Denial = Literal["budget_ip", "budget_global"]
TPM_WINDOW_S = 60.0
DEFAULT_RUN_TOKENS = 6000  # one live run costs about 4000-5500 tokens on Groq (observed)
DEFAULT_BLOCK_S = 10.0  # a 429 without a retry-after


def utc_today() -> date:
    return datetime.now(UTC).date()


@dataclass
class DailyBudget:
    global_limit: int
    per_client_limit: int
    today: Callable[[], date] = utc_today
    _day: date | None = field(default=None, init=False)
    _total: int = field(default=0, init=False)
    _per_client: Counter[str] = field(default_factory=Counter, init=False)
    _salt: bytes = field(default_factory=lambda: secrets.token_bytes(16), init=False, repr=False)
    _lock: Lock = field(default_factory=Lock, init=False, repr=False)

    def try_spend(self, client_ip: str, units: int = 1) -> bool:
        """Reserves `units` provider calls if both budgets allow it; False means snapshot."""
        return self.reserve(client_ip, units) is None

    def reserve(self, client_ip: str, units: int = 1) -> Denial | None:
        """Reserves `units` calls; the reason code of the budget that refused, or None."""
        with self._lock:
            self._roll_day()
            client = self._client(client_ip)
            if self._total + units > self.global_limit:
                return "budget_global"
            if self._per_client[client] + units > self.per_client_limit:
                return "budget_ip"
            self._total += units
            self._per_client[client] += units
            return None

    def refund(self, client_ip: str, units: int) -> None:
        """Gives back reserved calls the run did not make (same UTC day only)."""
        with self._lock:
            if self.today() != self._day:
                return
            client = self._client(client_ip)
            self._total = max(0, self._total - units)
            self._per_client[client] = max(0, self._per_client[client] - units)

    def _client(self, client_ip: str) -> str:
        return hashlib.sha256(self._salt + client_ip.encode()).hexdigest()

    def _roll_day(self) -> None:
        today = self.today()
        if today != self._day:
            self._day, self._total = today, 0
            self._per_client.clear()
            self._salt = secrets.token_bytes(16)


@dataclass
class _Reservation:
    at: float
    tokens: int


@dataclass
class TpmGovernor:
    """Sliding one-minute token window for providers with a tokens-per-minute cap.

    `limit` 0 turns it off (paid plans, EU provider). A run is admitted only when the window
    plus its estimate fits; the estimate is the previous run's real usage. A provider 429
    blocks new runs until its own retry-after has passed.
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
            if sum(r.tokens for r in self._window) + estimate > self.limit:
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
