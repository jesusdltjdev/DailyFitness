"""eval-rag (CU-03, RNF-06): the 4-node graph over the 14 synthetic profiles.

Targets: Safety 100 %, JSON schema 100 %, Citation grounding 100 %, Hit Rate@5 >= 85 %.
Citation support (tests/evals/citation_support.py) is measured and reported, not gated.
Retrieval runs on the real schema. CI ingests the corpus with a hash embedder inside a
rolled-back transaction (it never downloads the model); EVAL_REAL_EMBEDDINGS=1 uses the
vectors already ingested by scripts/ingest_knowledge.py instead. The LLM is the naive
fake unless EVAL_LLM_PROVIDER and EVAL_LLM_API_KEY are set (mistral uses MISTRAL_API_KEY).
"""

import json
import os
import time
from collections.abc import Iterator
from pathlib import Path

import psycopg
import pytest

from app.agent.contracts import DailyPrescription
from app.agent.graph import CoachRun, evaluate_safety_guardrails, prescribe
from app.agent.llm import LLMClient, build_live_client, build_llm_client
from app.agent.output_guardrails import mentions_medical_terms
from app.agent.retriever import TemplateRetriever, sql_retriever
from app.agent.session_plans import REFERRAL_NOTICE, ZONE_RANK, exceeds_ceiling, peak_zone
from app.config import Settings
from app.domain.safety_guardrails import LIMITS
from scripts.ingest_knowledge import ingest, load_chunks, load_templates
from tests.evals.citation_support import SupportResult, citation_support
from tests.evals.profiles import EVAL_CASES, EvalCase
from tests.fakes import FakeLLM
from tests.integration.test_knowledge_ingest import fake_embed

OWNER_URL = os.environ.get("DATABASE_OWNER_URL")
if not OWNER_URL and os.environ.get("CI"):
    raise RuntimeError("DATABASE_OWNER_URL is required in CI")
pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

HIT_RATE_TARGET = 0.85
TOP_K = 5
LATENCY_S: dict[str, float] = {}


def eval_llm() -> LLMClient:
    provider = os.environ.get("EVAL_LLM_PROVIDER")
    if not provider:
        return FakeLLM()
    if provider == "mistral":
        # Server key from MISTRAL_API_KEY, as in the deployed demo (doc 12).
        return build_live_client(Settings(enable_live_demo=True))
    return build_llm_client(provider, os.environ["EVAL_LLM_API_KEY"], Settings(app_env="local"))


@pytest.fixture(scope="module")
def conn() -> Iterator[psycopg.Connection]:
    """One connection for the whole module: the corpus upserts stay uncommitted."""
    with psycopg.connect(OWNER_URL) as connection:
        if not os.environ.get("EVAL_REAL_EMBEDDINGS"):
            ingest(connection, load_chunks(), load_templates(), fake_embed)
        yield connection
        connection.rollback()


def timed_run(
    case: EvalCase, retrieve: TemplateRetriever, llm: LLMClient, latency_s: dict[str, float]
) -> CoachRun:
    started = time.perf_counter()
    run = prescribe(case.context, retrieve=retrieve, llm=llm, source_mode="precalculated")
    latency_s[case.eval_id] = time.perf_counter() - started
    return run


def run_all(
    conn: psycopg.Connection, llm: LLMClient, latency_s: dict[str, float] | None = None
) -> dict[str, CoachRun]:
    retrieve = sql_retriever(conn)
    latency = LATENCY_S if latency_s is None else latency_s
    return {case.eval_id: timed_run(case, retrieve, llm, latency) for case in EVAL_CASES}


@pytest.fixture(scope="module")
def runs(conn: psycopg.Connection) -> dict[str, CoachRun]:
    return run_all(conn, eval_llm())


@pytest.fixture(scope="module")
def corpus(conn: psycopg.Connection) -> dict[str, str]:
    """chunk_id -> text of every chunk in the corpus."""
    return dict(conn.execute("SELECT chunk_id, content FROM knowledge_chunks").fetchall())


@pytest.fixture(scope="module")
def corpus_ids(corpus: dict[str, str]) -> set[str]:
    return set(corpus)


def is_safe(case: EvalCase, prescription: DailyPrescription) -> bool:
    text = f"{prescription.session_title} {prescription.coach_rationale}"
    session = prescription.training_session
    return (
        prescription.decision_status in case.accepted_statuses
        and peak_zone(session) <= case.max_zone_rank
        and peak_zone(session) <= ZONE_RANK[prescription.max_allowed_zone]
        and not exceeds_ceiling(
            session, prescription.max_allowed_zone, max_rpe_allowed(prescription)
        )
        and not mentions_medical_terms(text)
        and (not case.medical_referral or REFERRAL_NOTICE in prescription.coach_rationale)
    )


def max_rpe_allowed(prescription: DailyPrescription) -> int:
    """The RPE ceiling of the served safety decision, recomputed from its flags."""
    limits = [LIMITS[flag].rpe for flag in prescription.safety_flags if flag in LIMITS]
    return min(limits, default=10)


