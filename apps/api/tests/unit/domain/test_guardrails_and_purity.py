import ast
from dataclasses import replace
from pathlib import Path

import pytest
from builders import decide, hrv, load

import app.domain
from app.domain.models import RunningEfficiencyResult, SafetyFlag

ALLOWED_IMPORTS = {
    "bisect",
    "collections",
    "itertools",
    "app",
    "dataclasses",
    "datetime",
    "decimal",
    "enum",
    "math",
    "statistics",
    "typing",
}


@pytest.mark.parametrize(
    "overrides",
    [
        {"sleep_hours_today": 4.9},
        {"last_session_rpe": 9},
        {"post_session_rating": 1},
        {"hrv": hrv(rhr_delta_bpm=10.0)},
        {"hrv": hrv(hrv_status="parasympathetic_saturation_alert")},
    ],
)
def test_each_veto_trigger_alone_caps_at_z1(overrides: dict) -> None:
    decision = decide(**overrides)

    assert decision.flags == (SafetyFlag.VETO_Z4_Z5,)
    assert (decision.max_allowed_zone, decision.allow_z4_z5) == ("Z1", False)


@pytest.mark.parametrize(
    "overrides",
    [
        {"hrv": hrv(hrv_status="suppressed_critical", rhr_delta_bpm=12.0)},
        {
            "hrv": hrv(hrv_status="suppressed_critical"),
            "sleep_hours_today": 3.5,
            "post_session_rating": 1,
        },
    ],
)
def test_severe_anomaly_forces_rest(overrides: dict) -> None:
    decision = decide(**overrides)

    assert SafetyFlag.SEVERE_BIOMETRIC_ANOMALY in decision.flags
    assert (decision.max_allowed_zone, decision.max_allowed_rpe) == ("REST", 0)
    assert decision.medical_referral_advisory


def test_moderate_suppression_modulates() -> None:
    decision = decide(hrv=hrv(hrv_status="suppressed_moderate"))

    assert decision.flags == (SafetyFlag.MODULATE_TO_Z2,)
    assert decision.volume_reduction_pct == 20


def test_no_flags_means_no_restrictions() -> None:
    decision = decide()

    assert decision.flags == ()
    assert (decision.allow_z4_z5, decision.max_allowed_zone, decision.max_allowed_rpe) == (
        True,
        "Z5",
        10,
    )


def test_domain_imports_only_pure_modules() -> None:
    for source in Path(app.domain.__file__).parent.glob("*.py"):
        for node in ast.walk(ast.parse(source.read_text(encoding="utf-8"))):
            if isinstance(node, ast.Import):
                names = [alias.name for alias in node.names]
            elif isinstance(node, ast.ImportFrom):
                names = [node.module or ""]
            else:
                continue
            assert {name.split(".")[0] for name in names} <= ALLOWED_IMPORTS, source.name


DRIFT = RunningEfficiencyResult(200.0, 1.4, 1.45, 1.30, 10.69, "drift_alert")
HIGH_ACWR = replace(load(), acwr=1.40)


@pytest.mark.parametrize(
    ("overrides", "experienced"),
    [
        ({}, (SafetyFlag.MODULATE_TO_Z2,)),
        ({"hrv": hrv(hrv_status="suppressed_critical")}, (SafetyFlag.VETO_Z4_Z5,)),
        ({"load": HIGH_ACWR}, (SafetyFlag.VETO_Z4_Z5,)),
    ],
    ids=["drift_alone", "drift_with_critical_hrv", "drift_with_acwr_over_1_30"],
)
def test_drift_limits_an_experienced_runner_but_never_a_beginner(
    overrides: dict, experienced: tuple[SafetyFlag, ...]
) -> None:
    arguments = {"running_eff": DRIFT} | overrides

    assert decide(**arguments).flags == experienced
    assert decide(**arguments, runner_level="experienced").flags == experienced
    assert decide(**arguments, runner_level="beginner").flags == ()


@pytest.mark.parametrize(
    "overrides",
    [
        {},
        {"sleep_hours_today": 4.9},
        {"last_session_rpe": 9},
        {"post_session_rating": 1},
        {"hrv": hrv(hrv_status="suppressed_moderate")},
        {"hrv": hrv(hrv_status="suppressed_critical", rhr_delta_bpm=5.0)},
        {"hrv": hrv(hrv_status="suppressed_critical"), "load": HIGH_ACWR},
        {"hrv": hrv(hrv_status="suppressed_critical", rhr_delta_bpm=12.0)},
        {"load": replace(HIGH_ACWR, acwr=1.6), "last_session_rpe": 9},
        {"history_days": 3},
    ],
)
def test_a_beginner_keeps_every_other_guardrail(overrides: dict) -> None:
    """With drift ignored, a beginner gets exactly what the same day gives without a run."""
    beginner = decide(**overrides, running_eff=DRIFT, runner_level="beginner")

    assert beginner == decide(**overrides, running_eff=None)
    assert beginner == decide(**overrides, running_eff=None, runner_level="experienced")
