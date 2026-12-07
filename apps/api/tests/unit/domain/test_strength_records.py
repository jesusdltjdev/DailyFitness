from datetime import date

from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.strength_records import (
    DatedSet,
    compute_exercise_history,
    compute_session_summary,
)


def bench(weight: float, reps: int, *, warmup: bool = False) -> StrengthSetInput:
    return StrengthSetInput(
        "bench_press",
        MuscleGroup.PECHO_HOMBRO,
        (MuscleGroup.BRAZOS_CORE,),
        weight,
        reps,
        is_warmup=warmup,
    )


HISTORY = (
    DatedSet(date(2026, 1, 1), "a", bench(90, 3)),
    DatedSet(date(2026, 1, 8), "b", bench(100, 2, warmup=True)),
    DatedSet(date(2026, 1, 8), "b", bench(80, 8)),
)


def test_history_keeps_the_last_session_and_ignores_warmups_in_bests() -> None:
    [history] = compute_exercise_history(HISTORY)

    assert history.last_date == date(2026, 1, 8)
    assert [s.weight_kg for s in history.last_sets] == [100, 80]
    assert history.best_weight_kg == 90
    assert history.best_e1rm_kg == 101.33


def test_summary_counts_working_sets_and_finds_records() -> None:
    summary = compute_session_summary(
        history=HISTORY, current=(bench(60, 5, warmup=True), bench(92.5, 3), bench(85, 8))
    )

    assert summary.effective_sets == 2
    assert summary.tonnage_kg == 957.5
    assert summary.fractional_sets[MuscleGroup.PECHO_HOMBRO] == 2.0
    assert summary.fractional_sets[MuscleGroup.BRAZOS_CORE] == 1.0
    [record] = summary.records
    assert (record.weight_kg, record.reps) == (85, 8)
    assert record.weight_gain_kg == 2.5
    assert record.e1rm_gain_kg == 6.34 or record.e1rm_gain_kg == 6.33


def test_weight_record_without_e1rm_record() -> None:
    [record] = compute_session_summary(history=HISTORY, current=(bench(95, 1),)).records

    assert (record.weight_gain_kg, record.e1rm_gain_kg) == (5, None)


def test_a_first_time_exercise_is_not_a_record() -> None:
    assert compute_session_summary(history=(), current=(bench(80, 8),)).records == ()
