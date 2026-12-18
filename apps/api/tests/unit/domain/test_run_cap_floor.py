"""The 110 % run cap ignores recorded runs under 10 min and never drops below 10 min (O-4).

Case | Input | Expected
only a 1-min accidental run in 30 days | max_run_minutes | None (no evidence)
1-min run + 20-min run | max_run_minutes | 22 (the short one is ignored)
a 10-min run | max_run_minutes | 11
a 9.9-min run with a 30-min planned run | max_run_minutes | None
a 10-min run, planned 5-min runs | max_run_minutes | 11, never below 10
any recorded run >= 10 min | max_run_minutes | >= 10
"""

from datetime import date, timedelta

import pytest

from app.domain.athlete_level import MIN_CAP_RUN_MIN, max_run_minutes

AS_OF = date(2026, 12, 18)


def ago(days: int) -> date:
    return AS_OF - timedelta(days=days)


def test_an_accidental_short_run_alone_gives_no_cap() -> None:
    assert max_run_minutes(((ago(2), 1.0),), (), AS_OF) is None


def test_short_runs_are_ignored_next_to_real_ones() -> None:
    assert max_run_minutes(((ago(2), 1.0), (ago(5), 20.0)), (), AS_OF) == 22.0


def test_a_ten_minute_run_counts() -> None:
    assert max_run_minutes(((ago(2), 10.0),), (), AS_OF) == 11.0


def test_planned_runs_alone_never_start_a_cap() -> None:
    assert max_run_minutes(((ago(2), 9.9),), ((ago(1), 30.0),), AS_OF) is None


@pytest.mark.parametrize("minutes", [10.0, 10.5, 12.0, 30.0, 95.0])
def test_the_cap_is_never_below_the_floor(minutes: float) -> None:
    cap = max_run_minutes(((ago(3), minutes),), ((ago(1), 5.0),), AS_OF)
    assert cap is not None
    assert cap >= MIN_CAP_RUN_MIN
