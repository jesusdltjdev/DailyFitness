"""Provider-call budget, tokens-per-minute governor and bounded 429 retry (invented data only)."""

from datetime import date, timedelta

import httpx
import pytest

from app.agent.llm import LLMError, OpenAICompatibleClient
from app.services.live_budget import DailyBudget, TpmGovernor

IP = "203.0.113.1"
SCHEMA: dict[str, object] = {"type": "object"}
OK = httpx.Response(200, json={"choices": [{"message": {"content": "{}"}}], "usage": {}})


def test_reserve_the_worst_case_and_refund_the_unused_calls() -> None:
    budget = DailyBudget(global_limit=8, per_client_limit=8)

    assert budget.reserve(IP, 4) is None
    budget.refund(IP, 3)  # the run made 1 call
    assert budget._total == 1
    assert budget.reserve(IP, 4) is None
    assert budget.reserve(IP, 4) == "budget_global"


def test_denial_names_the_budget_that_refused() -> None:
    budget = DailyBudget(global_limit=10, per_client_limit=4)
    assert budget.reserve(IP, 4) is None
    assert budget.reserve(IP, 4) == "budget_ip"
    assert budget.reserve("203.0.113.2", 4) is None
    assert budget.reserve("203.0.113.3", 4) == "budget_global"


def test_a_refund_after_the_day_rolled_over_changes_nothing() -> None:
    day = [date(2026, 12, 14)]
    budget = DailyBudget(global_limit=8, per_client_limit=8, today=lambda: day[0])
    budget.reserve(IP, 4)
    day[0] += timedelta(days=1)
    assert budget.reserve(IP, 4) is None  # counters reset
    budget.refund(IP, 4)
    assert budget._total == 0


def test_burst_serves_snapshots_until_the_window_clears() -> None:
    now = [100.0]
    governor = TpmGovernor(8000, clock=lambda: now[0])

    first = governor.reserve()
    assert first is not None
    governor.settle(first, 4500)
    now[0] += 5
    assert governor.reserve() is None
    now[0] += 5
    assert governor.reserve() is None
    now[0] += 51  # 61 s after the first run
    assert governor.reserve() is not None


def test_a_run_bigger_than_the_cap_does_not_lock_the_governor_forever() -> None:
    now = [0.0]
    governor = TpmGovernor(8000, clock=lambda: now[0])

    first = governor.reserve()
    assert first is not None
    governor.settle(first, 8356)  # a multi-request run went over the per-minute cap
    now[0] += 30
    assert governor.reserve() is None  # still inside the window
    now[0] += 31
    assert governor.reserve() is not None  # empty window: admitted despite the estimate


def test_the_estimate_is_six_thousand_tokens_until_a_run_reports_usage() -> None:
    governor = TpmGovernor(8000, clock=lambda: 0.0)
    assert governor.reserve() is not None
    assert governor.reserve() is None  # 6000 + 6000 > 8000


def test_a_429_blocks_until_its_retry_after() -> None:
    now = [0.0]
    governor = TpmGovernor(8000, clock=lambda: now[0])
    ticket = governor.reserve()
    assert ticket is not None
    governor.settle(ticket, 0)
    governor.rate_limited(ticket, retry_after=30, tokens_used=4080)

    now[0] = 29
    assert governor.reserve() is None
    now[0] = 61  # past retry-after and the minute window
    assert governor.reserve() is not None


def test_limit_zero_is_off() -> None:
    governor = TpmGovernor(0, clock=lambda: 0.0)
    for _ in range(5):
        ticket = governor.reserve()
        assert ticket is not None
        governor.settle(ticket, 9000)
    governor.rate_limited(ticket, retry_after=30, tokens_used=9000)
    assert governor.reserve() is not None


def rate_limited(retry_after: str | None, message: str = "Rate limit reached") -> httpx.Response:
    headers = {"retry-after": retry_after} if retry_after else {}
    body = {"error": {"type": "tokens", "code": "rate_limit_exceeded", "message": message}}
    return httpx.Response(429, json=body, headers=headers)


def client_with(
    responses: list[httpx.Response], sleeps: list[float], clock: list[float] | None = None
) -> tuple[OpenAICompatibleClient, list[httpx.Request]]:
    seen: list[httpx.Request] = []
    queue = iter(responses)

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return next(queue)

    now = clock if clock is not None else [0.0]
    client = OpenAICompatibleClient(
        "groq",
        "m",
        "https://x.invalid",
        "key",
        transport=httpx.MockTransport(handler),
        retries=1,
        timeout_s=20.0,
        sleep=sleeps.append,
        clock=lambda: now[0],
    )
    return client, seen


def test_a_short_retry_after_waits_once_then_succeeds() -> None:
    sleeps: list[float] = []
    client, seen = client_with([rate_limited("4"), OK], sleeps)

    assert client.complete_json("s", "u", SCHEMA) == "{}"
    assert sleeps == [4.0]
    assert len(seen) == 2 == client.stats.calls


def test_retry_after_is_read_from_the_message_when_the_header_is_missing() -> None:
    sleeps: list[float] = []
    message = "TPM: Limit 8000, Used 4080, Requested 5490. Please try again in 3.5s."
    client, _ = client_with([rate_limited(None, message), OK], sleeps)

    client.complete_json("s", "u", SCHEMA)
    assert sleeps == [3.5]


def test_a_long_retry_after_is_not_retried() -> None:
    sleeps: list[float] = []
    message = "TPM: Limit 8000, Used 4080, Requested 5490. Please try again in 11.775s"
    client, seen = client_with([rate_limited(None, message)], sleeps)

    with pytest.raises(LLMError) as raised:
        client.complete_json("s", "u", SCHEMA)
    assert (raised.value.status, raised.value.retry_after, raised.value.tokens_used) == (
        429,
        11.775,
        4080,
    )
    assert sleeps == [] and len(seen) == 1 and client.stats.calls == 1


def test_no_retry_when_it_cannot_end_inside_the_run_deadline() -> None:
    sleeps: list[float] = []
    now = [0.0]
    client, seen = client_with([rate_limited("4")], sleeps, now)
    client.stats.started = -30.0  # 30 s already spent: 30 + 4 + 20 > 50

    with pytest.raises(LLMError):
        client.complete_json("s", "u", SCHEMA)
    assert sleeps == [] and len(seen) == 1


def test_a_server_error_retries_without_sleeping() -> None:
    sleeps: list[float] = []
    client, seen = client_with([httpx.Response(503), OK], sleeps)

    client.complete_json("s", "u", SCHEMA)
    assert sleeps == [] and len(seen) == 2
