"""Mutation-testing additions for athlete_level: window edges, lock, return mode, defaults."""

from dataclasses import FrozenInstanceError
from datetime import date, timedelta

import pytest

from app.domain.athlete_level import (
    RETURN_VOLUME_FACTOR,
    AthleteProfile,
    LevelChange,
    LevelState,
    SessionProfile,
    TrainingRecord,
    active_weeks,
    athlete_profile,
    evaluate_level,
    max_run_minutes,
    return_until,
)

AS_OF = date(2026, 12, 7)
FULL_BIOMETRICS = 182


# Python 3.14.4 (CI) raises TypeError here, 3.14.6 FrozenInstanceError (slotted frozen dataclass).
FROZEN_ERRORS = (FrozenInstanceError, TypeError)


def ago(days: int) -> date:
    return AS_OF - timedelta(days=days)


def run(days: int, minutes: float = 25.0, discipline: str = "running") -> TrainingRecord:
    return TrainingRecord(ago(days), discipline, minutes)


def short_runs(weeks: int = 21) -> list[TrainingRecord]:
    """Two 25-minute runs in each of `weeks` weeks: consistent, but no long run."""
    return [run(7 * week + offset) for week in range(weeks) for offset in (1, 4)]


def promoted(long_run_days: tuple[int, ...], minutes: float = 30.0) -> bool:
    records = short_runs() + [run(day, minutes) for day in long_run_days]
    change = evaluate_level("running", LevelState("beginner"), records, FULL_BIOMETRICS, AS_OF)
    return change is not None


def test_long_run_window_is_exactly_the_last_28_days() -> None:
    """Kills athlete_level #8 #49 #50 #55 (edge day 27 in, day 28 out) and #57 (today counts)."""
    assert promoted((0, 1, 2, 27))
    assert not promoted((0, 1, 2, 28))


def test_a_long_run_is_30_minutes_or_more() -> None:
    """Kills #59 (>= -> >): 30.0 counts, 29.9 does not."""
    assert promoted((1, 2, 3, 4), minutes=30.0)
    assert not promoted((1, 2, 3, 4), minutes=29.9)


def test_lock_lasts_exactly_84_days() -> None:
    """Kills #12 (LOCK_DAYS 13 weeks): day 84 is free, day 83 is locked."""
    records = [
        run(7 * week + offset, discipline="strength") for week in range(21) for offset in (1, 4)
    ]
    free = LevelState("beginner", changed_on=ago(84))
    locked = LevelState("beginner", changed_on=ago(83))
    assert evaluate_level("strength", free, records, FULL_BIOMETRICS, AS_OF) is not None
    assert evaluate_level("strength", locked, records, FULL_BIOMETRICS, AS_OF) is None


def test_return_volume_factor_is_seventy_percent() -> None:
    """Kills #16."""
    assert RETURN_VOLUME_FACTOR == 0.7


def test_a_session_today_counts_as_training() -> None:
    """Kills #30 (day <= as_of): a lone session today keeps an intermediate from dropping."""
    state = LevelState("intermediate")
    assert evaluate_level("strength", state, [run(0, discipline="strength")], 182, AS_OF) is None
    assert evaluate_level("strength", state, [run(-1, discipline="strength")], 182, AS_OF) == (
        LevelChange("strength", "intermediate", "beginner", "inactivity")
    )


def test_inactivity_window_is_182_days() -> None:
    """Kills #82: a session 182 days back is outside the window, 181 inside."""
    state = LevelState("intermediate")
    old = evaluate_level("strength", state, [run(182, discipline="strength")], 182, AS_OF)
    recent = evaluate_level("strength", state, [run(181, discipline="strength")], 182, AS_OF)
    assert old is not None and old.reason == "inactivity"
    assert recent is None


def test_active_week_index_stops_at_the_window() -> None:
    """Kills #40: a day exactly `weeks` weeks back is not an extra week (no IndexError)."""
    assert active_weeks({ago(182), ago(183)}, AS_OF, 26) == [False] * 26


