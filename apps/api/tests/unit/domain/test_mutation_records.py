"""Mutation-testing additions for records: thresholds, pace score, rounding, dataclasses."""

from dataclasses import FrozenInstanceError
from datetime import date

import pytest

from app.domain.records import (
    RecordedRun,
    RunningWeek,
    RunRecord,
    compute_longest_week,
    compute_run_records,
)

# Python 3.14.4 (CI) raises TypeError here, 3.14.6 FrozenInstanceError (slotted frozen dataclass).
FROZEN_ERRORS = (FrozenInstanceError, TypeError)


def run(day: int, distance_m: float, duration_min: float) -> RecordedRun:
    return RecordedRun(f"run-{day}", date(2026, 3, day), duration_min, distance_m)


def test_dataclasses_are_frozen() -> None:
    recorded = run(2, 5_000, 25)
    objects = (
        recorded,
        RunRecord("longest_distance", recorded, 300.0),
        RunningWeek(date(2026, 3, 2), date(2026, 3, 8), 1.0, 1),
    )
    for obj in objects:
        with pytest.raises(FROZEN_ERRORS):
            obj.distance_m = 1.0  # type: ignore[attr-defined]
        assert not hasattr(obj, "__dict__")


def test_a_very_short_run_still_holds_the_longest_records() -> None:
    records = {r.kind: r for r in compute_run_records([run(2, 0.5, 0.01)])}

    assert set(records) == {"longest_distance", "longest_duration"}


def test_a_run_of_exactly_5k_and_10k_qualifies_for_each_pace_record() -> None:
    records = {r.kind: r for r in compute_run_records([run(2, 10_000, 50)])}

    assert set(records) == {
        "longest_distance",
        "longest_duration",
        "best_pace_5k",
        "best_pace_10k",
    }
    assert records["best_pace_10k"].pace_s_per_km == 300


def test_a_run_just_below_5k_does_not_qualify_for_the_pace_records() -> None:
    records = {r.kind for r in compute_run_records([run(2, 4_999.9, 20)])}

    assert records == {"longest_distance", "longest_duration"}


def test_best_pace_is_the_fastest_average_not_the_longest_or_slowest_product() -> None:
    records = {
        r.kind: r
        for r in compute_run_records([run(2, 6_000, 33), run(4, 5_000, 20), run(6, 5_500, 40)])
    }

    assert records["best_pace_5k"].run.key == "run-4"
    assert records["best_pace_5k"].pace_s_per_km == 240


def test_longest_week_distance_keeps_two_decimals_of_precision_out_of_the_rounding() -> None:
    week = compute_longest_week([run(2, 1_000.04, 5), run(3, 1_000.04, 5)])

    assert week is not None
    assert week.distance_m == 2_000.1
    assert week.runs == 2
