import pytest

from scripts.measure_live_latency import percentile, summarize


@pytest.mark.parametrize(
    ("fraction", "expected"),
    [(0.50, 10.0), (0.95, 19.0), (1.0, 19.0), (0.01, 1.0)],
)
def test_nearest_rank_percentile(fraction: float, expected: float) -> None:
    assert percentile([float(n) for n in range(1, 20)], fraction) == expected


def test_summarize_sorts_and_rounds() -> None:
    summary = summarize([3000.4, 1000.2, 2000.0])
    assert summary == {"n": 3, "p50_ms": 2000, "p95_ms": 3000, "min_ms": 1000, "max_ms": 3000}
