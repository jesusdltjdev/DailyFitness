"""Property tests, third batch: invariants of numeric, level, load, strength and pace rules.

| Property | Input | Expected |
|---|---|---|
| half-up ties | k + 0.5 quantum values | round away from zero toward larger magnitude |
| half-up monotonic | a <= b | round(a) <= round(b) |
| fat-free mass | weight, body fat | between 0 and weight, falls as fat rises |
| Epley | weight, reps 1..10 | >= weight, monotonic in reps and weight |
| target load | e1RM, reps, rpe | on a load step, never above e1RM, falls with reps |
| TRIMP | zone minutes | non-negative, additive over disjoint minutes |
| ACWR bands | ratio | contiguous bands in order |
| health bands | sleep, resting HR | worse input never a better band |
| level | any records | change is one step, lock blocks everything |
| active weeks | any days | length = weeks, count bounded by distinct days |
| return mode | break of 4+ weeks | return window ends 13 days after today |
| grade factor | any grade | positive, clamped, 1 at flat |
| step/exercise seconds | durations | exact and monotonic |
"""

from datetime import date, timedelta

from hypothesis import HealthCheck, given, settings
from hypothesis import strategies as st

from app.domain import athlete_level as lv
from app.domain.body_composition import fat_free_mass_kg
from app.domain.grade_adjusted_pace import MAX_GRADE, MIN_GRADE, adjustment_factor
from app.domain.health_bands import resting_hr_band, sleep_band
from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.numeric import clamp, round_half_up
from app.domain.session_targets import (
    APPROACH_SET_S,
    WORKING_SET_S,
    exercise_seconds,
    recent_run_speed,
    step_seconds,
    target_load_kg,
)
from app.domain.strength_progression import compute_epley_e1rm, compute_session_volume
from app.domain.training_load import _acwr_status, compute_edwards_trimp

FIXED = settings(
    max_examples=100,
    derandomize=True,
    deadline=None,
    database=None,
    suppress_health_check=[HealthCheck.too_slow, HealthCheck.filter_too_much],
)

AS_OF = date(2026, 6, 15)
BAND_ORDER = {"green": 0, "amber": 1, "red": 2}


@FIXED
@given(st.integers(0, 5000), st.sampled_from([1, -1]))
def test_half_up_rounds_exact_ties_away_from_zero(n, sign):
    assert round_half_up(sign * float(f"{n}.5"), 0) == sign * (n + 1)


@FIXED
@given(st.floats(-1e4, 1e4), st.floats(0, 100), st.integers(0, 3))
def test_half_up_is_monotonic(a, delta, digits):
    assert round_half_up(a, digits) <= round_half_up(a + delta, digits)


@FIXED
@given(st.floats(30, 200), st.floats(0, 100), st.floats(0, 50))
def test_fat_free_mass_is_bounded_by_weight_and_falls_with_fat(weight, fat, extra):
    ffm = fat_free_mass_kg(weight, fat)
    assert 0 <= ffm <= weight + 0.005
    assert fat_free_mass_kg(weight, min(100.0, fat + extra)) <= ffm


@FIXED
@given(st.floats(0, 300), st.integers(1, 10))
def test_epley_never_below_the_lifted_weight(weight, reps):
    e1rm = compute_epley_e1rm(weight_kg=weight, reps=reps)
    assert e1rm is not None
    assert e1rm >= round_half_up(weight, 2)


@FIXED
@given(st.floats(0, 300), st.integers(1, 9))
def test_epley_grows_with_reps_and_none_beyond_ten(weight, reps):
    low = compute_epley_e1rm(weight_kg=weight, reps=reps)
    high = compute_epley_e1rm(weight_kg=weight, reps=reps + 1)
    assert low is not None
    assert high is not None
    assert low <= high
    assert compute_epley_e1rm(weight_kg=weight, reps=11) is None


@FIXED
@given(
    st.floats(20, 300),
    st.integers(1, 10),
    st.integers(5, 10),
    st.sampled_from(["total_load", "per_hand"]),
)
def test_target_load_sits_on_a_step_and_never_exceeds_the_e1rm(e1rm, reps, rpe, convention):
    load = target_load_kg(e1rm, reps=reps, rpe=rpe, load_convention=convention)
    step = {"total_load": 2.5, "per_hand": 1.0}[convention]
    assert load is not None
    assert 0 <= load <= e1rm
    assert abs(load / step - round(load / step)) < 1e-6


