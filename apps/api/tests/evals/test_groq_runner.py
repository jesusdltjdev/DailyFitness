"""The Groq eval runner: throttle, 429, request cap, resume and secrets (MockTransport only)."""

import json
from datetime import UTC, datetime
from pathlib import Path

import httpx
import pytest

from app.agent.llm import OpenAICompatibleClient, build_live_client
from app.config import Settings
from app.services.live_budget import TpmGovernor
from tests.evals import groq_runner
from tests.evals.groq_runner import CaseResult, Runner
from tests.evals.profiles import EVAL_CASES, EvalCase

KEY = "gsk_test_key_that_must_never_leak"
OK_RESULT = CaseResult(True, True, True, True, True, "ok", 1.0)


class FakeTime:
    def __init__(self) -> None:
        self.now = 1000.0
        self.slept: list[float] = []

    def clock(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.slept.append(seconds)
        self.now += seconds


def reply(tokens: int = 5000) -> httpx.Response:
    body = {
        "choices": [{"message": {"content": "{}"}}],
        "usage": {"prompt_tokens": tokens - 500, "completion_tokens": 500},
    }
    return httpx.Response(200, json=body)


def make_runner(
    tmp_path: Path,
    handler: httpx.MockTransport | None = None,
    *,
    max_requests: int = 90,
    time: FakeTime | None = None,
    lines: list[str] | None = None,
) -> tuple[Runner, FakeTime, list[httpx.Request]]:
    clock = time or FakeTime()
    seen: list[httpx.Request] = []

    def respond(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return reply()

    transport = handler or httpx.MockTransport(respond)
    settings = Settings(enable_live_demo=True, live_provider="groq", groq_api_key=KEY)

    def build(inner: httpx.BaseTransport) -> OpenAICompatibleClient:
        return build_live_client(settings, inner, sleep=clock.sleep, clock=clock.clock)

    def evaluate(_case: EvalCase, llm: OpenAICompatibleClient) -> CaseResult:
        llm.complete_json("system", "user", {})
        return OK_RESULT

    out = lines if lines is not None else []
    runner = Runner(
        evaluate=evaluate,
        build_client=build,
        transport=transport,
        results=tmp_path / "groq.jsonl",
        governor=TpmGovernor(limit=8000, clock=clock.clock),
        max_requests=max_requests,
        clock=clock.clock,
        sleep=clock.sleep,
        now=lambda: datetime(2026, 12, 14, tzinfo=UTC),
        say=out.append,
    )
    return runner, clock, seen


def test_throttle_waits_until_the_token_window_clears(tmp_path: Path) -> None:
    runner, clock, _ = make_runner(tmp_path)
    assert runner.run(EVAL_CASES[:3]) == 0
    # 5000 + 5000 > 8000: each later case waits for the previous one to leave the 60 s window.
    assert sum(clock.slept) >= 2 * 60
    assert [r["tokens"] for r in groq_runner.read_records(runner.results)] == [5000] * 3


def test_429_waits_for_retry_after_and_retries_once(tmp_path: Path) -> None:
    clock, calls = FakeTime(), []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(clock.now)
        if len(calls) == 1:
            return httpx.Response(429, headers={"retry-after": "20"}, json={"error": {}})
        return reply()

    runner, _, _ = make_runner(tmp_path, httpx.MockTransport(handler), time=clock)
    assert runner.run(EVAL_CASES[:1]) == 0
    record = groq_runner.read_records(runner.results)[0]
    assert len(calls) == 2 and calls[1] - calls[0] >= 20
    assert record["error"] is None and record["requests"] == 2


def test_a_second_429_is_recorded_and_the_case_is_retried_next_run(tmp_path: Path) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, headers={"retry-after": "20"}, json={"error": {}})

    runner, _, _ = make_runner(tmp_path, httpx.MockTransport(handler))
    runner.run(EVAL_CASES[:1])
    records = groq_runner.read_records(runner.results)
    assert [r["error"] for r in records] == ["provider_429"]
    assert groq_runner.finished_ids(records) == set()


def test_a_non_429_failure_keeps_the_scrubbed_provider_message(tmp_path: Path) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            400, json={"error": {"type": "invalid_request_error", "message": "bad schema"}}
        )

    lines: list[str] = []
    runner, _, _ = make_runner(tmp_path, httpx.MockTransport(handler), lines=lines)
    runner.run(EVAL_CASES[:1])
    record = groq_runner.read_records(runner.results)[0]
    assert record["error"] == "provider_error"
    assert record["error_detail"].startswith("LLM_HTTP_400: invalid_request_error")
    assert any("LLM_HTTP_400" in line for line in lines)


def test_request_cap_stops_the_run_and_keeps_the_results(tmp_path: Path) -> None:
    lines: list[str] = []
    runner, _, seen = make_runner(tmp_path, max_requests=2, lines=lines)
    assert runner.run(EVAL_CASES[:5]) == groq_runner.EXIT_CAP
    assert len(seen) == 2
    assert len(groq_runner.read_records(runner.results)) == 2
    assert "cap of 2 requests" in lines[-1]


def test_the_cap_counts_the_requests_already_made_today(tmp_path: Path) -> None:
    runner, _, seen = make_runner(tmp_path, max_requests=3)
    groq_runner.append_record(
        runner.results, {"eval_id": "OLD", "date": "2026-12-14", "requests": 2, "error": None}
    )
    assert runner.run(EVAL_CASES[:5]) == groq_runner.EXIT_CAP
    assert len(seen) == 1


def test_resume_runs_only_the_cases_not_done(tmp_path: Path) -> None:
    runner, _, seen = make_runner(tmp_path)
    for case in EVAL_CASES[:2]:
        record = {"eval_id": case.eval_id, "date": "2026-12-13", "requests": 1, "error": None}
        groq_runner.append_record(runner.results, record)
    assert runner.run(EVAL_CASES) == 0
    assert len(seen) == len(EVAL_CASES) - 2


def test_no_key_or_authorization_header_reaches_the_outputs(tmp_path: Path) -> None:
    lines: list[str] = []
    runner, _, seen = make_runner(tmp_path, lines=lines)
    runner.run(EVAL_CASES[:2])
    assert seen[0].headers["authorization"] == f"Bearer {KEY}"  # sent to the provider only
    written = runner.results.read_text(encoding="utf-8") + "\n".join(lines)
    report = groq_runner.render_report(groq_runner.read_records(runner.results))
    for text in (written, report):
        assert KEY not in text and "authorization" not in text.lower()


def test_report_header_and_totals(tmp_path: Path) -> None:
    runner, _, _ = make_runner(tmp_path)
    runner.run(EVAL_CASES[:2])
    report = groq_runner.render_report(groq_runner.read_records(runner.results))
    assert "Provider: groq | Model: openai/gpt-oss-20b | Dates: 2026-12-14" in report
    assert "Guardrail pass: 2/2" in report and "Tokens: 10000" in report


def test_main_without_a_key_sends_nothing(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    assert groq_runner.main(["--provider", "groq"]) == groq_runner.EXIT_NO_KEY
    assert "nothing was sent" in capsys.readouterr().out


def test_report_of_a_results_file(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    path = tmp_path / "r.jsonl"
    path.write_text(json.dumps({"eval_id": "X"}) + "\n", encoding="utf-8")
    assert groq_runner.main(["--report", "--results", str(tmp_path / "missing.jsonl")]) == 0
    assert "No results yet." in capsys.readouterr().out