def test_sustained_blocks_start_on_the_reference_week() -> None:
    """Kills #76: six 26-week blocks, each with 20 active weeks at its newest end."""
    records = [
        run(7 * week + offset, discipline="strength")
        for block in range(6)
        for week in range(26 * block, 26 * block + 20)
        for offset in (1, 4)
    ]
    change = evaluate_level("strength", LevelState("intermediate"), records, 182, AS_OF)
    assert change == LevelChange("strength", "intermediate", "experienced", "sustained_consistency")


def test_return_mode_ends_when_the_first_session_back_is_two_weeks_old() -> None:
    """Kills #123 (>= -> >): the break before a session exactly 14 days ago is out of range."""
    records = [run(44), run(14)]
    assert return_until("running", records, AS_OF) is None
    assert return_until("running", [run(44), run(13)], AS_OF) == ago(13) + timedelta(days=13)


def test_run_cap_counts_planned_runs_only_inside_the_window() -> None:
    """Kills #140 (30 days back is inside) and #142 (the day itself is outside)."""
    day = ago(0)
    recorded = ((day - timedelta(days=5), 30.0),)
    assert max_run_minutes(recorded, ((day - timedelta(days=30), 60.0),), day) == 66.0
    assert max_run_minutes(recorded, ((day, 90.0),), day) == 33.0


def test_run_cap_tolerates_float_noise_up_to_a_millionth() -> None:
    """Kills #146 (round to 6 -> 7 digits): 10.9999996 minutes of cap still floors to 11."""
    longest = (11 - 4e-7) / 1.1
    assert max_run_minutes(((ago(3), longest),), (), ago(0)) == 11.0


def test_session_profile_defaults_are_the_experienced_athlete() -> None:
    """Kills #147-#153 and #158-#160 (default values)."""
    assert SessionProfile() == SessionProfile(
        running="experienced",
        strength="experienced",
        running_return=False,
        strength_return=False,
        quality_dose=0,
        walk_run=False,
        strength_starter=False,
        max_run_min=None,
    )
    profile = AthleteProfile()
    assert (profile.running, profile.strength) == ("experienced", "experienced")
    assert (profile.quality_dose, profile.walk_run, profile.strength_starter) == (0, False, False)
    assert profile.recent_runs == ()


def test_return_mode_includes_its_last_day() -> None:
    """Kills #162 and #166 (day <= return_until)."""
    profile = AthleteProfile(running_return_until=AS_OF, strength_return_until=AS_OF)
    assert profile.running_return_on(AS_OF) and profile.strength_return_on(AS_OF)
    assert not profile.running_return_on(AS_OF + timedelta(days=1))
    assert not profile.strength_return_on(AS_OF + timedelta(days=1))


def test_a_long_run_today_ends_the_walk_run_phase() -> None:
    """Kills #185 (day <= as_of)."""
    assert athlete_profile("beginner", "beginner", [run(0, 30.0)], AS_OF).walk_run is False
    assert athlete_profile("beginner", "beginner", [run(0, 29.0)], AS_OF).walk_run is True


def test_recent_runs_are_running_sessions_of_the_last_30_days() -> None:
    """Kills #201 (30 days back included) and #203 (and -> or: other disciplines, older runs)."""
    records = [
        run(30, 40.0),
        run(31, 50.0),
        run(5, 20.0, discipline="strength"),
        run(0, 25.0),
    ]
    profile = athlete_profile("beginner", "beginner", records, AS_OF)
    assert profile.recent_runs == ((ago(30), 40.0), (ago(0), 25.0))


@pytest.mark.parametrize(
    "record",
    [
        TrainingRecord(AS_OF, "running", 30.0),
        LevelState("beginner"),
        LevelChange("running", "beginner", "intermediate", "consistency"),
        SessionProfile(),
        AthleteProfile(),
    ],
)
def test_records_are_frozen_and_slotted(record: object) -> None:
    """Kills #23-#28 #154 #155 #170 #171 (frozen / slots flags)."""
    with pytest.raises(FROZEN_ERRORS):
        record.__setattr__("extra", 1)
    assert not hasattr(record, "__dict__")