@FIXED
@given(st.floats(20, 300), st.integers(1, 9), st.integers(5, 10))
def test_target_load_never_rises_with_more_reps(e1rm, reps, rpe):
    base = target_load_kg(e1rm, reps=reps, rpe=rpe, load_convention="total_load")
    more = target_load_kg(e1rm, reps=reps + 1, rpe=rpe, load_convention="total_load")
    assert base is not None
    assert more is not None
    assert more <= base


ZONES = st.dictionaries(st.sampled_from([1, 2, 3, 4, 5]), st.floats(0, 240), max_size=5)


@FIXED
@given(ZONES, ZONES)
def test_trimp_is_non_negative_and_additive(a, b):
    merged = {z: a.get(z, 0.0) + b.get(z, 0.0) for z in {1, 2, 3, 4, 5}}
    assert compute_edwards_trimp(a) >= 0
    total = compute_edwards_trimp(merged)
    assert abs(total - (compute_edwards_trimp(a) + compute_edwards_trimp(b))) <= 0.11


@FIXED
@given(st.floats(0, 4), st.floats(0, 1))
def test_acwr_status_never_improves_as_the_ratio_rises_past_optimal(ratio, extra):
    order = ["underloaded", "optimal", "caution", "spike"]
    assert order.index(_acwr_status(ratio)) <= order.index(_acwr_status(ratio + extra))
    assert _acwr_status(None) == "cold_start"


@FIXED
@given(st.floats(0, 14), st.floats(0, 5), st.floats(5, 10))
def test_sleep_band_never_improves_with_less_sleep(hours, less, target):
    better = sleep_band(sleep_hours=hours + less, target_sleep_hours=target)
    worse = sleep_band(sleep_hours=hours, target_sleep_hours=target)
    assert better is not None
    assert worse is not None
    assert BAND_ORDER[worse] >= BAND_ORDER[better]


@FIXED
@given(st.floats(-20, 30), st.floats(0, 15))
def test_resting_hr_band_never_improves_with_a_higher_delta(delta, extra):
    low, high = resting_hr_band(delta), resting_hr_band(delta + extra)
    assert low is not None
    assert high is not None
    assert BAND_ORDER[high] >= BAND_ORDER[low]


DISCIPLINES = st.sampled_from(["running", "gym"])
RECORDS = st.lists(
    st.builds(
        lv.TrainingRecord,
        day=st.integers(0, 400).map(lambda n: AS_OF - timedelta(days=n)),
        discipline=DISCIPLINES,
        duration_min=st.floats(5, 150),
    ),
    max_size=120,
)
STATES = st.builds(
    lv.LevelState,
    level=st.sampled_from(list(lv.LEVELS)),
    origin=st.none(),
    changed_on=st.none() | st.integers(0, 200).map(lambda n: AS_OF - timedelta(days=n)),
)


@FIXED
@given(DISCIPLINES, STATES, RECORDS, st.integers(0, 182))
def test_level_change_is_one_step_and_a_lock_blocks_it(discipline, state, records, bio):
    change = lv.evaluate_level(discipline, state, records, bio, AS_OF)
    if lv.is_locked(state, AS_OF):
        assert change is None
    elif change is not None:
        assert abs(lv.LEVELS.index(change.to_level) - lv.LEVELS.index(change.from_level)) == 1
        assert change.from_level == state.level
        assert (change.reason == "inactivity") == (
            lv.LEVELS.index(change.to_level) < lv.LEVELS.index(change.from_level)
        )


@FIXED
@given(st.sets(st.integers(0, 400).map(lambda n: AS_OF - timedelta(days=n))), st.integers(1, 52))
def test_active_weeks_has_one_flag_per_week_and_needs_distinct_days(days, weeks):
    flags = lv.active_weeks(days, AS_OF, weeks)
    assert len(flags) == weeks
    assert sum(flags) * lv.ACTIVE_WEEK_SESSIONS <= len(days)


