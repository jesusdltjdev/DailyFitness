"""Groq live path: strict schema, `json_validate_failed` retry, budget and 429 (offline stubs).

The 400 body is the one Groq returned in the eval rerun of 2026-12-18; `failed_generation`
carries the model's own output and must never reach a log line or a response.
"""

import json
import logging
from collections.abc import Iterator
from typing import Any

import httpx
import pytest
from pydantic import BaseModel

import app.api.coach as coach_api
from app.agent.coach import DRAFT_SCHEMA
from app.agent.contracts import CoachDraft, DailyPrescription
from app.agent.graph import prescribe
from app.agent.llm import (
    GROQ_MAX_COMPLETION_TOKENS,
    LIVE_MAX_CALLS,
    LLMError,
    OpenAICompatibleClient,
    build_live_client,
)
from app.agent.strict_schema import strict_json_schema
from app.config import Settings
from app.services.exercise_catalog import CATALOG
from app.services.live_budget import DailyBudget, TpmGovernor
from tests.fakes import naive_draft
from tests.unit.test_coach_agent import retriever
from tests.unit.test_mistral_provider import CONTEXT, chat_reply, enabled

GROQ_KEY = "groq-test-secret"
IP = "203.0.113.7"
MODEL_OUTPUT = "MODEL-OUTPUT-MUST-NOT-LEAK coach_rationale"
STRICT_KEYS = {"type", "enum", "items", "properties", "required", "additionalProperties"}


def failed_generation() -> httpx.Response:
    message = (
        "Failed to generate JSON. Please adjust your prompt. "
        "See 'failed_generation' for more details."
    )
    error = {
        "message": message,
        "type": "invalid_request_error",
        "code": "json_validate_failed",
        "failed_generation": f'{{"decision_status": "rest", "{MODEL_OUTPUT}": ',
    }
    return httpx.Response(400, json={"error": error})


def truncated() -> httpx.Response:
    return chat_reply('{"decision_status": "maintain_plan", "session_ki')


def rate_limited(retry_after: str) -> httpx.Response:
    body = {"error": {"type": "tokens", "code": "rate_limit_exceeded", "message": "TPM"}}
    return httpx.Response(429, json=body, headers={"retry-after": retry_after})


VALID = "valid"  # the naive draft for a coach prompt (EVAL-04 accepts it), else "{}"


class GroqStub:
    """Replies in order; VALID builds the draft from the request it answers."""

    def __init__(self, *replies: httpx.Response | str) -> None:
        self.replies = list(replies)
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        reply = self.replies.pop(0)
        if isinstance(reply, httpx.Response):
            return reply
        user = json.loads(request.content)["messages"][1]["content"]
        return chat_reply(naive_draft(user) if "planned_session" in user else "{}")


def groq_settings(**changes: Any) -> Settings:
    return Settings(live_provider="groq", enable_live_demo=True, groq_api_key=GROQ_KEY, **changes)


def groq_client(stub: GroqStub, sleeps: list[float] | None = None) -> OpenAICompatibleClient:
    sleep = (sleeps if sleeps is not None else []).append
    return build_live_client(groq_settings(), httpx.MockTransport(stub), sleep=sleep)


def body_of(request: httpx.Request) -> dict[str, Any]:
    return json.loads(request.content)


def objects(schema: dict[str, Any]) -> Iterator[dict[str, Any]]:
    yield schema
    for sub in schema.get("properties", {}).values():
        yield from objects(sub)
    if "items" in schema:
        yield from objects(schema["items"])


# --- strict schema generator -------------------------------------------------------------


def test_the_generated_schema_is_strict_for_the_real_draft_model() -> None:
    schema = strict_json_schema(CoachDraft)

    assert set(schema["properties"]) == set(CoachDraft.model_fields)
    for node in objects(schema):
        assert set(node) <= STRICT_KEYS, node
        if "properties" in node:
            assert node["required"] == list(node["properties"])
            assert node["additionalProperties"] is False
    step = schema["properties"]["run_segments"]["items"]["properties"]["steps"]["items"]
    assert step["properties"]["duration_s"] == {"type": ["integer", "null"]}
    assert step["properties"]["zone"]["enum"] == ["Z1", "Z2", "Z3", "Z4", "Z5"]


