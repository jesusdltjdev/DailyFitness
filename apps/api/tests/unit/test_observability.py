"""RF-12: Langfuse traces are optional, fail-open and free of secrets and identifiers."""

import json
import logging

import httpx
import pytest

from app.agent.llm import LLMError
from app.api.coach import traced_run
from app.config import Settings
from app.observability import LangfuseTracer, build_tracer
from tests.fakes import FakeLLM
from tests.unit.test_coach_agent import CASES, EVIDENCE


def tracer_with(requests: list[httpx.Request], status: int = 200) -> LangfuseTracer:
    def handle(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return httpx.Response(status)

    return LangfuseTracer(
        "https://langfuse.test/", "pk", "sk", transport=httpx.MockTransport(handle)
    )


def attributes(request: httpx.Request) -> dict[str, str]:
    span = json.loads(request.content)["resourceSpans"][0]["scopeSpans"][0]["spans"][0]
    return {a["key"]: a["value"]["stringValue"] for a in span["attributes"]}


@pytest.mark.parametrize("keys", [{}, {"langfuse_public_key": "pk"}])
def test_tracing_is_off_without_both_keys(keys: dict[str, str]) -> None:
    assert build_tracer(Settings(**keys)) is None


def test_a_run_is_traced_without_prompts_or_metrics() -> None:
    requests: list[httpx.Request] = []
    tracer = tracer_with(requests)
    llm = FakeLLM(usage={"input": 10, "output": 5})
    run = traced_run(CASES["EVAL-04"], lambda _: list(EVIDENCE), llm, tracer)
    tracer.close()

    [request] = requests
    assert str(request.url) == "https://langfuse.test/api/public/otel/v1/traces"
    assert request.headers["x-langfuse-ingestion-version"] == "4"
    sent = attributes(request)
    assert sent["langfuse.observation.metadata.guardrail_outcome"] == run.result.outcome
    assert sent["langfuse.observation.metadata.template_keys"] == ",".join(run.template_keys)
    assert EVIDENCE[0].chunk_id in sent["langfuse.observation.metadata.chunk_ids"]
    assert json.loads(sent["langfuse.observation.usage_details"]) == {"input": 10, "output": 5}
    body = request.content.decode()
    assert run.prescription.coach_rationale not in body and "hrv_z" not in body


def test_provider_failures_are_traced_and_delivery_errors_are_swallowed(
    caplog: pytest.LogCaptureFixture,
) -> None:
    def fail(_: str) -> str:
        raise LLMError("LLM_HTTP_401")

    requests: list[httpx.Request] = []
    tracer = tracer_with(requests, status=500)
    with caplog.at_level(logging.WARNING), pytest.raises(LLMError):
        traced_run(CASES["EVAL-04"], lambda _: list(EVIDENCE), FakeLLM(fail), tracer)
    tracer.close()

    assert attributes(requests[0])["langfuse.observation.metadata.guardrail_outcome"] == "error"
    assert "Langfuse trace dropped: HTTPStatusError" in caplog.text
