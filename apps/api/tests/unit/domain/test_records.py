"""Personal bests from stored runs and sets (invented values)."""

from datetime import date

from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.records import RecordedRun, compute_longest_week, compute_run_records
from app.domain.strength_records import DatedSet, compute_lift_records


def run(day: int, distance_m: float, duration_min: float) -> RecordedRun:
    return RecordedRun(f"run-{day}", date(2026, 3, day), duration_min, distance_m)


def by_kind(*runs: RecordedRun) -> dict:
    return {record.kind: record for record in compute_run_records(runs)}


def test_longest_run_keeps_its_date() -> None:
    records = by_kind(run(2, 8_000, 48), run(4, 12_000, 70), run(6, 21_000, 125))

    assert records["longest_distance"].run.distance_m == 21_000
    assert records["longest_distance"].run.date == date(2026, 3, 6)
    assert records["longest_duration"].run.date == date(2026, 3, 6)


def test_pace_counts_only_runs_of_the_distance_or_more() -> None:
    records = by_kind(run(2, 4_000, 16), run(4, 6_000, 33))

    assert records["best_pace_5k"].run.distance_m == 6_000
    assert records["best_pace_5k"].pace_s_per_km == 330
    assert "best_pace_10k" not in records


def test_equal_records_keep_the_earliest_run() -> None:
    records = by_kind(run(9, 10_000, 50), run(3, 10_000, 50))

    assert {record.run.date for record in records.values()} == {date(2026, 3, 3)}


def test_longest_week_adds_the_runs_from_monday_to_sunday() -> None:
    # 2026-03-02 is a Monday.
    week = compute_longest_week([run(2, 5_000, 30), run(8, 7_000, 42), run(9, 11_000, 66)])

    assert week is not None
    assert (week.start, week.end) == (date(2026, 3, 2), date(2026, 3, 8))
    assert (week.distance_m, week.runs) == (12_000, 2)


def test_no_runs_give_no_records() -> None:
    assert compute_run_records([]) == ()
    assert compute_longest_week([]) is None


def lift(day: int, weight: float, reps: int, exercise: str = "bench_press", **flags) -> DatedSet:
    item = StrengthSetInput(exercise, MuscleGroup.PECHO_HOMBRO, (), weight, reps, **flags)
    return DatedSet(date(2026, 3, day), f"gym-{day}", item)


def test_lift_record_is_the_first_best_estimate() -> None:
    records = compute_lift_records(
        [
            lift(2, 80, 5),
            lift(4, 120, 3, is_warmup=True),
            lift(4, 90, 3),
            lift(6, 90, 3),
            lift(6, 200, 12),
            lift(6, 0, 8, "pull_up"),
        ]
    )

    assert len(records) == 1
    best = records[0]
    assert (best.exercise_id, best.e1rm_kg, best.weight_kg, best.reps) == ("bench_press", 99, 90, 3)
    assert (best.workout_date, best.session_key) == (date(2026, 3, 4), "gym-4")
