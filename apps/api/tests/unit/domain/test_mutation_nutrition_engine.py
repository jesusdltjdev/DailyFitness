"""Mutation-testing additions for nutrition_engine: an independent oracle for every output field."""

from dataclasses import FrozenInstanceError

import pytest
from builders import profile

from app.domain.models import DomainValidationError, Sex
from app.domain.numeric import round_half_up
from app.domain.nutrition_engine import (
    FUELING,
    SEX_CONSTANT,
    compute_dynamic_nutrition,
    protein_max_g_per_kg,
)

# daily CHO, pre CHO, intra g/h, post CHO per kg, post protein per kg, glucose+fructose.
SPEC = {
    "rest": (3.5, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0), 0.0, False),
    "strength_or_easy_run": (5.0, (0.0, 1.0), (0.0, 0.0), (0.0, 0.0), 0.3, False),
    "moderate_endurance": (6.0, (1.0, 2.0), (30.0, 30.0), (1.0, 1.0), 0.3, False),
    "high_intensity_or_double": (7.5, (1.0, 4.0), (30.0, 60.0), (1.0, 1.2), 0.3, False),
    "long_run_over_150m": (9.0, (1.0, 4.0), (60.0, 90.0), (1.0, 1.2), 0.3, True),
}


def test_fueling_table_matches_the_spec() -> None:
    assert {
        k: (
            f.daily_cho,
            f.pre_cho,
            f.intra_g_per_h,
            f.post_cho,
            f.post_protein,
            f.glucose_fructose_mix,
        )
        for k, f in FUELING.items()
    } == SPEC
    fueling = FUELING["rest"]
    with pytest.raises(FrozenInstanceError):
        fueling.daily_cho = 1.0  # type: ignore[misc]
    assert not hasattr(fueling, "__dict__")


def test_sex_constants_and_protein_ceilings() -> None:
    assert SEX_CONSTANT == {Sex.MALE: 5.0, Sex.FEMALE: -161.0, Sex.UNSPECIFIED: -78.0}
    assert protein_max_g_per_kg(-1.0) == 2.4
    assert protein_max_g_per_kg(0.0) == 2.2
    assert protein_max_g_per_kg(200.0) == 2.2


@pytest.mark.parametrize("fueling_profile", list(SPEC))
@pytest.mark.parametrize("sex", list(Sex))
@pytest.mark.parametrize(
    ("goal", "bank", "days", "workout"),
    [(0.0, 0.0, 2, 0.0), (-300.0, -2000.0, 3, 450.0), (250.0, 900.0, 1, 120.0)],
)
def test_every_output_matches_an_independent_oracle(
    fueling_profile: str, sex: Sex, goal: float, bank: float, days: int, workout: float
) -> None:
    p = profile(
        sex=sex,
        day_fueling_profile=fueling_profile,
        goal_delta_kcal=goal,
        weekly_bank_net_kcal=bank,
        remaining_days_in_week=days,
        kcal_workout=workout,
        planned_run_duration_min=90.0,
        hours_to_next_session=10.0,
    )
    r = compute_dynamic_nutrition(p)
    w = 75.0
    const = {Sex.MALE: 5.0, Sex.FEMALE: -161.0, Sex.UNSPECIFIED: -78.0}[sex]
    bmr = 10 * w + 6.25 * 178.0 - 5 * 30 + const
    base = bmr * 1.25
    base_goal = base + goal
    adj = max(-0.15 * base_goal, min(0.15 * base_goal, bank / days))
    floor = 27.0 * w + workout
    today = max(floor, base_goal + workout + adj)
    protein = 1.8 * w
    fat_floor = 0.7 * w
    cho, pre, intra, post, post_pro, mix = SPEC[fueling_profile]
    max_carbs = max(0.0, (today - 4 * protein - 9 * fat_floor) / 4)
    carbs = min(cho * w, max_carbs)
    fat = max(fat_floor, (today - 4 * protein - 4 * carbs) / 9)

    def rng(bounds: tuple[float, float]) -> tuple[float, float]:
        return round_half_up(bounds[0] * w, 1), round_half_up(bounds[1] * w, 1)

    assert r.bmr_kcal == round_half_up(bmr, 1)
    assert r.kcal_base == round_half_up(base, 1)
    assert r.kcal_base_goal == round_half_up(base_goal, 1)
    assert r.weekly_bank_adj_kcal == round_half_up(adj, 1)
    assert r.kcal_reds_floor == round_half_up(floor, 1)
    assert r.kcal_today == round_half_up(today, 1)
    assert r.reds_floor_triggered == (base_goal + workout + adj < floor)
    assert (r.protein_g, r.carbs_g, r.fat_g) == (
        round_half_up(protein, 1),
        round_half_up(carbs, 1),
        round_half_up(fat, 1),
    )
    assert r.pre_workout_cho_g_range == rng(pre)
    assert r.planned_intra_cho_g_per_h_range == intra
    assert r.requires_glucose_fructose_mix is mix
    assert r.post_workout_cho_g_range == rng(post)
    assert r.post_workout_pro_g == round_half_up(post_pro * w, 1)


