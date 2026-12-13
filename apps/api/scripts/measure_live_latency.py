"""Dev-only: measures Live coach latency with the local model (never CI, never production).

Runs the real graph (retrieval on Postgres, local LLM) 20 times over the 10 synthetic eval
profiles: 1 cold call, recorded apart, then 19 warm calls. Prints p50/p95/min/max in ms.
Config comes from the process environment only; ingest real vectors first.

Usage (PowerShell):
  $env:DATABASE_OWNER_URL = "<worker db owner url>"
  $env:LLM_LOCAL_BASE_URL = "http://127.0.0.1:11434/v1"; $env:LLM_LOCAL_MODEL = "qwen3.5-9b-coach"
  uv run python -m scripts.measure_live_latency
"""

import json
import math
import os
import sys
import time
from collections.abc import Sequence
from typing import Any

import psycopg

from app.agent.graph import prescribe
from app.agent.llm import build_llm_client
from app.agent.retriever import sql_retriever
from app.config import Settings
from tests.evals.profiles import EVAL_CASES

WARM_CALLS = 19
PROVIDER = "local_openai_compatible"


def percentile(sorted_values: Sequence[float], fraction: float) -> float:
    """Nearest-rank percentile of an ascending, non-empty sequence."""
    rank = max(1, math.ceil(fraction * len(sorted_values)))
    return sorted_values[rank - 1]


def summarize(samples_ms: Sequence[float]) -> dict[str, float]:
    ordered = sorted(samples_ms)
    return {
        "n": len(ordered),
        "p50_ms": round(percentile(ordered, 0.50)),
        "p95_ms": round(percentile(ordered, 0.95)),
        "min_ms": round(ordered[0]),
        "max_ms": round(ordered[-1]),
    }


def measure(conn: psycopg.Connection) -> dict[str, Any]:
    llm = build_llm_client(PROVIDER, "unused", Settings(app_env="local"))
    retrieve = sql_retriever(conn)
    samples: list[float] = []
    for index in range(1 + WARM_CALLS):
        case = EVAL_CASES[index % len(EVAL_CASES)]
        started = time.perf_counter()
        prescribe(case.context, retrieve=retrieve, llm=llm, source_mode="live_byok")
        samples.append((time.perf_counter() - started) * 1000)
        print(f"call {index + 1}/{1 + WARM_CALLS} {case.eval_id}: {samples[-1]:.0f} ms", flush=True)
    return {"model": llm.model, "cold_ms": round(samples[0]), "warm": summarize(samples[1:])}


def main() -> int:
    owner_url = os.environ.get("DATABASE_OWNER_URL")
    if not owner_url or not os.environ.get("LLM_LOCAL_BASE_URL"):
        print("DATABASE_OWNER_URL and LLM_LOCAL_BASE_URL are required", file=sys.stderr)
        return 1
    with psycopg.connect(owner_url) as conn:
        print(json.dumps(measure(conn), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
