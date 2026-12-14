"""Server-side Mistral provider (ADR-003): fake HTTP transport only, no network in CI."""

import json
import os
from datetime import date, timedelta
from typing import Any

import httpx
import pytest

from app.agent.coach import DRAFT_SCHEMA
from app.agent.graph import prescribe
from app.agent.llm import (
    LLMError,
    ProviderNotAllowedError,
    build_llm_client,
    build_mistral_client,
)
from app.config import Settings
from app.services.live_budget import DailyBudget
from tests.evals.profiles import EVAL_CASES
from tests.fakes import INVENTED_CHUNK_ID, naive_draft
from tests.unit.test_coach_agent import retriever

SECRET = "mistral-test-secret"
CONTEXT = next(case.context for case in EVAL_CASES if case.eval_id == "EVAL-04")
# Anything that could single out a person; the prompt must carry none of them (RNF-04).
IDENTIFIER_KEYS = {"user_id", "display_label", "name", "email", "birth_date", "garmin", "ip"}


def enabled(**changes: Any) -> Settings:
    return Settings(enable_mistral_live=True, mistral_api_key=SECRET, **changes)


def chat_reply(content: dict[str, Any] | str) -> httpx.Response:
    text = content if isinstance(content, str) else json.dumps(content, ensure_ascii=False)
    return httpx.Response(
        200,
        json={
            "choices": [{"message": {"content": text}}],
            "usage": {"prompt_tokens": 4000, "completion_tokens": 500},
        },
    )


class Recorder:
    """A Mistral stand-in: answers the naive draft and keeps every request."""

    def __init__(self, *failures: httpx.Response | Exception) -> None:
        self.failures = list(failures)
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if self.failures:
            failure = self.failures.pop(0)
            if isinstance(failure, Exception):
                raise failure
            return failure
        user = json.loads(request.content)["messages"][1]["content"]
        return chat_reply(naive_draft(user) if "planned_session" in user else "{}")

    def client(self) -> Any:
        return build_mistral_client(enabled(), httpx.MockTransport(self))


@pytest.mark.parametrize(
    ("flag", "key", "expected"),
    [(False, SECRET, False), (True, "", False), (True, SECRET, True)],
)
def test_mistral_needs_both_the_kill_switch_and_the_server_key(
    flag: bool, key: str, expected: bool
) -> None:
    settings = Settings(enable_mistral_live=flag, mistral_api_key=key)
    assert settings.mistral_live_enabled is expected
    if not expected:
        with pytest.raises(ProviderNotAllowedError):
            build_mistral_client(settings)


def test_mistral_is_never_reachable_with_a_key_from_the_request() -> None:
    with pytest.raises(ProviderNotAllowedError):
        build_llm_client("mistral", "user-key", enabled(app_env="local"))


def test_request_payload_contract_eu_endpoint_and_no_identifiers() -> None:
    recorder = Recorder()

    run = prescribe(CONTEXT, retrieve=retriever, llm=recorder.client(), source_mode="live_server")

    request = recorder.requests[0]
    assert str(request.url) == "https://api.eu.mistral.ai/v1/chat/completions"
    assert request.headers["authorization"] == f"Bearer {SECRET}"
    body = json.loads(request.content)
    assert set(body) == {
        "model",
        "temperature",
        "top_p",
        "messages",
        "response_format",
        "random_seed",
    }
    assert body["model"] == "mistral-small-latest"
    assert body["response_format"]["json_schema"]["schema"] == DRAFT_SCHEMA
    assert [m["role"] for m in body["messages"]] == ["system", "user"]
    user_payload = json.loads(body["messages"][1]["content"])
    assert set(user_payload) == {
        "planned_session",
        "safety_decision",
        "metrics",
        "heart_rate_zones",
        "strength",
        "nutrition_targets",
        "evidence",
    }
    assert not IDENTIFIER_KEYS & set(_all_keys(user_payload))
    assert SECRET not in request.content.decode()
    # Same schema, guardrails and figure grounding as every other provider.
    prescription = run.prescription
    assert prescription.source_mode == "live_server"
    assert prescription.llm_provider == "mistral"
    assert INVENTED_CHUNK_ID not in [c.chunk_id for c in prescription.citations]


def _all_keys(value: Any) -> list[str]:
    if isinstance(value, dict):
        return [key for k, v in value.items() for key in (k, *_all_keys(v))]
    if isinstance(value, list):
        return [key for item in value for key in _all_keys(item)]
    return []


def test_one_retry_on_a_retryable_status_or_a_timeout() -> None:
    for failure in (httpx.Response(503), httpx.ReadTimeout("slow")):
        recorder = Recorder(failure)
        llm = recorder.client()
        assert llm.complete_json("s", "{}", {}) is not None
        assert len(recorder.requests) == 2
        assert llm.usage == {"input": 4000, "output": 500}


@pytest.mark.parametrize(
    ("failures", "code", "calls"),
    [
        ((httpx.Response(401, json={"error": SECRET}),), "LLM_HTTP_401", 1),
        ((httpx.Response(429), httpx.Response(429)), "LLM_HTTP_429", 2),
        ((httpx.ConnectError("x"), httpx.ConnectError("x")), "LLM_UNREACHABLE", 2),
    ],
)
def test_failures_raise_a_safe_code_without_the_key(
    failures: tuple[httpx.Response | Exception, ...], code: str, calls: int
) -> None:
    recorder = Recorder(*failures)
    with pytest.raises(LLMError) as raised:
        recorder.client().complete_json("s", "{}", {})
    assert str(raised.value).startswith(code)
    assert SECRET not in str(raised.value) and SECRET not in repr(recorder.client())
    assert len(recorder.requests) == calls


def test_budget_caps_each_client_and_the_whole_day() -> None:
    day = [date(2026, 12, 14)]
    budget = DailyBudget(global_limit=3, per_client_limit=2, today=lambda: day[0])

    assert [budget.try_spend("203.0.113.1") for _ in range(3)] == [True, True, False]
    assert budget.try_spend("203.0.113.2") is True
    assert budget.try_spend("203.0.113.3") is False  # global budget spent

    day[0] += timedelta(days=1)
    assert budget.try_spend("203.0.113.1") is True


def test_budget_keeps_no_raw_ip() -> None:
    budget = DailyBudget(global_limit=5, per_client_limit=5)
    budget.try_spend("203.0.113.9")
    assert "203.0.113.9" not in repr(budget._per_client)


@pytest.mark.mistral_live
@pytest.mark.skipif(not os.environ.get("MISTRAL_API_KEY"), reason="MISTRAL_API_KEY not set")
def test_real_mistral_call_passes_the_guardrails() -> None:
    """Opt-in smoke test against the real EU endpoint (costs one or two requests)."""
    llm = build_mistral_client(Settings(enable_mistral_live=True))

    run = prescribe(CONTEXT, retrieve=retriever, llm=llm, source_mode="live_server")

    assert run.prescription.llm_provider == "mistral"
    assert run.result.outcome in ("accepted", "repaired", "fallback")
    assert llm.usage.get("input", 0) > 0