def test_max_carbs_limit_binds_when_the_budget_is_tight() -> None:
    # a heavy carb day on a tiny budget: protein and the fat floor leave little room for carbs
    p = profile(
        day_fueling_profile="long_run_over_150m",
        goal_delta_kcal=-900.0,
        weight_kg=60.0,
        height_cm=160.0,
        sex=Sex.FEMALE,
    )
    r = compute_dynamic_nutrition(p)
    protein, fat_floor = 1.8 * 60.0, 0.7 * 60.0
    expected = max(0.0, (r.kcal_today - 4 * protein - 9 * fat_floor) / 4)
    assert r.carbs_g == pytest.approx(min(9.0 * 60.0, expected), abs=0.1)
    assert r.carbs_g < 9.0 * 60.0


def test_fat_never_drops_below_its_floor() -> None:
    r = compute_dynamic_nutrition(
        profile(day_fueling_profile="long_run_over_150m", goal_delta_kcal=-900.0)
    )
    assert r.fat_g >= 0.7 * 75.0


def test_ffm_based_reds_floor_uses_thirty_kcal_per_kg() -> None:
    r = compute_dynamic_nutrition(profile(ffm_kg=60.0, kcal_workout=100.0))
    assert r.kcal_reds_floor == 30.0 * 60.0 + 100.0
    assert (
        compute_dynamic_nutrition(profile(kcal_workout=100.0)).kcal_reds_floor
        == 27.0 * 75.0 + 100.0
    )


def test_reds_floor_triggers_and_lifts_the_day_to_the_floor() -> None:
    r = compute_dynamic_nutrition(profile(goal_delta_kcal=-1400.0, ffm_kg=60.0))
    assert r.reds_floor_triggered
    assert r.kcal_today == r.kcal_reds_floor == 1800.0


def test_bank_adjustment_is_capped_at_fifteen_percent_and_zero_on_the_last_day() -> None:
    capped = compute_dynamic_nutrition(
        profile(weekly_bank_net_kcal=100000.0, remaining_days_in_week=1)
    )
    assert capped.weekly_bank_adj_kcal == round_half_up(0.15 * capped.kcal_base_goal, 1)
    last_day = compute_dynamic_nutrition(
        profile(weekly_bank_net_kcal=500.0, remaining_days_in_week=0)
    )
    assert last_day.weekly_bank_adj_kcal == 0.0


@pytest.mark.parametrize(("minutes", "intra"), [(75.0, (0.0, 0.0)), (75.1, (30.0, 60.0))])
def test_short_double_sessions_skip_in_session_fueling_up_to_seventy_five_minutes(
    minutes: float, intra: tuple[float, float]
) -> None:
    r = compute_dynamic_nutrition(
        profile(day_fueling_profile="high_intensity_or_double", planned_run_duration_min=minutes)
    )
    assert r.planned_intra_cho_g_per_h_range == intra


def test_other_profiles_keep_their_intra_range_for_short_sessions() -> None:
    r = compute_dynamic_nutrition(
        profile(day_fueling_profile="moderate_endurance", planned_run_duration_min=30.0)
    )
    assert r.planned_intra_cho_g_per_h_range == (30.0, 30.0)


@pytest.mark.parametrize(
    ("hours", "refuel"), [(None, False), (23.9, True), (24.0, False), (0.0, True)]
)
def test_post_session_refuel_only_inside_the_twenty_four_hour_window(
    hours: float | None, refuel: bool
) -> None:
    r = compute_dynamic_nutrition(
        profile(day_fueling_profile="moderate_endurance", hours_to_next_session=hours)
    )
    assert (r.post_workout_pro_g > 0) is refuel
    assert (r.post_workout_cho_g_range != (0.0, 0.0)) is refuel


