"""Mutation-testing additions for strength_records: lift records, gains, summary rounding."""

from dataclasses import FrozenInstanceError, replace
from datetime import date

import pytest

from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.strength_records import (
    DatedSet,
    ExerciseHistory,
    LiftRecord,
    PersonalRecord,
    SessionSummary,
    compute_exercise_history,
    compute_lift_records,
    compute_session_summary,
)

# Python 3.14.4 (CI) raises TypeError here, 3.14.6 FrozenInstanceError (slotted frozen dataclass).
FROZEN_ERRORS = (FrozenInstanceError, TypeError)


def lift(
    weight: float, reps: int, *, exercise: str = "bench_press", warmup: bool = False
) -> StrengthSetInput:
    return StrengthSetInput(
        exercise,
        MuscleGroup.PECHO_HOMBRO,
        (),
        weight,
        reps,
        is_warmup=warmup,
    )


def test_dataclasses_are_frozen() -> None:
    day = date(2026, 1, 1)
    item = lift(50, 5)
    objects = (
        DatedSet(day, "a", item),
        ExerciseHistory("x", day, (item,), 1.0, 1.0),
        LiftRecord("x", 1.0, 1.0, 1, day, "a"),
        PersonalRecord("x", 1.0, 1, None, None, None),
        SessionSummary(0, 0.0, {}, ()),
    )
    for obj in objects:
        with pytest.raises(FROZEN_ERRORS):
            obj.exercise_id = "y"  # type: ignore[attr-defined]
        assert not hasattr(obj, "__dict__")


def test_last_entry_is_the_most_recent_even_when_its_session_has_one_set() -> None:
    history = (
        DatedSet(date(2026, 1, 1), "a", lift(50, 5)),
        DatedSet(date(2026, 1, 8), "b", lift(60, 5)),
    )

    [result] = compute_exercise_history(history)

    assert result.last_date == date(2026, 1, 8)
    assert [s.weight_kg for s in result.last_sets] == [60]


def test_lift_records_keep_best_e1rm_with_first_date_on_ties() -> None:
    history = (
        DatedSet(date(2026, 1, 1), "a", lift(60, 5)),  # 70.0
        DatedSet(date(2026, 1, 8), "b", lift(60, 5)),  # tie keeps the first date
        DatedSet(date(2026, 1, 15), "c", lift(80, 5, warmup=True)),  # ignored
        DatedSet(date(2026, 1, 22), "d", lift(100, 12)),  # above 10 reps: no estimate
        DatedSet(date(2026, 1, 29), "e", lift(0, 5)),  # unloaded: no estimate
    )

    [record] = compute_lift_records(history)

    assert record == LiftRecord("bench_press", 70.0, 60, 5, date(2026, 1, 1), "a")


def test_lift_records_replace_only_a_strictly_better_estimate() -> None:
    history = (
        DatedSet(date(2026, 1, 1), "a", lift(60, 5)),
        DatedSet(date(2026, 1, 8), "b", lift(70, 5)),
        DatedSet(date(2026, 1, 15), "c", lift(50, 5)),
        DatedSet(date(2026, 1, 15), "c", lift(40, 5, exercise="squat")),
    )

    records = {r.exercise_id: r for r in compute_lift_records(history)}

    assert records["bench_press"].weight_kg == 70
    assert records["bench_press"].session_key == "b"
    assert records["bench_press"].e1rm_kg == 81.67
    assert records["squat"].weight_kg == 40


def test_a_warmup_alone_never_becomes_a_lift_record() -> None:
    assert compute_lift_records((DatedSet(date(2026, 1, 1), "a", lift(60, 5, warmup=True)),)) == ()


def test_gain_is_the_difference_of_the_estimates() -> None:
    history = (DatedSet(date(2026, 1, 1), "a", lift(100.3, 3)),)  # e1rm 110.33

    summary = compute_session_summary(history=history, current=(lift(101, 3),))  # 111.1

    [record] = summary.records
    assert record.weight_gain_kg == 0.7
    assert record.e1rm_gain_kg == 0.77


def test_equal_to_the_previous_best_is_not_a_record() -> None:
    history = (DatedSet(date(2026, 1, 1), "a", lift(100, 3)),)

    summary = compute_session_summary(history=history, current=(lift(100, 3),))

    assert summary.records == ()


def test_weight_only_record_when_reps_give_no_estimate() -> None:
    history = (DatedSet(date(2026, 1, 1), "a", lift(40, 12)),)

    summary = compute_session_summary(history=history, current=(lift(45, 12),))

    [record] = summary.records
    assert record.weight_gain_kg == 5
    assert record.e1rm_gain_kg is None
    assert record.e1rm_kg is None


def test_e1rm_record_picks_the_set_with_the_best_estimate_not_the_unestimated_one() -> None:
    history = (DatedSet(date(2026, 1, 1), "a", lift(0.2, 1)),)  # e1rm 0.21

    summary = compute_session_summary(history=history, current=(lift(0.3, 1), lift(0.4, 12)))

    [record] = summary.records
    assert (record.weight_kg, record.reps) == (0.3, 1)
    assert record.e1rm_gain_kg == 0.1


def test_summary_tonnage_rounds_to_one_decimal() -> None:
    history = (DatedSet(date(2026, 1, 1), "a", lift(10, 5)),)

    summary = compute_session_summary(history=history, current=(lift(10.03, 3),))

    assert summary.tonnage_kg == 30.1
    assert replace(summary, records=()).effective_sets == 1