def test_the_sent_schema_is_the_generated_one_with_the_catalog_and_decision_first() -> None:
    first = ["decision_status", "session_kind", "session_title"]
    expected = strict_json_schema(CoachDraft, first=first)
    exercise = expected["properties"]["strength_exercises"]["items"]["properties"]
    exercise["exercise_id"]["enum"] = list(CATALOG)

    assert expected == DRAFT_SCHEMA
    assert list(DRAFT_SCHEMA["properties"])[:3] == first
    assert DRAFT_SCHEMA["required"] == list(DRAFT_SCHEMA["properties"])


class _Union(BaseModel):
    value: int | str


class _NullableUnion(BaseModel):
    value: int | str | None


@pytest.mark.parametrize("model", [_Union, _NullableUnion])
def test_unions_other_than_x_or_none_are_refused(model: type[BaseModel]) -> None:
    with pytest.raises(ValueError, match="strict schema"):
        strict_json_schema(model)


# --- request body ---------------------------------------------------------------------


def test_groq_gpt_oss_sends_strict_schema_a_completion_cap_and_low_reasoning() -> None:
    stub = GroqStub(VALID)
    groq_client(stub).complete_json("s", "u", DRAFT_SCHEMA)

    body = body_of(stub.requests[0])
    assert body["response_format"] == {
        "type": "json_schema",
        "json_schema": {"name": "coach_draft", "strict": True, "schema": DRAFT_SCHEMA},
    }
    assert body["max_completion_tokens"] == GROQ_MAX_COMPLETION_TOKENS == 4096
    assert body["reasoning_effort"] == "low"


def test_reasoning_effort_is_sent_only_to_the_models_groq_documents_it_for() -> None:
    stub = GroqStub(VALID)
    settings = groq_settings(groq_model="llama-3.3-70b-versatile")
    build_live_client(settings, httpx.MockTransport(stub)).complete_json("s", "u", {})

    body = body_of(stub.requests[0])
    assert "reasoning_effort" not in body and body["max_completion_tokens"] == 4096


def test_the_mistral_request_is_unchanged() -> None:
    stub = GroqStub(VALID)
    build_live_client(enabled(), httpx.MockTransport(stub)).complete_json("s", "u", {})

    body = body_of(stub.requests[0])
    assert "reasoning_effort" not in body and "max_completion_tokens" not in body


# --- client: json_validate_failed -----------------------------------------------------


def test_a_failed_generation_is_retried_once_with_the_same_request(
    caplog: pytest.LogCaptureFixture,
) -> None:
    stub = GroqStub(failed_generation(), VALID)
    llm = groq_client(stub)

    with caplog.at_level(logging.WARNING):
        llm.complete_json("s", "u", DRAFT_SCHEMA)

    assert llm.stats.calls == 2
    assert stub.requests[0].content == stub.requests[1].content
    assert "LLM_HTTP_400: invalid_request_error: json_validate_failed" in caplog.text
    assert MODEL_OUTPUT not in caplog.text


def test_a_second_failed_generation_raises_the_scrubbed_code_only() -> None:
    stub = GroqStub(failed_generation(), failed_generation())
    llm = groq_client(stub)

    with pytest.raises(LLMError) as raised:
        llm.complete_json("s", "u", DRAFT_SCHEMA)

    assert llm.stats.calls == 2 and raised.value.status == 400
    assert str(raised.value).startswith("LLM_HTTP_400: invalid_request_error: json_validate")
    assert MODEL_OUTPUT not in str(raised.value)


def test_no_failed_generation_retry_past_the_run_deadline() -> None:
    stub = GroqStub(failed_generation(), VALID)
    llm = groq_client(stub)
    llm.stats.started = llm.clock() - 31.0  # 31 s spent: 31 + 20 s timeout > 50 s

    with pytest.raises(LLMError):
        llm.complete_json("s", "u", DRAFT_SCHEMA)
    assert llm.stats.calls == 1


@pytest.mark.parametrize(
    "response",
    [
        # Case: another 400 from Groq is a real request error, not a bad generation.
        httpx.Response(400, json={"error": {"type": "invalid_request_error", "code": "x"}}),
        # Case: a 400 without a JSON body.
        httpx.Response(400, text="bad request"),
    ],
)
def test_other_400s_are_not_retried(response: httpx.Response) -> None:
    stub = GroqStub(response, VALID)
    llm = groq_client(stub)

    with pytest.raises(LLMError):
        llm.complete_json("s", "u", DRAFT_SCHEMA)
    assert llm.stats.calls == 1


