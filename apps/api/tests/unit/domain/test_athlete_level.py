"""Athlete level rules (owner decisions of 2026-12-08, docs/core/11-ATHLETE_LEVELS_RESEARCH.md)."""

from datetime import date, timedelta

import pytest

from app.domain.athlete_level import (
    LOCK_DAYS,
    AthleteProfile,
    LevelChange,
    LevelState,
    TrainingRecord,
    active_weeks,
    athlete_profile,
    evaluate_level,
    max_run_minutes,
    return_until,
)

AS_OF = date(2026, 12, 7)
FULL_BIOMETRICS = 182
NINETY_PCT = 164


def ago(days: int) -> date:
    return AS_OF - timedelta(days=days)


def weekly(
    weeks: int, discipline: str = "running", *, long_runs: int = 5, skip_from: int = 0
) -> list[TrainingRecord]:
    """Two sessions in each of `weeks` weeks (newest first, after `skip_from` empty weeks);
    the first `long_runs` sessions last 35 min, the rest 25."""
    records = []
    for week in range(skip_from, skip_from + weeks):
        for offset in (1, 4):
            minutes = 35.0 if len(records) < long_runs else 25.0
            records.append(TrainingRecord(ago(7 * week + offset), discipline, minutes))
    return records


def evaluate(
    state: LevelState,
    records: list[TrainingRecord],
    biometric_days: int = FULL_BIOMETRICS,
    discipline: str = "running",
) -> LevelChange | None:
    return evaluate_level(discipline, state, records, biometric_days, AS_OF)  # type: ignore[arg-type]


BEGINNER = LevelState("beginner")
INTERMEDIATE = LevelState("intermediate")
EXPERIENCED = LevelState("experienced")


# --- Case table of the task ---------------------------------------------------------------


def test_up_to_intermediate_for_running_only() -> None:
    records = weekly(21)

    running = evaluate(BEGINNER, records)
    strength = evaluate(BEGINNER, records, discipline="strength")

    assert running == LevelChange("running", "beginner", "intermediate", "consistency")
    assert strength is None


def test_not_enough_weeks_stays_beginner() -> None:
    assert evaluate(BEGINNER, weekly(19)) is None


def test_a_change_three_weeks_ago_locks_the_level() -> None:
    manual = LevelState("beginner", "manual", ago(21))

    assert evaluate(manual, weekly(21)) is None


def test_a_long_break_with_data_lowers_one_level() -> None:
    old_runs = weekly(10, skip_from=27)

    change = evaluate(EXPERIENCED, old_runs, NINETY_PCT)

    assert change == LevelChange("running", "experienced", "intermediate", "inactivity")


def test_no_data_never_lowers_the_level() -> None:
    assert evaluate(EXPERIENCED, [], 0) is None


# --- Boundaries -----------------------------------------------------------------------------


def test_twenty_weeks_is_enough() -> None:
    assert evaluate(BEGINNER, weekly(20)) is not None


def test_running_also_needs_four_runs_of_thirty_minutes() -> None:
    assert evaluate(BEGINNER, weekly(21, long_runs=3)) is None
    assert evaluate(BEGINNER, weekly(21, long_runs=4)) is not None


def test_strength_needs_no_long_runs() -> None:
    records = weekly(21, "strength", long_runs=0)

    change = evaluate(BEGINNER, records, discipline="strength")

    assert change == LevelChange("strength", "beginner", "intermediate", "consistency")


def test_one_session_a_week_is_not_consistency() -> None:
    records = [TrainingRecord(ago(7 * w + 1), "running", 40.0) for w in range(26)]

    assert evaluate(BEGINNER, records) is None


def test_two_sessions_on_the_same_day_count_once() -> None:
    records = [
        TrainingRecord(ago(7 * w + 1), "running", minutes) for w in range(26) for minutes in (35, 5)
    ]

    assert sum(active_weeks({r.day for r in records}, AS_OF, 26)) == 0
    assert evaluate(BEGINNER, records) is None


def test_the_lock_ends_after_twelve_weeks() -> None:
    assert evaluate(LevelState("beginner", "auto", ago(LOCK_DAYS - 1)), weekly(21)) is None
    assert evaluate(LevelState("beginner", "auto", ago(LOCK_DAYS)), weekly(21)) is not None


@pytest.mark.parametrize(("days", "lowered"), [(136, False), (137, True)])
def test_lowering_needs_biometrics_on_three_quarters_of_the_days(days: int, lowered: bool) -> None:
    assert (evaluate(EXPERIENCED, [], days) is not None) is lowered


def test_one_session_in_the_window_keeps_the_level() -> None:
    records = [TrainingRecord(ago(181), "running", 20.0)]

    assert evaluate(EXPERIENCED, records, FULL_BIOMETRICS) is None


def test_intermediate_goes_down_to_beginner_and_beginner_stays() -> None:
    assert evaluate(INTERMEDIATE, [], FULL_BIOMETRICS) == LevelChange(
        "running", "intermediate", "beginner", "inactivity"
    )
    assert evaluate(BEGINNER, [], FULL_BIOMETRICS) is None