@pytest.mark.parametrize("age", [14, 90])
def test_age_edges_are_accepted(age: int) -> None:
    compute_dynamic_nutrition(profile(age_years=age))


@pytest.mark.parametrize(
    ("overrides", "name"),
    [
        ({"age_years": 13}, "age_years"),
        ({"age_years": 91}, "age_years"),
        ({"neat_factor": 1.14}, "neat_factor"),
        ({"neat_factor": 1.56}, "neat_factor"),
        ({"remaining_days_in_week": 7}, "remaining_days_in_week"),
        ({"remaining_days_in_week": -1}, "remaining_days_in_week"),
        ({"protein_g_per_kg": 1.59}, "protein_g_per_kg"),
        ({"protein_g_per_kg": 2.21}, "protein_g_per_kg"),
        ({"weight_kg": 0.0}, "weight_kg"),
        ({"height_cm": 0.0}, "height_cm"),
        ({"kcal_workout": -1.0}, "kcal_workout"),
        ({"planned_run_duration_min": -1.0}, "planned_run_duration_min"),
        ({"ffm_kg": 0.0}, "ffm_kg"),
        ({"hours_to_next_session": -0.1}, "hours_to_next_session"),
        ({"goal_delta_kcal": -100000.0}, "kcal_base_goal"),
    ],
)
def test_invalid_inputs_are_rejected_by_name(overrides: dict, name: str) -> None:
    with pytest.raises(DomainValidationError, match=f"^{name} must"):
        compute_dynamic_nutrition(profile(**overrides))


@pytest.mark.parametrize(
    "overrides",
    [
        {"neat_factor": 1.15},
        {"neat_factor": 1.55},
        {"remaining_days_in_week": 6},
        {"protein_g_per_kg": 1.6},
        {"protein_g_per_kg": 2.2},
        {"kcal_workout": 0.0},
        {"hours_to_next_session": 0.0},
        {"ffm_kg": 50.0},
    ],
)
def test_valid_edges_are_accepted(overrides: dict) -> None:
    compute_dynamic_nutrition(profile(**overrides))


def test_protein_ceiling_rises_to_2_4_only_in_a_deficit() -> None:
    compute_dynamic_nutrition(profile(goal_delta_kcal=-200.0, protein_g_per_kg=2.4))
    with pytest.raises(DomainValidationError, match="^protein_g_per_kg must"):
        compute_dynamic_nutrition(profile(goal_delta_kcal=0.0, protein_g_per_kg=2.4))


def test_unclamped_bank_is_spread_over_the_remaining_days() -> None:
    r = compute_dynamic_nutrition(profile(weekly_bank_net_kcal=200.0, remaining_days_in_week=2))
    assert r.weekly_bank_adj_kcal == 100.0


def test_outputs_are_rounded_to_one_decimal() -> None:
    r = compute_dynamic_nutrition(
        profile(
            weight_kg=70.37,
            day_fueling_profile="moderate_endurance",
            hours_to_next_session=2.0,
            kcal_workout=0.0,
        )
    )
    assert r.protein_g == 126.7  # 1.8 * 70.37 = 126.666
    assert r.kcal_reds_floor == 1900.0  # 27 * 70.37 = 1899.99
    assert r.post_workout_pro_g == 21.1  # 0.3 * 70.37 = 21.111
    assert r.pre_workout_cho_g_range == (70.4, 140.7)  # (1.0, 2.0) * 70.37
    assert r.post_workout_cho_g_range == (70.4, 70.4)


def test_reds_floor_is_not_triggered_when_the_budget_equals_the_floor() -> None:
    # 75 kg, 178 cm, 30 y, male, neat 1.25: base goal 2146.875; delta -121.875 lands on 27 * 75
    r = compute_dynamic_nutrition(
        profile(goal_delta_kcal=-121.875, remaining_days_in_week=0, weekly_bank_net_kcal=0.0)
    )
    assert r.kcal_reds_floor == 2025.0
    assert not r.reds_floor_triggered
    lower = compute_dynamic_nutrition(
        profile(goal_delta_kcal=-122.0, remaining_days_in_week=0, weekly_bank_net_kcal=0.0)
    )
    assert lower.reds_floor_triggered
