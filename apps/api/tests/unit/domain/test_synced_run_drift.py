"""Half splits of a recorded run and what they change in the safety guardrails."""

import pytest
from builders import decide, hrv

from app.domain.models import RunningEfficiencyInput, SafetyFlag
from app.domain.run_detail import HalfSplits, RunSample, compute_half_splits
from app.domain.running_efficiency import compute_running_efficiency


def recording(minutes: int, *, late_hr: float = 140.0) -> list[RunSample]:
    """Invented: constant 3 m/s, heart rate changes halfway through the part after warm-up."""
    middle_s = (600 + minutes * 60) / 2
    return [
        RunSample(t, 3.0 * t, hr_bpm=110.0 if t <= 600 else 140.0 if t <= middle_s else late_hr)
        for t in range(0, minutes * 60 + 1, 10)
    ]


def efficiency(halves: HalfSplits | None, **changes: object):
    values = {
        "duration_min": 60.0,
        "distance_m": 10800.0,
        "hr_avg": 140.0,
        "is_interval": False,
        "primary_zone": "Z2",
        "speed_cv": 0.03,
    }
    if halves:
        values |= {name: getattr(halves, name) for name in HalfSplits.__slots__}
    return compute_running_efficiency(RunningEfficiencyInput(**values | changes))


def test_halves_exclude_the_warmup_and_split_the_rest_equally() -> None:
    assert compute_half_splits(recording(60)) == HalfSplits(4500, 25, 140, 4500, 25, 140)


@pytest.mark.parametrize(
    "samples",
    [
        [],
        recording(10),
        [RunSample(s.timer_s, s.distance_m) for s in recording(60)],
        [RunSample(s.timer_s, min(s.distance_m, 1000), hr_bpm=140) for s in recording(60)],
    ],
    ids=["empty", "only warm-up", "no heart rate", "no distance after warm-up"],
)
def test_no_halves_without_usable_data(samples: list[RunSample]) -> None:
    assert compute_half_splits(samples) is None


def test_synced_drift_over_8_pct_now_caps_the_day_at_z2() -> None:
    drifted = efficiency(compute_half_splits(recording(60, late_hr=155.0)))

    assert drifted.pa_hr_status == "drift_alert"
    assert decide(running_eff=None).flags == ()
    decision = decide(running_eff=drifted)
    assert decision.flags == (SafetyFlag.MODULATE_TO_Z2,)
    assert (decision.max_allowed_zone, decision.volume_reduction_pct) == ("Z2", 20)


def test_synced_drift_with_critical_hrv_escalates_to_veto() -> None:
    drifted = efficiency(compute_half_splits(recording(60, late_hr=155.0)))

    decision = decide(running_eff=drifted, hrv=hrv(hrv_status="suppressed_critical"))

    assert SafetyFlag.VETO_Z4_Z5 in decision.flags


@pytest.mark.parametrize(
    "changes", [{"duration_min": 44.0}, {"speed_cv": 0.10}, {"primary_zone": "Z3"}]
)
def test_drift_is_ignored_outside_steady_z2_runs(changes: dict[str, object]) -> None:
    result = efficiency(compute_half_splits(recording(60, late_hr=155.0)), **changes)

    assert decide(running_eff=result).flags == ()
