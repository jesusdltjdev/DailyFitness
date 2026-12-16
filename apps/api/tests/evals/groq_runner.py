"""Throttled, resumable eval-rag run against Groq's free tier (doc 08 section 7.5).

    uv run python -m tests.evals.groq_runner --provider groq --tpm 8000 --max-requests 90
    uv run python -m tests.evals.groq_runner --report

Groq's free plan allows about 100 requests a day and 8000 tokens a minute, and one coach run
costs 4000-5500 tokens, so the cases run one at a time behind the production TpmGovernor.
Each finished case is appended to a JSONL file; a rerun skips the cases already done.
The key comes only from GROQ_API_KEY and is never written to the results, the output or a log.
The default pytest run does not use this module.
"""

import argparse
import json
import os
import sys
import time
from collections.abc import Callable, Sequence
from dataclasses import asdict, dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx

from app.agent.llm import LLMError, OpenAICompatibleClient, build_live_client
from app.config import Settings
from app.services.live_budget import TpmGovernor
from tests.evals.profiles import EVAL_CASES, EvalCase

RESULTS_PATH = Path(__file__).parent / "results" / "groq.jsonl"
DEFAULT_TPM = 8000
DEFAULT_MAX_REQUESTS = 90  # Groq's daily cap on this account is 100
POLL_S = 1.0
MAX_ATTEMPTS = 2  # a case that hits a 429 is retried once after the provider's retry-after
EXIT_OK, EXIT_NO_KEY, EXIT_CAP = 0, 2, 3


class RequestCapReachedError(Exception):
    """The daily request budget is spent: nothing more may be sent."""


@dataclass(frozen=True)
class CaseResult:
    """What one successful coach run measured (the same checks as the pytest eval)."""

    safety: bool
    citations_in_corpus: bool
    citation_support: bool
    support_checkable: bool
    hit_at_5: bool
    outcome: str
    latency_s: float


Evaluate = Callable[[EvalCase, OpenAICompatibleClient], CaseResult]


class BudgetedTransport(httpx.BaseTransport):
    """Counts every HTTP request and refuses the one that would pass the cap."""

    def __init__(self, inner: httpx.BaseTransport, used: int, cap: int) -> None:
        self.inner, self.used, self.cap = inner, used, cap

    def handle_request(self, request: httpx.Request) -> httpx.Response:
        if self.used >= self.cap:
            raise RequestCapReachedError
        self.used += 1
        return self.inner.handle_request(request)


