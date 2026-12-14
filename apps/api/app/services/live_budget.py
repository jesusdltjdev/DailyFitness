"""Daily request budget for server-paid live runs (global and per client IP).

Counters live in this API instance only and reset at the start of each UTC day. They bound
the spend of one instance. The free Mistral plan costs nothing; on a paid plan the hard money
ceiling is the spending limit set in the Mistral console (doc 12). Client IPs are kept only as a salted hash, for one day, never logged.
"""

import hashlib
import secrets
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from threading import Lock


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

    def try_spend(self, client_ip: str) -> bool:
        """Counts one request if both budgets allow it; False means serve the snapshot."""
        with self._lock:
            self._roll_day()
            client = hashlib.sha256(self._salt + client_ip.encode()).hexdigest()
            if self._total >= self.global_limit:
                return False
            if self._per_client[client] >= self.per_client_limit:
                return False
            self._total += 1
            self._per_client[client] += 1
            return True

    def _roll_day(self) -> None:
        today = self.today()
        if today != self._day:
            self._day, self._total = today, 0
            self._per_client.clear()
            self._salt = secrets.token_bytes(16)
