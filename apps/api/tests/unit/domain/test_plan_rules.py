import pytest

from app.domain.models import SafetyDecision, SafetyFlag
from app.domain.plan_rules import (
    HARD_KINDS,
    PLAN_KINDS,
    RUN_MIN,
    PlanLimits,
    blocked_kinds_today,
    day_label,
    drop_hard_days,
    fueling_profile,
    kcal_per_minute,
    keeps_logged_today,
    planned_run_minutes,
    recorded_day_is_hard,
    recorded_session_kind,
    session_kcal,
    spacing_violations,
    week_volume_factors,
)

WEEK = ["strength", "quality_run", "easy_run", "rest", "interval_run", "easy_run", "long_run"]
FREE = [False] * 28


def codes(kinds: list[str], fixed: list[bool] = FREE) -> list[str]:
    return [v.split(":")[0] for v in spacing_violations(kinds, fixed)]


TODAY = 5
REST_ONLY = blocked_kinds_today(
    SafetyDecision(
        flags=(SafetyFlag.VETO_Z4_Z5,),
        allow_z4_z5=False,
        max_allowed_zone="Z1",
        max_allowed_rpe=3,
        volume_reduction_pct=0,
        medical_referral_advisory=False,
    )
)


def decision(flag: SafetyFlag | None, zone: str) -> SafetyDecision:
    return SafetyDecision(
        flags=() if flag is None else (flag,),
        allow_z4_z5=zone == "Z5",
        max_allowed_zone=zone,  # type: ignore[arg-type]
        max_allowed_rpe=10,
        volume_reduction_pct=0,
        medical_referral_advisory=False,
    )


def test_what_each_safety_decision_rules_out_for_today() -> None:
    assert PLAN_KINDS - {"rest"} == REST_ONLY
    assert blocked_kinds_today(decision(SafetyFlag.MODULATE_TO_Z2, "Z2")) == {
        "quality_run",
        "interval_run",
    }
    assert blocked_kinds_today(decision(SafetyFlag.COLD_START_SAFE, "Z3")) == {
        "quality_run",
        "interval_run",
    }
    assert blocked_kinds_today(decision(None, "Z5")) == frozenset()
    for flag in (SafetyFlag.SEVERE_BIOMETRIC_ANOMALY, SafetyFlag.OVERLOAD_SPIKE):
        assert "rest" not in blocked_kinds_today(decision(flag, "Z2"))
        assert "strength" in blocked_kinds_today(decision(flag, "Z2"))


def test_a_free_today_cannot_break_the_safety_limit_and_is_eased_to_rest() -> None:
    month = ["strength", "quality_run", "easy_run", "rest", "easy_run", "long_run", "rest"] * 4
    limits = PlanLimits(today=TODAY, today_blocked=REST_ONLY)

    found = spacing_violations(month, FREE, limits=limits)
    repaired = drop_hard_days(month, FREE, limits=limits)

    assert found == ["SAFETY_LIMIT: week 1 saturday cannot be long_run under today's safety"]
    assert repaired[TODAY] == "rest" and repaired[:TODAY] == month[:TODAY]
    assert repaired[TODAY + 1 :] == month[TODAY + 1 :]
    assert spacing_violations(repaired, FREE, limits=limits) == []


def test_a_fixed_today_is_never_changed_by_the_safety_limit() -> None:
    month = ["strength", "quality_run", "easy_run", "rest", "easy_run", "long_run", "rest"] * 4
    fixed = [day == TODAY for day in range(28)]
    limits = PlanLimits(today=TODAY, today_blocked=REST_ONLY)

    assert spacing_violations(month, fixed, limits=limits) == []
    assert drop_hard_days(month, fixed, limits=limits) == month


def test_a_blocked_intensity_day_becomes_an_easy_run() -> None:
    month = ["strength", "rest", "easy_run", "rest", "easy_run", "quality_run", "rest"] * 4
    limits = PlanLimits(today=TODAY, today_blocked=frozenset({"quality_run", "interval_run"}))

    assert drop_hard_days(month, FREE, limits=limits)[TODAY] == "easy_run"


def test_a_polarized_month_passes() -> None:
    deload = ["strength", "quality_run", "easy_run", "rest", "easy_run", "long_run", "rest"]
    assert codes(WEEK * 3 + deload) == []


@pytest.mark.parametrize(
    ("week", "expected"),
    [
        (["quality_run", "long_run", "rest", "easy_run", "easy_run", "rest", "rest"], "HARD_DAYS"),
        (
            ["quality_run", "rest", "interval_run", "rest", "quality_run", "rest", "easy_run"],
            "INTENSITY_DAYS",
        ),
        (["long_run", "rest", "long_run", "rest", "easy_run", "rest", "easy_run"], "LONG_RUNS"),
        (["easy_run"] * 7, "REST_DAYS"),
    ],
)
def test_each_spacing_rule(week: list[str], expected: str) -> None:
    found = codes(week * 4)
    assert any(code.startswith(expected) for code in found), found


