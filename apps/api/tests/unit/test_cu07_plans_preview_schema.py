"""CU-07 plan preview contract: closed CU-06 answers, the rules between them, the response."""

from datetime import date, timedelta
from typing import Any, get_args

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.domain.cold_start_plan import WeekFocus
from app.domain.models import SafetyFlag
from app.domain.safety_guardrails import decision_for_flags
from app.main import create_app
from app.schemas.plan_preview import PlanPreviewRequest, PlanWeekFocus

TODAY = date.today()
URL = "/api/v1/plans/preview"
VALID: dict[str, Any] = {
    "today": TODAY.isoformat(),
    "focus": "run",
    "goal": "10k",
    "race_date": (TODAY + timedelta(weeks=19)).isoformat(),
    "available_days": ["tuesday", "thursday", "saturday", "sunday"],
    "long_run_day": "sunday",
    "gym": True,
    "runner_level": "intermediate",
    "weekly_volume": "10_25",
}


def rejected(**changes: Any) -> str:
    with pytest.raises(ValidationError) as error:
        PlanPreviewRequest.model_validate({**VALID, **changes})
    return str(error.value)


@pytest.fixture(scope="module")
def client() -> TestClient:
    # No database: the preview never opens a connection.
    return TestClient(create_app(Settings(app_env="production")))


def test_valid_answers_are_accepted_in_week_order() -> None:
    request = PlanPreviewRequest.model_validate(
        {**VALID, "available_days": ["sunday", "tuesday", "saturday", "thursday"]}
    )

    assert request.available_days == ["tuesday", "thursday", "saturday", "sunday"]
    assert request.safety_flags == []


@pytest.mark.parametrize(
    ("changes", "code"),
    [
        ({"note": "texto libre"}, "extra_forbidden"),
        ({"focus": "yoga"}, "enum"),
        ({"weekly_volume": "100"}, "enum"),
        ({"available_days": []}, "too_short"),
        ({"available_days": ["sunday", "sunday"]}, "WEEKDAYS_REPEATED"),
        ({"long_run_day": "monday"}, "LONG_RUN_DAY_NOT_OFFERED"),
        ({"long_run_day": None}, "LONG_RUN_DAY_REQUIRED"),
        ({"race_date": (TODAY - timedelta(days=1)).isoformat()}, "RACE_DATE_NOT_FUTURE"),
        ({"race_date": TODAY.isoformat()}, "RACE_DATE_NOT_FUTURE"),
        ({"race_date": (TODAY + timedelta(days=800)).isoformat()}, "RACE_DATE_TOO_FAR"),
        ({"focus": "health"}, "GOAL_NEEDS_RUN_FOCUS"),
        ({"focus": "muscle"}, "GOAL_NEEDS_RUN_FOCUS"),
        ({"goal": "general_fitness"}, "RACE_DATE_WITHOUT_RACE_GOAL"),
        ({"today": (TODAY - timedelta(days=5)).isoformat()}, "TODAY_OUT_OF_RANGE"),
        ({"safety_flags": ["NOT_A_FLAG"]}, "enum"),
        ({"safety_flags": ["VETO_Z4_Z5", "VETO_Z4_Z5"]}, "SAFETY_FLAGS_REPEATED"),
    ],
)
def test_invalid_answers_are_rejected(changes: dict[str, Any], code: str) -> None:
    assert code in rejected(**changes)


@pytest.mark.parametrize("focus", ["health", "muscle"])
def test_health_and_muscle_take_general_fitness_without_a_date(focus: str) -> None:
    request = PlanPreviewRequest.model_validate(
        {**VALID, "focus": focus, "goal": "general_fitness", "race_date": None}
    )

    assert request.goal == "general_fitness"


def test_flags_map_to_the_most_restrictive_decision() -> None:
    decision = decision_for_flags((SafetyFlag.COLD_START_SAFE, SafetyFlag.VETO_Z4_Z5))

    assert decision.max_allowed_zone == "Z1"
    assert not decision.allow_z4_z5
    assert not decision.medical_referral_advisory
    assert decision_for_flags((SafetyFlag.SEVERE_BIOMETRIC_ANOMALY,)).medical_referral_advisory
    assert decision_for_flags(()).max_allowed_zone == "Z5"


def test_the_endpoint_answers_without_a_database(client: TestClient) -> None:
    response = client.post(URL, json=VALID)

    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "no-store"
    plan = response.json()
    assert len(plan["weeks"]) == 4
    assert len(plan["days"]) == 7
    assert plan["days"][0]["day"] == TODAY.isoformat()
    assert plan["days"][0]["kind"] in {"rest", "easy_run", "strength"}
    assert plan["flags"] == {
        "short_notice": False,
        "few_days": False,
        "safety_adjusted_today": False,
    }


def test_a_p0_flag_makes_today_rest(client: TestClient) -> None:
    every_day = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
    body = {**VALID, "available_days": every_day, "safety_flags": ["SEVERE_BIOMETRIC_ANOMALY"]}

    plan = client.post(URL, json=body).json()

    today = plan["days"][0]
    assert today["kind"] == "rest"
    assert today["run_minutes"] == 0
    assert today["routine"] is None


def test_the_route_is_in_the_contract() -> None:
    schema = create_app(Settings(app_env="local")).openapi()

    assert schema["paths"][URL]["post"]["operationId"] == "previewPlan"


def test_the_week_focus_codes_match_the_domain() -> None:
    assert set(get_args(PlanWeekFocus.__value__)) == {focus.value for focus in WeekFocus}


def test_a_rule_the_domain_rejects_after_the_schema_is_a_422_with_its_code(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Defence in depth: the domain re-checks the answers and a ValueError never becomes a 500."""
    from app.api import plans

    def reject(*args: Any, **kwargs: Any) -> Any:
        raise ValueError("the long run day must be one of the available days")

    monkeypatch.setattr(plans, "build_cold_start_plan", reject)

    response = TestClient(create_app(Settings())).post(URL, json=VALID)

    assert response.status_code == 422
    assert response.json()["detail"] == "INVALID_PLAN_ANSWERS"
