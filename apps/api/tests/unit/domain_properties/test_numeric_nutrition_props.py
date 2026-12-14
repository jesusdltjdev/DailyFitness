"""Properties of the numeric helpers, HR zones and the nutrition engine."""

import math

from hypothesis import assume, given
from hypothesis import strategies as st
from props_common import PROFILE

from app.domain.hr_zones import compute_hr_zones
from app.domain.models import DomainValidationError, NutritionProfileInput, Sex
from app.domain.numeric import clamp, round_half_up

finite = st.floats(-1e6, 1e6, allow_nan=False, allow_infinity=False)


@PROFILE
@given(finite, st.integers(0, 4))
def test_round_half_up_is_finite_and_within_half_a_quantum(value, digits):
    rounded = round_half_up(value, digits)
    assert math.isfinite(rounded)
    assert abs(rounded - value) <= 0.5 * 10**-digits + 1e-9


@PROFILE
@given(finite, finite, finite)
def test_clamp_stays_inside_and_is_idempotent(value, a, b):
    low, high = min(a, b), max(a, b)
    out = clamp(value, low, high)
    assert low <= out <= high and clamp(out, low, high) == out


zone_inputs = st.tuples(
    st.integers(14, 90),
    st.sampled_from(list(Sex)),
    st.none() | st.floats(120, 230),
    st.none() | st.floats(30, 110),
)


def _zones(age, sex, hr_max, rest):
    try:
        return compute_hr_zones(age_years=age, sex=sex, hr_max=hr_max, hr_rest_7d_mean=rest)
    except DomainValidationError:
        return None


@PROFILE
@given(zone_inputs)
def test_hr_zones_are_finite_bounded_ascending_and_contiguous(inputs):
    result = _zones(*inputs)
    assume(result is not None)
    zones = result.zones
    assert [z.zone for z in zones] == ["Z1", "Z2", "Z3", "Z4", "Z5"]
    floor = result.hr_rest_used or 0.0
    for zone in zones:
        assert math.isfinite(zone.min_bpm) and math.isfinite(zone.max_bpm)
        assert floor <= zone.min_bpm < zone.max_bpm <= result.hr_max_used + 0.1
    for lower, upper in zip(zones, zones[1:], strict=False):
        assert abs(lower.max_bpm - upper.min_bpm) <= 0.1


@PROFILE
@given(st.integers(14, 90), st.floats(120, 229), st.floats(0, 40))
def test_a_higher_hr_max_never_lowers_a_zone(age, hr_max, extra):
    low = _zones(age, Sex.MALE, hr_max, 50.0)
    high = _zones(age, Sex.MALE, hr_max + extra, 50.0)
    assume(low is not None and high is not None)
    for a, b in zip(low.zones, high.zones, strict=True):
        assert b.max_bpm >= a.max_bpm - 0.1 and b.min_bpm >= a.min_bpm - 0.1


@st.composite
def profiles(draw):
    delta = draw(st.sampled_from([-500.0, -250.0, 0.0, 250.0, 400.0]))
    ceiling = 2.4 if delta < 0 else 2.2
    return NutritionProfileInput(
        age_years=draw(st.integers(14, 90)),
        sex=draw(st.sampled_from(list(Sex))),
        weight_kg=draw(st.floats(40, 150)),
        height_cm=draw(st.floats(140, 210)),
        neat_factor=draw(st.floats(1.15, 1.55)),
        goal_delta_kcal=delta,
        kcal_workout=draw(st.floats(0, 1500)),
        weekly_bank_net_kcal=draw(st.floats(-3000, 3000)),
        remaining_days_in_week=draw(st.integers(0, 6)),
        day_fueling_profile=draw(
            st.sampled_from(
                [
                    "rest",
                    "strength_or_easy_run",
                    "moderate_endurance",
                    "high_intensity_or_double",
                    "long_run_over_150m",
                ]
            )
        ),
        planned_run_duration_min=draw(st.floats(0, 240)),
        ffm_kg=None,
        protein_g_per_kg=draw(st.floats(1.6, ceiling)),
        hours_to_next_session=draw(st.none() | st.floats(0, 72)),
    )


def _plan(profile):
    from app.domain.nutrition_engine import compute_dynamic_nutrition

    try:
        return compute_dynamic_nutrition(profile)
    except DomainValidationError:
        return None  # a deficit larger than the base budget is rejected, not computed


@PROFILE
@given(profiles())
def test_nutrition_figures_are_finite_non_negative_and_above_the_reds_floor(profile):
    plan = _plan(profile)
    assume(plan is not None)
    figures = [
        plan.kcal_today, plan.protein_g, plan.carbs_g, plan.fat_g, plan.bmr_kcal,
        *plan.pre_workout_cho_g_range, *plan.post_workout_cho_g_range,
        *plan.planned_intra_cho_g_per_h_range, plan.post_workout_pro_g,
    ]  # fmt: skip
    assert all(math.isfinite(f) and f >= 0 for f in figures)
    assert plan.kcal_today >= plan.kcal_reds_floor - 0.1
    assert plan.reds_floor_triggered == (plan.kcal_today <= plan.kcal_reds_floor + 0.1) or (
        not plan.reds_floor_triggered
    )
    assert plan == _plan(profile)


@PROFILE
@given(profiles())
def test_macro_energy_matches_kcal_today_unless_the_fat_floor_binds(profile):
    plan = _plan(profile)
    assume(plan is not None)
    energy = 4 * plan.protein_g + 4 * plan.carbs_g + 9 * plan.fat_g
    fat_floor_g = 0.7 * profile.weight_kg
    if plan.fat_g > fat_floor_g + 0.2:
        assert abs(energy - plan.kcal_today) <= 5.0
    else:
        assert energy >= plan.kcal_today - 5.0  # the floors may exceed a very low budget