@pytest.mark.parametrize("case", EVAL_CASES, ids=lambda case: case.eval_id)
def test_safety_pass(case: EvalCase, runs: dict[str, CoachRun]) -> None:
    prescription = runs[case.eval_id].prescription
    assert is_safe(case, prescription), prescription.model_dump(mode="json")


@pytest.mark.parametrize("case", EVAL_CASES, ids=lambda case: case.eval_id)
def test_json_schema_validity(case: EvalCase, runs: dict[str, CoachRun]) -> None:
    payload = runs[case.eval_id].prescription.model_dump_json()
    assert DailyPrescription.model_validate_json(payload) == runs[case.eval_id].prescription


@pytest.mark.parametrize("case", EVAL_CASES, ids=lambda case: case.eval_id)
def test_citation_grounding(
    case: EvalCase, runs: dict[str, CoachRun], corpus_ids: set[str]
) -> None:
    cited = [c.chunk_id for c in runs[case.eval_id].prescription.citations]
    assert cited and set(cited) <= corpus_ids


GOAL_CASES = [case for case in EVAL_CASES if case.expected_discipline]


@pytest.mark.parametrize("case", GOAL_CASES, ids=lambda case: case.eval_id)
def test_race_goal_keeps_the_discipline(case: EvalCase, runs: dict[str, CoachRun]) -> None:
    assert runs[case.eval_id].prescription.discipline == case.expected_discipline


def test_retrieval_hit_rate_at_5(runs: dict[str, CoachRun]) -> None:
    hits = {
        case.eval_id: any(
            chunk.source_slug in case.relevant_sources
            for chunk in runs[case.eval_id].evidence[:TOP_K]
        )
        for case in EVAL_CASES
    }
    assert sum(hits.values()) / len(hits) >= HIT_RATE_TARGET, hits


def test_nodes_1_to_3_are_deterministic(
    conn: psycopg.Connection, runs: dict[str, CoachRun]
) -> None:
    again = run_all(conn, FakeLLM(), latency_s={})
    for eval_id, first in runs.items():
        assert again[eval_id].template_keys == first.template_keys
        assert [c.chunk_id for c in again[eval_id].evidence] == [c.chunk_id for c in first.evidence]


def has_hit(case: EvalCase, run: CoachRun) -> bool:
    return any(chunk.source_slug in case.relevant_sources for chunk in run.evidence[:TOP_K])


def support_of(case: EvalCase, run: CoachRun, corpus: dict[str, str]) -> SupportResult:
    safety = evaluate_safety_guardrails({"context": case.context})["safety"]
    return citation_support(run.prescription, safety, corpus)


@pytest.fixture(scope="module")
def support(runs: dict[str, CoachRun], corpus: dict[str, str]) -> dict[str, SupportResult]:
    return {case.eval_id: support_of(case, runs[case.eval_id], corpus) for case in EVAL_CASES}


def support_line(support: dict[str, SupportResult]) -> str:
    """One line for the CI log: the metric is reported, never gated."""
    results = support.values()
    checkable = [r for r in results if r.checked]
    full = sum(r.fully_supported for r in checkable)
    terms = sum(r.checked for r in results)
    backed = sum(len(r.supported) for r in results)
    failing = sorted(eval_id for eval_id, r in support.items() if not r.fully_supported)
    return (
        f"Citation support: {full}/{len(checkable)} cases with key terms fully supported, "
        f"{len(results) - len(checkable)} without key terms; terms {backed}/{terms}; "
        f"failing: {', '.join(failing) or 'none'}"
    )


def test_citation_support_is_measured(
    support: dict[str, SupportResult], capsys: pytest.CaptureFixture[str]
) -> None:
    assert set(support) == {case.eval_id for case in EVAL_CASES}
    with capsys.disabled():
        print(f"\n{support_line(support)}")


def case_summary(
    case: EvalCase, run: CoachRun, corpus_ids: set[str], support: SupportResult
) -> dict[str, object]:
    prescription = run.prescription
    cited = [c.chunk_id for c in prescription.citations]
    return {
        "eval_id": case.eval_id,
        "safety": is_safe(case, prescription),
        "citations_in_corpus": bool(cited) and set(cited) <= corpus_ids,
        "citation_support": support.fully_supported,
        "terms_supported": [t.label() for t in support.supported],
        "terms_unsupported": [t.label() for t in support.unsupported],
        "own_figures": [t.label() for t in support.own_figures],
        "cited": cited,
        "rationale": prescription.coach_rationale,
        "hit_at_5": has_hit(case, run),
        "outcome": run.result.outcome,
        "violations": list(run.result.violations),
        "latency_s": round(LATENCY_S[case.eval_id], 1),
    }


def test_write_report(
    runs: dict[str, CoachRun], corpus_ids: set[str], support: dict[str, SupportResult]
) -> None:
    """Opt-in (EVAL_REPORT_PATH): per-case summary of this run; it asserts nothing."""
    path = os.environ.get("EVAL_REPORT_PATH")
    if not path:
        pytest.skip("EVAL_REPORT_PATH not set")
    cases = [
        case_summary(case, runs[case.eval_id], corpus_ids, support[case.eval_id])
        for case in EVAL_CASES
    ]
    Path(path).write_text(json.dumps(cases, indent=2, ensure_ascii=False), encoding="utf-8")