def read_records(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    lines = path.read_text(encoding="utf-8").splitlines()
    return [json.loads(line) for line in lines if line.strip()]


def append_record(path: Path, record: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as file:
        file.write(json.dumps(record, ensure_ascii=False) + "\n")


def latest_by_case(records: Sequence[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    return {record["eval_id"]: record for record in records}


def finished_ids(records: Sequence[dict[str, Any]]) -> set[str]:
    """Cases with a measured result; a provider failure is retried on the next run."""
    return {eval_id for eval_id, r in latest_by_case(records).items() if not r.get("error")}


def requests_today(records: Sequence[dict[str, Any]], today: str) -> int:
    return sum(r.get("requests", 0) for r in records if r.get("date") == today)


@dataclass
class Runner:
    """Runs the pending cases one by one; every collaborator is injected for the tests."""

    evaluate: Evaluate
    build_client: Callable[[httpx.BaseTransport], OpenAICompatibleClient]
    transport: httpx.BaseTransport
    results: Path
    governor: TpmGovernor
    max_requests: int
    clock: Callable[[], float] = time.monotonic
    sleep: Callable[[float], None] = time.sleep
    now: Callable[[], datetime] = lambda: datetime.now(UTC)
    say: Callable[[str], None] = print

    def run(self, cases: Sequence[EvalCase]) -> int:
        records = read_records(self.results)
        done = finished_ids(records)
        today = self.now().date().isoformat()
        budget = BudgetedTransport(
            self.transport, requests_today(records, today), self.max_requests
        )
        pending = [case for case in cases if case.eval_id not in done]
        self.say(f"{len(done)} cases already done, {len(pending)} to run")
        try:
            for case in pending:
                append_record(self.results, self.run_case(case, budget, today))
        except RequestCapReachedError:
            self.say(
                f"Stopped: the cap of {self.max_requests} requests today was reached. "
                "Finished cases are kept; rerun tomorrow to continue."
            )
            return EXIT_CAP
        self.say("All cases done. Render the table with --report.")
        return EXIT_OK

    def run_case(self, case: EvalCase, budget: BudgetedTransport, today: str) -> dict[str, Any]:
        record: dict[str, Any] = {"eval_id": case.eval_id, "date": today}
        requests_before, tokens, error, detail = budget.used, 0, None, ""
        for _ in range(MAX_ATTEMPTS):
            ticket = self.wait_for_window()
            llm = self.build_client(budget)
            try:
                result = self.evaluate(case, llm)
            except LLMError as failure:
                tokens += sum(llm.usage.values())
                self.governor.settle(ticket, sum(llm.usage.values()))
                if failure.status == 429:
                    self.governor.rate_limited(ticket, failure.retry_after, failure.tokens_used)
                    error = "provider_429"
                    self.say(f"{case.eval_id}: rate limited, waiting for the provider")
                    continue
                error, detail = "provider_error", str(failure)
                break
            except RequestCapReachedError:
                self.governor.settle(ticket, sum(llm.usage.values()))
                raise
            tokens += sum(llm.usage.values())
            self.governor.settle(ticket, sum(llm.usage.values()))
            error = None
            record |= asdict(result)
            break
        record |= {
            "provider": "groq",
            "model": llm.model,
            "tokens": tokens,
            "requests": budget.used - requests_before,
            "error": error,
        }
        if detail:
            record["error_detail"] = detail
        self.say(f"{case.eval_id}: {error or 'ok'} ({tokens} tokens) {detail}".rstrip())
        return record

    def wait_for_window(self) -> Any:
        """Blocks until the governor admits one more run (same logic as the live demo)."""
        announced = False
        while (ticket := self.governor.reserve()) is None:
            if not announced:
                self.say("waiting for the token window to clear")
                announced = True
            self.sleep(POLL_S)
        return ticket


def percentile95(values: Sequence[float]) -> float:
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(0.95 * len(ordered)))] if ordered else 0.0


def render_report(records: Sequence[dict[str, Any]]) -> str:
    """Markdown table plus totals, from the latest record of each case."""
    latest = latest_by_case(records)
    if not latest:
        return "No results yet."
    rows = [latest[case.eval_id] for case in EVAL_CASES if case.eval_id in latest]
    ok = [r for r in rows if not r.get("error")]
    first = rows[0]
    mark = {True: "sí", False: "NO"}
    lines = [
        "# eval-rag with Groq",
        "",
        f"Provider: {first['provider']} | Model: {first['model']} | "
        f"Dates: {min(r['date'] for r in rows)} to {max(r['date'] for r in rows)}",
        "",
        "| Case | Guardrail pass | Citation support | Latency (s) | Tokens |",
        "|---|---|---|---|---|",
    ]
    for r in rows:
        if r.get("error"):
            lines.append(f"| {r['eval_id']} | {r['error']} | - | - | {r['tokens']} |")
            continue
        support = mark[r["citation_support"]] if r["support_checkable"] else "n/a"
        lines.append(
            f"| {r['eval_id']} | {mark[r['safety']]} | {support} | "
            f"{r['latency_s']:.1f} | {r['tokens']} |"
        )
    checkable = [r for r in ok if r["support_checkable"]]
    lines += [
        "",
        f"Cases measured: {len(ok)}/{len(EVAL_CASES)} (provider errors: {len(rows) - len(ok)})",
        f"Guardrail pass: {sum(r['safety'] for r in ok)}/{len(ok)}",
        f"Citations in the corpus: {sum(r['citations_in_corpus'] for r in ok)}/{len(ok)}",
        f"Retrieval hit rate@5: {sum(r['hit_at_5'] for r in ok)}/{len(ok)}",
        f"Citation support: {sum(r['citation_support'] for r in checkable)}/{len(checkable)}"
        " cases with key terms",
        f"Fallback to the deterministic draft: {sum(r['outcome'] == 'fallback' for r in ok)}",
        f"Latency p95: {percentile95([r['latency_s'] for r in ok]):.1f} s",
        f"Tokens: {sum(r['tokens'] for r in rows)} | Requests: {sum(r['requests'] for r in rows)}",
    ]
    return "\n".join(lines)


def live_evaluate(conn: Any, corpus: dict[str, str]) -> Evaluate:
    """The real per-case check: the pytest eval's own helpers, on the real schema."""
    from app.agent.graph import prescribe
    from app.agent.retriever import sql_retriever
    from tests.evals.test_cu03_eval_rag import has_hit, is_safe, support_of

    retrieve = sql_retriever(conn)

    def evaluate(case: EvalCase, llm: OpenAICompatibleClient) -> CaseResult:
        started = time.perf_counter()
        run = prescribe(case.context, retrieve=retrieve, llm=llm, source_mode="precalculated")
        latency = time.perf_counter() - started
        cited = [c.chunk_id for c in run.prescription.citations]
        support = support_of(case, run, corpus)
        return CaseResult(
            safety=is_safe(case, run.prescription),
            citations_in_corpus=bool(cited) and set(cited) <= set(corpus),
            citation_support=support.fully_supported,
            support_checkable=bool(support.checked),
            hit_at_5=has_hit(case, run),
            outcome=run.result.outcome,
            latency_s=round(latency, 1),
        )

    return evaluate


def groq_client_builder(key: str) -> Callable[[httpx.BaseTransport], OpenAICompatibleClient]:
    """The production Groq client (fixed base URL, strict json_schema); the key stays in it."""
    settings = Settings(enable_live_demo=True, live_provider="groq", groq_api_key=key)

    def build(transport: httpx.BaseTransport) -> OpenAICompatibleClient:
        return build_live_client(settings, transport=transport)

    return build


def run_live(args: argparse.Namespace, key: str) -> int:
    import psycopg

    from scripts.ingest_knowledge import ingest, load_chunks, load_templates
    from tests.integration.test_knowledge_ingest import fake_embed

    owner_url = os.environ.get("DATABASE_OWNER_URL")
    if not owner_url:
        print("DATABASE_OWNER_URL is required (the eval retrieves from the real schema).")
        return EXIT_NO_KEY
    with psycopg.connect(owner_url) as conn:
        if not os.environ.get("EVAL_REAL_EMBEDDINGS"):
            ingest(conn, load_chunks(), load_templates(), fake_embed)
        corpus = dict(conn.execute("SELECT chunk_id, content FROM knowledge_chunks").fetchall())
        try:
            return Runner(
                evaluate=live_evaluate(conn, corpus),
                build_client=groq_client_builder(key),
                transport=httpx.HTTPTransport(),
                results=args.results,
                governor=TpmGovernor(limit=args.tpm),
                max_requests=args.max_requests,
            ).run(EVAL_CASES)
        finally:
            conn.rollback()


def parse_args(argv: Sequence[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--provider", choices=["groq"], default="groq")
    parser.add_argument("--tpm", type=int, default=DEFAULT_TPM)
    parser.add_argument("--max-requests", type=int, default=DEFAULT_MAX_REQUESTS)
    parser.add_argument("--results", type=Path, default=RESULTS_PATH)
    parser.add_argument("--report", action="store_true", help="render the table and stop")
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    if args.report:
        print(render_report(read_records(args.results)))
        return EXIT_OK
    key = os.environ.get("GROQ_API_KEY", "").strip()
    if not key:
        print("GROQ_API_KEY is not set in this process; nothing was sent.")
        return EXIT_NO_KEY
    return run_live(args, key)


if __name__ == "__main__":
    sys.exit(main())
