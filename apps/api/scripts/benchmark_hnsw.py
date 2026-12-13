"""Dev-only: HNSW recall and latency at scale on synthetic vectors (never CI, never Neon).

Loads N random unit vectors (384-d, seeded) into a scratch table with the same HNSW parameters
as `idx_knowledge_chunks_embedding_hnsw` and compares the index against an exact scan:
recall@10, p50/p95 latency, the plan the planner picks by default, and the index build time.
Run it only on an isolated worker database (`scripts/dev/worker-db.ps1 create <name>`).

Usage (PowerShell):
  $env:DATABASE_OWNER_URL = "<worker db owner url>"
  uv run python -m scripts.benchmark_hnsw
"""

import json
import math
import os
import random
import sys
import time
from collections.abc import Sequence
from typing import Any

import psycopg

from scripts.measure_live_latency import percentile

DIMENSIONS = 384
SIZES = (47, 1_000, 10_000, 50_000)
EF_SEARCH_VALUES = (40, 100)
QUERIES = 100
TOP_K = 10
SEED = 20261213
TABLE = "hnsw_benchmark_vectors"
SEARCH_SQL = f"SELECT id FROM {TABLE} ORDER BY embedding <=> %s::vector LIMIT {TOP_K}"
# Same parameters as the real index (001_initial_schema.sql).
INDEX_SQL = (
    f"CREATE INDEX {TABLE}_hnsw ON {TABLE} "
    "USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 128)"
)


def recall_at_k(exact_ids: Sequence[int], approx_ids: Sequence[int]) -> float:
    """Share of the exact top-k ids that the approximate search also returned."""
    if not exact_ids:
        raise ValueError("exact_ids must not be empty")
    return len(set(exact_ids) & set(approx_ids)) / len(exact_ids)


def random_unit_vectors(rng: random.Random, count: int) -> list[list[float]]:
    vectors: list[list[float]] = []
    for _ in range(count):
        raw = [rng.gauss(0.0, 1.0) for _ in range(DIMENSIONS)]
        norm = math.sqrt(sum(value * value for value in raw))
        vectors.append([value / norm for value in raw])
    return vectors


def vector_literal(vector: Sequence[float]) -> str:
    return "[" + ",".join(f"{value:.6f}" for value in vector) + "]"


def load_table(conn: psycopg.Connection, vectors: Sequence[Sequence[float]]) -> None:
    conn.execute(f"DROP TABLE IF EXISTS {TABLE}")
    conn.execute(f"CREATE TABLE {TABLE} (id integer PRIMARY KEY, embedding vector({DIMENSIONS}))")
    with conn.cursor().copy(f"COPY {TABLE} (id, embedding) FROM STDIN") as copy:
        for row_id, vector in enumerate(vectors):
            copy.write_row((row_id, vector_literal(vector)))
    conn.execute(f"ANALYZE {TABLE}")


def run_queries(
    conn: psycopg.Connection, queries: Sequence[str]
) -> tuple[list[list[int]], list[float]]:
    results: list[list[int]] = []
    timings_ms: list[float] = []
    for literal in queries:
        started = time.perf_counter()
        rows = conn.execute(SEARCH_SQL, (literal,)).fetchall()
        timings_ms.append((time.perf_counter() - started) * 1000)
        results.append([row[0] for row in rows])
    return results, timings_ms


def plan_node(conn: psycopg.Connection, literal: str) -> str:
    rows = conn.execute(f"EXPLAIN (ANALYZE, BUFFERS) {SEARCH_SQL}", (literal,)).fetchall()
    text = "\n".join(row[0] for row in rows)
    if "Index Scan" in text:
        return "Index Scan"
    return "Seq Scan" if "Seq Scan" in text else "other"


def latency(timings_ms: Sequence[float]) -> dict[str, float]:
    ordered = sorted(timings_ms)
    return {
        "p50_ms": round(percentile(ordered, 0.50), 2),
        "p95_ms": round(percentile(ordered, 0.95), 2),
    }


def measure_size(conn: psycopg.Connection, size: int, queries: Sequence[str]) -> dict[str, Any]:
    rng = random.Random(SEED + size)
    load_table(conn, random_unit_vectors(rng, size))

    conn.execute("SET enable_indexscan = off")
    conn.execute("SET enable_bitmapscan = off")
    exact, exact_ms = run_queries(conn, queries)
    conn.execute("RESET enable_indexscan")
    conn.execute("RESET enable_bitmapscan")

    started = time.perf_counter()
    conn.execute(INDEX_SQL)
    build_s = round(time.perf_counter() - started, 2)
    conn.execute(f"ANALYZE {TABLE}")

    default_plan = plan_node(conn, queries[0])
    conn.execute("SET enable_seqscan = off")
    forced_plan = plan_node(conn, queries[0])
    runs: dict[str, Any] = {}
    for ef_search in EF_SEARCH_VALUES:
        conn.execute(f"SET hnsw.ef_search = {ef_search}")
        approx, approx_ms = run_queries(conn, queries)
        recalls = [recall_at_k(e, a) for e, a in zip(exact, approx, strict=True)]
        runs[str(ef_search)] = {
            "recall_at_10": round(sum(recalls) / len(recalls), 4),
            "min_recall": round(min(recalls), 2),
            **latency(approx_ms),
        }
    conn.execute("RESET enable_seqscan")
    conn.execute("RESET hnsw.ef_search")
    return {
        "n": size,
        "build_s": build_s,
        "default_plan": default_plan,
        "forced_index_plan": forced_plan,
        "exact": latency(exact_ms),
        "hnsw": runs,
    }


def environment(conn: psycopg.Connection) -> dict[str, str]:
    version = conn.execute("SHOW server_version").fetchone()
    extension = conn.execute("SELECT extversion FROM pg_extension WHERE extname = 'vector'")
    return {"postgres": version[0] if version else "?", "pgvector": extension.fetchone()[0]}


def main() -> int:
    owner_url = os.environ.get("DATABASE_OWNER_URL")
    if not owner_url:
        print("DATABASE_OWNER_URL is required (use an isolated worker database)", file=sys.stderr)
        return 1
    queries = [vector_literal(v) for v in random_unit_vectors(random.Random(SEED), QUERIES)]
    with psycopg.connect(owner_url, autocommit=True) as conn:
        report: dict[str, Any] = {"environment": environment(conn), "queries": QUERIES}
        report["sizes"] = [measure_size(conn, size, queries) for size in SIZES]
        conn.execute(f"DROP TABLE IF EXISTS {TABLE}")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
