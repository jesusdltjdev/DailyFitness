"""Doc 13 §3.1: GAP-01 to GAP-06. Invented profiles only."""

import pytest

from app.domain.grade_adjusted_pace import grade_adjusted_pace
from app.domain.run_detail import RunSample


def run(duration_s: float, grades: list[float], step_m: float = 500.0) -> list[RunSample]:
    """One record at every end of a stretch of constant grade, run at one pace."""
    records, altitude = [RunSample(0, 0, altitude_m=100.0)], 100.0
    for i, grade in enumerate(grades, start=1):
        altitude += grade * step_m
        timer_s = duration_s * i / len(grades)
        records.append(RunSample(timer_s, step_m * i, altitude_m=altitude))
    return records


@pytest.mark.parametrize(
    ("duration_s", "grades", "gap"),
    [
        pytest.param(300, [0, 0], 300.0, id="GAP-01 flat is the pace"),
        pytest.param(360, [0.05, 0.05], 276.6, id="GAP-02 uphill"),
        pytest.param(270, [-0.10, -0.10], 451.7, id="GAP-03 downhill"),
        pytest.param(270, [-0.20, -0.20], 451.7, id="GAP-04 downhill floor"),
        pytest.param(300, [0.05, -0.05], 290.7, id="GAP-05 up and down"),
    ],
)
def test_grade_adjusted_pace(duration_s: float, grades: list[float], gap: float) -> None:
    assert grade_adjusted_pace(run(duration_s, grades)) == gap


def test_no_result_without_elevation_or_distance() -> None:
    flat = [RunSample(0, 0), RunSample(300, 1000)]
    gap_in_the_middle = [
        RunSample(0, 0, altitude_m=10),
        RunSample(100, 350),
        RunSample(300, 1000, altitude_m=10),
    ]

    assert grade_adjusted_pace([]) is None
    assert grade_adjusted_pace(flat) is None
    assert grade_adjusted_pace(gap_in_the_middle) is None
    assert grade_adjusted_pace(run(60, [0], step_m=150)) is None


def test_a_short_tail_joins_the_segment_before_it() -> None:
    assert grade_adjusted_pace(run(309, [0], step_m=1030)) == 300.0
    assert grade_adjusted_pace(run(321, [0], step_m=1070)) == 300.0
