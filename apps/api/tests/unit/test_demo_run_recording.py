"""The invented recordings of the demo runs agree with each run's own totals."""

from functools import cache
from statistics import fmean

import pytest

from app.domain.models import RunningEfficiencyInput
from app.domain.run_detail import MAX_SERIES_POINTS
from app.domain.running_efficiency import compute_running_efficiency, compute_speed_cv
from scripts.build_demo_seed import SCENARIOS, history_sessions, workout_row
from scripts.demo_run_recording import PARK_LAT, PARK_LON


@cache
def demo_runs() -> tuple[dict, ...]:
    rows = (workout_row(s, session) for s in SCENARIOS for session in history_sessions(s))
    return tuple(row for row in rows if row["discipline"] == "running")


def efficiency_of(row: dict):
    return compute_running_efficiency(
        RunningEfficiencyInput(
            duration_min=row["duration_min"],
            distance_m=row["distance_m"],
            hr_avg=row["hr_avg_bpm"],
            is_interval=row["is_interval"],
            primary_zone=row["primary_zone"],
            speed_cv=row["speed_cv"],
            **row["half_splits"],
        )
    )


@pytest.mark.parametrize("row", demo_runs(), ids=lambda row: row["external_activity_id"])
def test_recording_matches_the_run(row: dict) -> None:
    detail = row["run_detail"]
    series, splits = detail["series"], detail["splits"]
    heart_rates = [sample["hr_bpm"] for sample in series]
    speeds = [sample["speed_mps"] for sample in series[1:]]

    assert 2 < len(series) <= MAX_SERIES_POINTS
    assert series[-1]["distance_m"] == row["distance_m"]
    assert series[-1]["timer_s"] == row["duration_min"] * 60
    assert sum(split["distance_m"] for split in splits) == pytest.approx(row["distance_m"], abs=50)
    assert sum(split["duration_s"] for split in splits) == pytest.approx(
        row["duration_min"] * 60, abs=20
    )
    assert fmean(heart_rates) == pytest.approx(row["hr_avg_bpm"], abs=0.5)
    assert max(heart_rates) == row["hr_max_bpm"]
    assert compute_speed_cv(speeds) == pytest.approx(row["speed_cv"], abs=0.002)


def test_routes_stay_inside_the_synthetic_park_loop() -> None:
    for row in demo_runs():
        for sample in row["run_detail"]["series"]:
            assert abs(sample["lat"] - PARK_LAT) < 0.01
            assert abs(sample["lon"] - PARK_LON) < 0.01


def test_no_demo_run_shows_a_drift_warning() -> None:
    statuses = {efficiency_of(row).pa_hr_status for row in demo_runs()}

    assert statuses == {"optimal", "not_applicable"}