def test_experienced_needs_consistency_sustained_for_156_weeks() -> None:
    sustained = weekly(156)
    gap = [r for r in sustained if not 100 <= (AS_OF - r.day).days < 150]

    assert evaluate(INTERMEDIATE, sustained) == LevelChange(
        "running", "intermediate", "experienced", "sustained_consistency"
    )
    assert evaluate(INTERMEDIATE, gap) is None
    assert evaluate(INTERMEDIATE, weekly(26)) is None
    assert evaluate(EXPERIENCED, sustained) is None


# --- Return mode ----------------------------------------------------------------------------


def test_an_ongoing_break_of_four_weeks_starts_return_mode() -> None:
    records = [TrainingRecord(ago(28), "running", 40.0)]

    assert return_until("running", records, AS_OF) == AS_OF + timedelta(days=13)
    assert return_until("running", [TrainingRecord(ago(27), "running", 40.0)], AS_OF) is None


def test_return_mode_lasts_two_weeks_from_the_first_session_back() -> None:
    back = [TrainingRecord(ago(40), "running", 40.0), TrainingRecord(ago(5), "running", 20.0)]
    long_ago = [TrainingRecord(ago(60), "running", 40.0), TrainingRecord(ago(20), "running", 20)]

    assert return_until("running", back, AS_OF) == ago(5) + timedelta(days=13)
    assert return_until("running", long_ago, AS_OF) is None


def test_a_gap_of_exactly_four_weeks_without_sessions_counts() -> None:
    def gap(days: int) -> list[TrainingRecord]:
        return [
            TrainingRecord(ago(2 + days), "running", 40.0),
            TrainingRecord(ago(2), "running", 5),
        ]

    assert return_until("running", gap(28), AS_OF) is None  # 27 days without
    assert return_until("running", gap(29), AS_OF) == ago(2) + timedelta(days=13)


def test_no_sessions_is_no_evidence_of_a_break() -> None:
    assert return_until("running", [], AS_OF) is None
    assert return_until("running", [TrainingRecord(ago(3), "running", 30.0)], AS_OF) is None
    assert return_until("strength", weekly(4), AS_OF) is None


# --- 110 % run cap --------------------------------------------------------------------------


def test_the_run_cap_is_110_percent_of_the_longest_recent_run() -> None:
    recorded = ((ago(10), 50.0), (ago(3), 30.0))

    assert max_run_minutes(recorded, (), AS_OF) == 55.0
    assert max_run_minutes(recorded, ((ago(1), 60.0),), AS_OF) == 66.0
    assert max_run_minutes(((ago(3), 47.0),), (), AS_OF) == 51.0


def test_no_recent_recorded_run_means_no_cap() -> None:
    assert max_run_minutes((), ((ago(1), 60.0),), AS_OF) is None
    assert max_run_minutes(((ago(31), 50.0),), (), AS_OF) is None
    assert max_run_minutes(((AS_OF, 50.0),), (), AS_OF) is None


# --- Profile --------------------------------------------------------------------------------


@pytest.mark.parametrize(("weeks", "dose"), [(0, 0), (6, 0), (7, 1), (13, 1), (14, 2), (19, 2)])
def test_the_beginner_quality_dose_grows_with_consistency(weeks: int, dose: int) -> None:
    profile = athlete_profile("beginner", "beginner", weekly(weeks), AS_OF)

    assert profile.quality_dose == dose


def test_walk_run_until_a_run_of_thirty_minutes() -> None:
    short = [TrainingRecord(ago(3), "running", 25.0)]
    long = [*short, TrainingRecord(ago(60), "running", 30.0)]

    assert athlete_profile("beginner", "beginner", short, AS_OF).walk_run
    assert not athlete_profile("beginner", "beginner", long, AS_OF).walk_run
    assert not athlete_profile("intermediate", "beginner", short, AS_OF).walk_run


def test_strength_starter_for_the_first_four_weeks() -> None:
    three = weekly(3, "strength")
    four = weekly(4, "strength")

    assert athlete_profile("experienced", "beginner", three, AS_OF).strength_starter
    assert not athlete_profile("experienced", "beginner", four, AS_OF).strength_starter
    assert not athlete_profile("experienced", "intermediate", three, AS_OF).strength_starter


def test_the_session_profile_carries_return_mode_by_day() -> None:
    records = [TrainingRecord(ago(30), "running", 50.0), TrainingRecord(ago(40), "strength", 40)]
    profile = athlete_profile("experienced", "intermediate", records, AS_OF)

    today = profile.session(AS_OF, 55.0)
    later = profile.session(AS_OF + timedelta(days=14))

    assert (today.running_return, today.strength_return, today.strength_starter) == (
        True,
        True,
        True,
    )
    assert today.max_run_min == 55.0
    assert (later.running_return, later.strength_starter) == (False, False)
    assert profile.recent_runs == ((ago(30), 50.0),)
    assert profile.max_run_min(AS_OF) == 55.0


def test_the_default_profile_is_experienced_without_limits() -> None:
    profile = AthleteProfile()

    assert (profile.running, profile.strength) == ("experienced", "experienced")
    assert profile.max_run_min(AS_OF) is None
    assert not profile.running_return_on(AS_OF) and not profile.strength_return_on(AS_OF)