def test_the_deload_week_allows_one_intensity_day() -> None:
    assert codes(WEEK * 4) == ["INTENSITY_DAYS"]
    assert spacing_violations(WEEK * 4, FREE) == [
        "INTENSITY_DAYS: week 4 allows at most 1 quality_run or interval_run "
        "(it has tuesday quality_run, friday interval_run)"
    ]


def test_days_fixed_by_history_are_not_blamed_on_the_plan() -> None:
    history = [
        "quality_run",
        "interval_run",
        "long_run",
        "easy_run",
        "easy_run",
        "easy_run",
        "strength",
    ]
    fixed = [True] * 7 + [False] * 21
    deload = ["rest", "quality_run", "easy_run", "rest", "easy_run", "long_run", "rest"]
    assert codes(history + ["rest", *WEEK[1:]] + WEEK + deload, fixed) == []
    # A free hard day right after a fixed hard day still counts.
    assert codes(history[:6] + ["long_run"] + ["quality_run", *WEEK[1:]] + WEEK + deload, fixed)[
        0
    ] == ("HARD_DAYS_IN_A_ROW")


def test_a_hard_day_before_the_plan_blocks_a_hard_first_day() -> None:
    deload = ["strength", "quality_run", "easy_run", "rest", "easy_run", "long_run", "rest"]
    month = ["long_run", "rest", *WEEK[1:6]] + WEEK + WEEK + deload
    month[6] = "rest"  # one long run in week 1
    assert codes(month) == []
    found = spacing_violations(month, FREE, hard_before_start=True)
    assert found == ["HARD_DAYS_IN_A_ROW: the day before week 1 monday and week 1 monday"]
    # A first day fixed by history is not blamed on the plan.
    assert spacing_violations(month, [True] + FREE[1:], hard_before_start=True) == []


def test_violations_name_week_and_weekday() -> None:
    assert (day_label(0), day_label(10), day_label(27)) == (
        "week 1 monday",
        "week 2 thursday",
        "week 4 sunday",
    )
    month = ["quality_run", "long_run", *(["rest"] * 26)]
    assert spacing_violations(month, FREE)[0] == (
        "HARD_DAYS_IN_A_ROW: week 1 monday and week 1 tuesday"
    )


def test_drop_hard_days_only_changes_free_days_that_break_a_rule() -> None:
    deload = ["strength", "quality_run", "easy_run", "rest", "easy_run", "long_run", "rest"]
    history = ["strength", "interval_run", "strength", "strength", "long_run"]
    template = [
        "strength",
        "quality_run",
        "easy_run",
        "double_run_strength",
        "rest",
        "long_run",
        "rest",
    ]
    month = history + template[5:] + template * 2 + deload
    fixed = [True] * 5 + [False] * 23

    repaired = drop_hard_days(month, fixed)
    # Saturday's long run follows Friday's long run from history: only it becomes easy.
    assert repaired[5] == "easy_run"
    assert repaired[:5] == history and repaired[7:] == month[7:]
    assert spacing_violations(repaired, fixed) == []
    # With the day before the plan hard, the first free hard day is dropped too.
    free_start = ["quality_run", *month[1:]]
    first = drop_hard_days(free_start, FREE, hard_before_start=True)
    assert first[0] not in HARD_KINDS
    assert spacing_violations(first, FREE, hard_before_start=True) == []
    # A valid month is left untouched.
    assert drop_hard_days(WEEK * 3 + deload, FREE) == WEEK * 3 + deload


def test_week_caps_only_fail_on_free_days_over_history() -> None:
    # Week 1 history already holds two long runs and two interval days (the cap).
    history = ["long_run", "interval_run", "long_run", "interval_run", "rest"]
    template = ["strength", "quality_run", "easy_run", "double_run_strength", "rest", "long_run"]
    deload = ["strength", "strength", "easy_run", "rest", "easy_run", "long_run", "rest"]
    month = [*history, "long_run", "interval_run", *[*template, "rest"] * 2, *deload]
    fixed = [True] * 5 + [False] * 23

    # Each free day over a cap fails, even while history alone already breaks it.
    violations = spacing_violations(month, fixed)
    assert any(v.startswith("LONG_RUNS: week 1") for v in violations)
    assert any(v.startswith("INTENSITY_DAYS: week 1") for v in violations)
    # No further long run or interval day is added on top of the history.
    repaired = drop_hard_days(month, fixed)
    assert repaired[5:7] == ["easy_run", "easy_run"]
    assert repaired[:5] == history and repaired[7:] == month[7:]
    # History alone over the cap is no violation: no model draft could fix it.
    assert spacing_violations(repaired, fixed) == []


