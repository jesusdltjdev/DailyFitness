"""Stored demo snapshots are cached briefly, boundedly and per (user, variant)."""

from datetime import date

from app.agent.contracts import DailyPrescription
from app.services.snapshot_cache import MAX_ENTRIES, TTL_SECONDS, SnapshotCache


class Clock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


def prescription() -> DailyPrescription:
    return DailyPrescription.model_construct(session_date=date(2026, 1, 1))


def test_a_stored_snapshot_is_served_until_the_ttl_expires() -> None:
    clock = Clock()
    cache = SnapshotCache(clock=clock)
    snapshot = prescription()
    cache.put(("demo-a", "planned_workout"), snapshot)

    clock.now += TTL_SECONDS - 1
    assert cache.get(("demo-a", "planned_workout")) is snapshot

    clock.now += 1
    assert cache.get(("demo-a", "planned_workout")) is None


def test_the_key_is_user_and_plan_variant() -> None:
    cache = SnapshotCache()
    cache.put(("demo-a", "planned_workout"), prescription())

    assert cache.get(("demo-a", "rest_day")) is None
    assert cache.get(("demo-b", "planned_workout")) is None


def test_the_oldest_entry_is_evicted_beyond_the_bound() -> None:
    cache = SnapshotCache()
    for index in range(MAX_ENTRIES + 1):
        cache.put((f"demo-{index}", "planned_workout"), prescription())

    assert cache.get(("demo-0", "planned_workout")) is None
    assert cache.get((f"demo-{MAX_ENTRIES}", "planned_workout")) is not None
