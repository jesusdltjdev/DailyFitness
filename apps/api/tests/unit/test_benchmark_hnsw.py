import math
import os
import random

import psycopg
import pytest

from scripts.benchmark_hnsw import DIMENSIONS, measure_size, random_unit_vectors, recall_at_k


@pytest.mark.parametrize(
    ("exact", "approx", "expected"),
    [
        ([1, 2, 3, 4], [1, 2, 3, 4], 1.0),
        ([1, 2, 3, 4], [4, 3, 2, 1], 1.0),
        ([1, 2, 3, 4], [1, 2, 9, 8], 0.5),
        ([1, 2, 3, 4], [], 0.0),
    ],
)
def test_recall_at_k(exact: list[int], approx: list[int], expected: float) -> None:
    assert recall_at_k(exact, approx) == expected


def test_recall_rejects_empty_exact_set() -> None:
    with pytest.raises(ValueError, match="exact_ids"):
        recall_at_k([], [1])


def test_random_vectors_are_seeded_unit_length() -> None:
    first = random_unit_vectors(random.Random(1), 5)
    second = random_unit_vectors(random.Random(1), 5)
    assert len(first) == 5
    assert all(len(vector) == DIMENSIONS for vector in first)
    assert first == second
    assert all(math.isclose(math.hypot(*vector), 1.0, abs_tol=1e-9) for vector in first)


@pytest.mark.benchmark
@pytest.mark.skipif(
    not os.environ.get("HNSW_BENCHMARK_DATABASE_URL"),
    reason="needs HNSW_BENCHMARK_DATABASE_URL (isolated worker database owner URL)",
)
def test_benchmark_smoke_on_worker_database() -> None:
    from scripts.benchmark_hnsw import QUERIES, SEED, TABLE, vector_literal

    queries = [vector_literal(v) for v in random_unit_vectors(random.Random(SEED), QUERIES)]
    with psycopg.connect(os.environ["HNSW_BENCHMARK_DATABASE_URL"], autocommit=True) as conn:
        result = measure_size(conn, 1_000, queries)
        conn.execute(f"DROP TABLE IF EXISTS {TABLE}")
    assert result["forced_index_plan"] == "Index Scan"
    assert result["hnsw"]["100"]["recall_at_10"] >= 0.9