@FIXED
@given(st.integers(0, 60), st.integers(lv.BREAK_DAYS, 200))
def test_an_ongoing_break_puts_return_mode_on_the_next_days(session_age, extra):
    last = AS_OF - timedelta(days=session_age)
    as_of = last + timedelta(days=extra)
    records = [lv.TrainingRecord(last, "running", 40.0)]
    assert lv.return_until("running", records, as_of) == as_of + timedelta(days=lv.RETURN_DAYS - 1)
    assert lv.return_until("gym", records, as_of) is None


@FIXED
@given(st.floats(-1, 1), st.floats(0, 1))
def test_grade_factor_is_positive_clamped_and_flat_is_one(grade, extra):
    assert adjustment_factor(grade) > 0
    assert adjustment_factor(grade) == adjustment_factor(clamp(grade, MIN_GRADE, MAX_GRADE))
    assert adjustment_factor(0.0) == 1.0
    assert adjustment_factor(MAX_GRADE + extra) == adjustment_factor(MAX_GRADE)


@FIXED
@given(st.integers(0, 6), st.integers(1, 8), st.integers(0, 180), st.integers(0, 120))
def test_exercise_seconds_is_exact_and_monotonic(approach, sets, rest, more):
    base = exercise_seconds(approach_sets=approach, sets=sets, rest_s=rest)
    assert base == approach * APPROACH_SET_S + sets * (WORKING_SET_S + rest)
    assert exercise_seconds(approach_sets=approach, sets=sets, rest_s=rest + more) >= base


@FIXED
@given(st.integers(50, 20000), st.floats(50, 400))
def test_distance_steps_take_longer_at_a_slower_pace(distance, speed):
    fast = step_seconds(duration_s=None, distance_m=distance, speed_m_per_min=speed * 2)
    slow = step_seconds(duration_s=None, distance_m=distance, speed_m_per_min=speed)
    assert slow >= fast
    assert step_seconds(duration_s=90, distance_m=distance, speed_m_per_min=speed) == 90


@FIXED
@given(st.lists(st.tuples(st.floats(500, 30000), st.floats(5, 200)), min_size=1, max_size=8))
def test_recent_run_speed_is_bounded_by_the_extreme_ratios(runs):
    distances, minutes = zip(*runs, strict=True)
    ratios = [d / m for d, m in runs]
    speed = recent_run_speed(distances, minutes)
    assert speed is not None
    assert min(ratios) - 0.05 <= speed <= max(ratios) + 0.05


def strength_set(weight, reps, *, per_hand=False, pair=False, warmup=False):
    return StrengthSetInput(
        exercise_id="x",
        primary_group=MuscleGroup.PECHO_HOMBRO,
        secondary_groups=(),
        weight_kg=weight,
        reps=reps,
        is_warmup=warmup,
        load_convention="per_hand" if per_hand else "total_load",
        is_bilateral_pair=pair,
    )


SET_ROWS = st.lists(
    st.tuples(st.floats(0, 200), st.integers(1, 12), st.booleans(), st.booleans(), st.booleans()),
    max_size=12,
)


@FIXED
@given(SET_ROWS)
def test_session_volume_ignores_warmups_and_counts_working_sets(rows):
    sets = tuple(
        strength_set(w, r, per_hand=hand, pair=pair, warmup=warm) for w, r, hand, pair, warm in rows
    )
    working = tuple(s for s in sets if not s.is_warmup)
    tonnage, count = compute_session_volume(sets)
    assert tonnage >= 0
    assert count == len(working)
    assert tonnage == compute_session_volume(working)[0]


@FIXED
@given(st.floats(0.5, 200), st.integers(1, 12))
def test_session_volume_doubles_only_per_hand_pairs(weight, reps):
    single = compute_session_volume((strength_set(weight, reps),))[0]
    pair = compute_session_volume((strength_set(weight, reps, per_hand=True, pair=True),))[0]
    one_hand = compute_session_volume((strength_set(weight, reps, per_hand=True),))[0]
    assert single == round_half_up(weight * reps, 1)
    assert pair == round_half_up(2 * weight * reps, 1)
    assert one_hand == single