@pytest.mark.parametrize(
    ("logged", "yesterday", "kept"),
    [
        ("quality_run", "long_run", False),
        ("long_run", "interval_run", False),
        ("quality_run", "easy_run", True),
        ("double_run_strength", "long_run", True),
        ("rest", "long_run", True),
    ],
)
def test_keeps_logged_today(logged: str, yesterday: str, kept: bool) -> None:
    assert keeps_logged_today(logged, yesterday_hard=yesterday in HARD_KINDS) is kept


def test_a_plan_has_28_days() -> None:
    with pytest.raises(ValueError):
        spacing_violations(WEEK, [False] * 7)


def test_progression_and_rounding() -> None:
    assert week_volume_factors("optimal") == (1.0, 1.05, 1.1, 0.7)
    assert week_volume_factors("spike")[0] < week_volume_factors("caution")[0] < 1.0
    assert planned_run_minutes(75, 0.7) == 55.0  # 52.5 rounds half up to 55
    assert planned_run_minutes(2, 1.0) == 5.0


@pytest.mark.parametrize(
    ("kind", "minutes", "profile"),
    [
        ("rest", 0, "rest"),
        ("easy_run", 40, "strength_or_easy_run"),
        ("strength", 0, "strength_or_easy_run"),
        ("quality_run", 50, "high_intensity_or_double"),
        ("double_run_strength", 30, "high_intensity_or_double"),
        ("long_run", 90, "moderate_endurance"),
        ("long_run", 160, "long_run_over_150m"),
    ],
)
def test_fueling_profile(kind: str, minutes: float, profile: str) -> None:
    assert fueling_profile(kind, minutes) == profile


def test_energy_cost() -> None:
    assert kcal_per_minute((500.0, 300.0), (50.0, 30.0), 6.0) == 10.0
    assert kcal_per_minute((), (), 6.0) == 6.0
    assert session_kcal(30, 45, 10.0, 6.0) == 570.0


@pytest.mark.parametrize(
    ("run", "strength", "interval", "kind"),
    [
        (0, False, False, "rest"),
        (0, True, False, "strength"),
        (30, True, False, "double_run_strength"),
        (40, False, True, "interval_run"),
        (40, False, False, "easy_run"),
        (80, False, False, "long_run"),
    ],
)
def test_recorded_session_kind(run: float, strength: bool, interval: bool, kind: str) -> None:
    assert (
        recorded_session_kind(run_minutes=run, has_strength=strength, has_interval_run=interval)
        == kind
    )


# --- Level limits (owner decisions of 2026-12-08) -------------------------------------------

BEGINNER = PlanLimits("beginner")
B_FIRST = ["strength", "easy_run", "rest", "easy_run", "strength", "long_run", "rest"]
B_WEEK = ["strength", "quality_run", "rest", "easy_run", "strength", "long_run", "rest"]


def level_codes(kinds: list[str], limits: PlanLimits) -> list[str]:
    return [v.split(":")[0] for v in spacing_violations(kinds, FREE, limits=limits)]


def test_a_beginner_month_passes() -> None:
    assert level_codes(B_FIRST + B_WEEK * 3, BEGINNER) == []


def test_a_beginner_first_week_has_no_quality_day() -> None:
    assert level_codes(B_WEEK * 4, BEGINNER) == ["INTENSITY_DAYS"]


def test_a_beginner_needs_exactly_one_light_quality_day_from_week_two() -> None:
    two = ["strength", "quality_run", "rest", "quality_run", "strength", "easy_run", "rest"]

    assert level_codes(B_FIRST * 4, BEGINNER) == ["QUALITY_DAYS"] * 3
    assert level_codes(B_FIRST + two + B_WEEK * 2, BEGINNER) == ["INTENSITY_DAYS"]


def test_a_beginner_gets_no_interval_runs_and_at_most_three_run_days() -> None:
    interval = ["strength", "interval_run", "rest", "easy_run", "strength", "long_run", "rest"]
    four_runs = ["strength", "quality_run", "rest", "easy_run", "easy_run", "long_run", "rest"]

    assert level_codes(B_FIRST + interval + B_WEEK * 2, BEGINNER) == [
        "INTERVAL_RUN",
        "QUALITY_DAYS",
    ]
    assert level_codes(B_FIRST + four_runs + B_WEEK * 2, BEGINNER) == ["RUN_DAYS"]


