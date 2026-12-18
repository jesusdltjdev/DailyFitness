"""DailyBudget with a shared store: fails closed when it is down (invented data only)."""

import logging
from datetime import date

import pytest

from app.services.live_budget import BudgetStoreError, DailyBudget, Denial

IP = "203.0.113.1"


class DownStore:
    def reserve(
        self, day: date, client: str, units: int, global_limit: int, client_limit: int
    ) -> Denial | None:
        raise BudgetStoreError("OperationalError")

    def refund(self, day: date, client: str, units: int) -> None:
        raise BudgetStoreError("OperationalError")


class RecordingStore:
    def __init__(self) -> None:
        self.refunds: list[int] = []

    def reserve(
        self, day: date, client: str, units: int, global_limit: int, client_limit: int
    ) -> Denial | None:
        return None

    def refund(self, day: date, client: str, units: int) -> None:
        self.refunds.append(units)


def test_a_store_that_is_down_fails_closed_and_logs_the_code(
    caplog: pytest.LogCaptureFixture,
) -> None:
    budget = DailyBudget(global_limit=8, per_client_limit=8, store=DownStore())

    with caplog.at_level(logging.WARNING, logger="app.services.live_budget"):
        # Audit A-1: no per-instance memory counter, so the run serves the snapshot.
        assert budget.reserve(IP, 4) == "budget_store_down"
    assert "budget_store_unavailable detail=OperationalError" in caplog.text
    assert IP not in caplog.text


def test_instances_with_a_down_store_never_admit_a_run() -> None:
    """Two serverless instances each used to spend the whole global cap from memory."""
    instances = [DailyBudget(global_limit=8, per_client_limit=8, store=DownStore()) for _ in "ab"]

    denials = [budget.reserve(f"203.0.113.{n}", 4) for n, budget in enumerate(instances * 2)]

    assert denials == ["budget_store_down"] * 4


def test_a_refund_while_the_store_is_down_never_raises() -> None:
    DailyBudget(global_limit=8, per_client_limit=8, store=DownStore()).refund(IP, 3)


def test_a_refund_of_store_reserved_calls_goes_to_the_store() -> None:
    store = RecordingStore()
    budget = DailyBudget(global_limit=8, per_client_limit=8, store=store)
    assert budget.reserve(IP, 4) is None
    budget.refund(IP, 3)
    assert store.refunds == [3]
    assert budget._total == 0  # nothing was counted in memory


def test_the_client_key_changes_every_day_and_hides_the_ip() -> None:
    days = [date(2026, 12, 14)]
    budget = DailyBudget(5, 5, today=lambda: days[0], secret=b"shared-secret")
    first = budget._client(IP, days[0])
    days[0] = date(2026, 12, 15)
    assert budget._client(IP, days[0]) != first
    assert IP not in first and len(first) == 64


def test_instances_with_the_same_secret_agree_on_the_client_key() -> None:
    day = date(2026, 12, 14)
    one = DailyBudget(5, 5, secret=b"shared-secret")
    two = DailyBudget(5, 5, secret=b"shared-secret")
    assert one._client(IP, day) == two._client(IP, day)
    assert DailyBudget(5, 5)._client(IP, day) != one._client(IP, day)
