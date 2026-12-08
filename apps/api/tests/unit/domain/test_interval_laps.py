"""Doc 13 §3.2 level 1: intervals from the intensity of the recorded laps."""

import pytest

from app.domain.run_detail import RunLap, is_interval_run


@pytest.mark.parametrize(
    ("laps", "expected"),
    [
        (["warmup", *["interval", "recovery"] * 4, "cooldown"], True),
        (["active", "rest"] * 3, True),
        (["active", "recovery"] * 2 + ["active"], True),
        (["warmup", *["interval", "recovery"] * 2, "cooldown"], False),
        (["warmup", "active", "cooldown"], False),
        (["active"] * 10, False),
        (["active", "active", "rest", "active", "active"], False),
        (["interval", "warmup", "interval", "other", "interval"], False),
        (["", "", ""], False),
        ([], False),
    ],
    ids=[
        "structured series",
        "work and rest",
        "ends on a repetition",
        "only two repetitions",
        "tempo",
        "auto or manual laps",
        "laps split inside a repetition",
        "no recovery between",
        "laps without intensity",
        "no laps",
    ],
)
def test_interval_laps(laps: list[str], expected: bool) -> None:
    assert is_interval_run([RunLap(intensity) for intensity in laps]) is expected