def test_intermediate_allows_at_most_five_run_days() -> None:
    six = ["easy_run", "quality_run", "easy_run", "rest", "easy_run", "long_run", "easy_run"]

    assert level_codes(six + B_FIRST * 3, PlanLimits("intermediate")) == ["RUN_DAYS"]
    assert level_codes(six + B_FIRST * 3, PlanLimits("experienced")) == []


def test_return_mode_keeps_hard_run_days_out_and_drops_the_quality_minimum() -> None:
    limits = PlanLimits("beginner", easy_until=9)

    assert level_codes(B_FIRST + B_WEEK * 3, limits) == ["RETURN_MODE"] * 2  # days 6 and 9
    repaired = drop_hard_days(B_FIRST + B_WEEK * 3, FREE, limits=limits)
    assert (repaired[5], repaired[8]) == ("easy_run", "easy_run")
    easy = ["strength", "easy_run", "rest", "easy_run", "strength", "easy_run", "rest"]
    easy_second_week = easy * 2 + B_WEEK * 2
    assert level_codes(easy_second_week, limits) == []


def test_the_repair_drops_run_days_a_level_cannot_fit() -> None:
    double = ["strength", "quality_run", "rest", "easy_run", "double_run_strength", "long_run"]
    kinds = B_FIRST + [*double, "rest"] + B_WEEK * 2

    repaired = drop_hard_days(kinds, FREE, limits=BEGINNER)

    assert repaired[10] == "rest"  # the first free run day whose removal fixes the cap
    assert level_codes(repaired, BEGINNER) == []
    fixed = [True] * 7 + [False] * 21  # week 1 already happened with four run days
    history = ["easy_run", "rest", "easy_run", "double_run_strength", "rest", "easy_run", "rest"]
    planned = drop_hard_days(history + B_WEEK * 3, fixed, limits=BEGINNER)
    assert planned == history + B_WEEK * 3  # history alone never breaks a cap


@pytest.mark.parametrize(
    ("status", "level", "factors"),
    [
        ("optimal", "beginner", (1.0, 1.0, 1.05, 0.7)),
        ("optimal", "intermediate", (1.0, 1.05, 1.1, 0.7)),
        ("spike", "beginner", (0.8, 0.9, 1.0, 0.7)),
        ("caution", "beginner", (0.9, 1.0, 1.05, 0.7)),
    ],
)
def test_the_level_never_raises_the_load_factors(
    status: str, level: str, factors: tuple[float, ...]
) -> None:
    assert week_volume_factors(status, level) == factors  # type: ignore[arg-type]


def test_run_minutes_by_level_keep_the_experienced_values() -> None:
    assert RUN_MIN["experienced"]["long_run"] == 75.0
    assert (RUN_MIN["beginner"]["easy_run"], RUN_MIN["beginner"]["long_run"]) == (30.0, 45.0)
    assert all(
        RUN_MIN["beginner"][k] <= RUN_MIN["intermediate"][k] <= RUN_MIN["experienced"][k]
        for k in RUN_MIN["experienced"]
    )


def test_a_double_day_over_the_cap_keeps_its_strength_part() -> None:
    week = [
        "strength",
        "quality_run",
        "rest",
        "double_run_strength",
        "easy_run",
        "long_run",
        "rest",
    ]

    repaired = drop_hard_days(B_FIRST + week + B_WEEK * 2, FREE, limits=BEGINNER)

    assert repaired[10] == "strength"
    assert level_codes(repaired, BEGINNER) == []


@pytest.mark.parametrize(
    ("run", "strength", "interval", "hard"),
    [
        (40, True, True, True),
        (40, False, True, True),
        (90, False, False, True),
        (40, True, False, False),
        (40, False, False, False),
        (0, True, False, False),
    ],
)
def test_recorded_day_is_hard(run: float, strength: bool, interval: bool, hard: bool) -> None:
    flags = {"run_minutes": run, "has_strength": strength, "has_interval_run": interval}
    assert recorded_day_is_hard(**flags) is hard


def test_no_hard_day_after_recorded_intervals_with_gym() -> None:
    kinds = ["double_run_strength", "quality_run", *["rest"] * 26]
    fixed = [True, *[False] * 27]
    limits = PlanLimits(interval_gym_days=frozenset({0}))

    assert not any("HARD_DAYS" in v for v in spacing_violations(kinds, fixed))
    assert any("HARD_DAYS" in v for v in spacing_violations(kinds, fixed, limits=limits))
    assert drop_hard_days(kinds, fixed, limits=limits)[:2] == ["double_run_strength", "easy_run"]
