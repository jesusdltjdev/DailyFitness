"""Bounded TTL cache of stored demo snapshots (audit M1).

Only stored snapshots go in: never live results and never a missing snapshot. It lives in this
instance only and holds the same invented demo data the CDN already serves.
"""

import time
from collections import OrderedDict
from collections.abc import Callable
from threading import Lock

from app.agent.contracts import DailyPrescription

TTL_SECONDS = 300.0
MAX_ENTRIES = 16

type SnapshotKey = tuple[str, str]


class SnapshotCache:
    def __init__(
        self,
        ttl: float = TTL_SECONDS,
        max_entries: int = MAX_ENTRIES,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._ttl = ttl
        self._max_entries = max_entries
        self._clock = clock
        self._lock = Lock()
        self._entries: OrderedDict[SnapshotKey, tuple[float, DailyPrescription]] = OrderedDict()

    def get(self, key: SnapshotKey) -> DailyPrescription | None:
        with self._lock:
            entry = self._entries.get(key)
            if entry is None:
                return None
            if self._clock() >= entry[0]:
                del self._entries[key]
                return None
            self._entries.move_to_end(key)
            return entry[1]

    def put(self, key: SnapshotKey, prescription: DailyPrescription) -> None:
        with self._lock:
            self._entries[key] = (self._clock() + self._ttl, prescription)
            self._entries.move_to_end(key)
            while len(self._entries) > self._max_entries:
                self._entries.popitem(last=False)
