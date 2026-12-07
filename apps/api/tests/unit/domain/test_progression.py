from datetime import date

from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.progression import DatedSet, strength_progress, weekly_running_volume
from app.services.progression import build_progression

AS_OF = date(2026, 3, 11)  # Wednesday


def dated(day: date, weight: float, *, warmup: bool = False) -> DatedSet:
    item = StrengthSetInput(
        exercise_id="bench_press",
        primary_group=MuscleGroup.PECHO_HOMBRO,
        secondary_groups=(MuscleGroup.BRAZOS_CORE,),
        weight_kg=weight,
        reps=1,
        load_convention="total_load",
        is_bilateral_pair=False,
        is_warmup=warmup,
    )
    return DatedSet(day, day.isoformat(), item)


def test_running_volume_covers_six_weeks_and_ignores_the_future() -> None:
    weeks = weekly_running_volume(
        ((date(2026, 3, 9), 5000.0), (date(2026, 3, 12), 9000.0), (date(2026, 3, 2), None)), AS_OF
    )

    assert len(weeks) == 6
    assert weeks[0].week_start == date(2026, 2, 2)
    assert (weeks[-1].distance_km, weeks[-1].runs) == (5.0, 1)
    assert (weeks[-2].distance_km, weeks[-2].runs) == (0.0, 1)


def test_strength_compares_the_last_30_days_with_the_previous_30() -> None:
    sets = (
        dated(date(2026, 1, 20), 100.0),
        dated(date(2026, 3, 10), 110.0),
        dated(date(2026, 3, 10), 200.0, warmup=True),
    )
    chest, back, _, arms = strength_progress(sets, AS_OF)

    assert chest.relative_progress_pct == 10.0
    assert (chest.top_e1rm_kg, chest.sessions_30d, chest.fractional_sets_7d) == (110.0, 1, 1.0)
    assert [p.e1rm_kg for p in chest.trend] == [110.0]
    assert arms.fractional_sets_7d == 0.5
    assert back.relative_progress_pct is None and back.top_e1rm_kg is None


def test_nothing_recorded_gives_an_empty_progression() -> None:
    empty = build_progression([], [], None)

    assert empty.as_of is None and empty.running_weeks == [] and empty.strength == []


def test_bodyweight_zero_kg_sets_keep_their_top_exercise_and_e1rm() -> None:
    pull_up = DatedSet(
        date(2026, 3, 10),
        "w-bw",
        StrengthSetInput(
            exercise_id="pull_up",
            primary_group=MuscleGroup.ESPALDA,
            secondary_groups=(MuscleGroup.BRAZOS_CORE,),
            weight_kg=0.0,
            reps=8,
        ),
    )

    _, back, _, _ = strength_progress((pull_up,), AS_OF)

    assert back.sessions_30d == 1
    assert back.top_exercise_id == "pull_up"
    assert back.top_e1rm_kg == 0.0
    assert [p.e1rm_kg for p in back.trend] == [0.0]
