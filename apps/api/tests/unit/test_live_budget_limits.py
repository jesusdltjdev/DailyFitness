"""DailyBudget limits and refunds against a shared store (invented data only)."""

import logging
from datetime import date

import pytest

from app.services.live_budget import BudgetStoreError, DailyBudget, Denial, PostgresBudgetStore

IP = "203.0.113.1"


class RefundFailingStore:
    """Grants everything; every refund fails."""

    def reserve(
        self, day: date, client: str, units: int, global_limit: int, client_limit: int
    ) -> Denial | None:
        return None

    def refund(self, day: date, client: str, units: int) -> None:
        raise BudgetStoreError("OperationalError")


@pytest.mark.parametrize(
    ("global_limit", "client_limit", "units", "denial"),
    [
        # Case: more units than the whole day allows -> the global budget is the one reported.
        (3, 10, 4, "budget_global"),
        # Case: more units than one client may spend -> the client budget.
        (10, 3, 4, "budget_ip"),
        # Case: both are exceeded -> the global budget wins.
        (3, 3, 4, "budget_global"),
    ],
)
def test_a_request_bigger_than_a_limit_is_denied_before_touching_the_database(
    global_limit: int, client_limit: int, units: int, denial: Denial
) -> None:
    def no_pool() -> None:
        raise AssertionError("the database must not be asked")

    store = PostgresBudgetStore(no_pool)  # type: ignore[arg-type]

    assert store.reserve(date(2026, 12, 18), IP, units, global_limit, client_limit) == denial


def test_a_store_that_fails_a_refund_never_breaks_the_request(
    caplog: pytest.LogCaptureFixture,
) -> None:
    budget = DailyBudget(global_limit=8, per_client_limit=8, store=RefundFailingStore())
    assert budget.reserve(IP, 4) is None

    with caplog.at_level(logging.WARNING, logger="app.services.live_budget"):
        budget.refund(IP, 4)  # the store holds the units: it is asked, fails, and only logs

    assert "reason=budget_store_down" in caplog.text
    assert IP not in caplog.text