def test_mistral_does_not_retry_a_failed_generation_400() -> None:
    stub = GroqStub(failed_generation(), VALID)
    llm = build_live_client(enabled(), httpx.MockTransport(stub))

    with pytest.raises(LLMError):
        llm.complete_json("s", "u", DRAFT_SCHEMA)
    assert llm.stats.calls == 1


# --- coach graph: outcome per reply sequence --------------------------------------------


@pytest.mark.parametrize(
    ("replies", "outcome", "calls"),
    [
        # Case | Input | Expected
        # valid JSON | first reply | accepted, 1 call
        ((VALID,), "accepted", 1),
        # failed generation, then valid | same request retried | accepted, 2 calls
        ((failed_generation(), VALID), "accepted", 2),
        # truncated JSON, then valid | parse error -> repair prompt | repaired, 2 calls
        ((truncated(), VALID), "repaired", 2),
        # failed generation, truncated, valid | retry, then repair | repaired, 3 calls
        ((failed_generation(), truncated(), VALID), "repaired", 3),
        # truncated twice | both drafts unusable | deterministic fallback, 2 calls
        ((truncated(), truncated()), "fallback", 2),
    ],
)
def test_the_coach_outcome_and_calls_per_reply_sequence(
    replies: tuple[httpx.Response | str, ...], outcome: str, calls: int
) -> None:
    stub = GroqStub(*replies)
    llm = groq_client(stub)

    run = prescribe(CONTEXT, retrieve=retriever, llm=llm, source_mode="live_server")

    assert run.result.outcome == outcome
    assert llm.stats.calls == len(stub.requests) == calls <= LIVE_MAX_CALLS


# --- live endpoint core: budget, snapshot fallback, 429 ---------------------------------


class LiveRun:
    def __init__(self, monkeypatch: pytest.MonkeyPatch, *replies: httpx.Response | str) -> None:
        self.stub = GroqStub(*replies)
        self.sleeps: list[float] = []
        self.budget = DailyBudget(global_limit=40, per_client_limit=40)
        self.governor = TpmGovernor(limit=8000)
        transport = httpx.MockTransport(self.stub)
        monkeypatch.setattr(coach_api, "pooled_retriever", lambda pool: retriever)
        monkeypatch.setattr(
            coach_api,
            "build_live_client",
            lambda settings: build_live_client(settings, transport, sleep=self.sleeps.append),
        )

    def __call__(self) -> DailyPrescription | None:
        return coach_api.run_server_live(
            CONTEXT, None, groq_settings(), None, self.budget, self.governor, IP
        )

    @property
    def spent(self) -> int:
        return self.budget._total


def test_a_retried_failed_generation_serves_live_and_spends_two_calls(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    live = LiveRun(monkeypatch, failed_generation(), VALID)

    prescription = live()

    assert prescription is not None and prescription.source_mode == "live_server"
    assert live.spent == 2 == len(live.stub.requests)


def test_two_failed_generations_fall_back_to_the_snapshot_without_leaking(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    live = LiveRun(monkeypatch, failed_generation(), failed_generation())

    with caplog.at_level(logging.WARNING):
        prescription = live()

    assert prescription is None  # the endpoint serves the stored snapshot
    assert live.spent == 2 == len(live.stub.requests)  # no second draft, no loop
    assert "live_fallback reason=provider_error" in caplog.text
    assert "LLM_HTTP_400" in caplog.text and MODEL_OUTPUT not in caplog.text


def test_a_long_429_is_not_retried_and_blocks_the_next_run(monkeypatch: pytest.MonkeyPatch) -> None:
    live = LiveRun(monkeypatch, rate_limited("12"), VALID)

    assert live() is None
    assert live.spent == 1 and live.sleeps == []
    assert live.governor.reserve() is None  # the governor waits out the retry-after
    assert len(live.stub.requests) == 1


def test_a_short_429_waits_once_inside_the_reserved_budget(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    live = LiveRun(monkeypatch, rate_limited("2"), VALID)

    assert live() is not None
    assert live.sleeps == [2.0] and live.spent == 2


def test_a_429_after_the_retry_falls_back_without_a_third_call(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    live = LiveRun(monkeypatch, rate_limited("2"), rate_limited("2"), VALID)

    assert live() is None
    assert live.spent == 2 == len(live.stub.requests) and live.sleeps == [2.0]
