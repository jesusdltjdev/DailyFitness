"""CU-09 daily decision contract: closed options, the CU table through the endpoint, no DB."""

from typing import Any, get_args

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.agent.contracts import PlannedSessionKind
from app.config import Settings
from app.domain.plan_rules import PLAN_KINDS
from app.main import create_app
from app.schemas.daily_decision import DailyDecisionRequest

URL = "/api/v1/daily/decision"
# MODULATE_TO_Z2 caps today at Z2: the planned quality run is out (the CU-09 «veto»).
VETO = ["MODULATE_TO_Z2"]
VALID: dict[str, Any] = {"saved_kind": "quality_run", "safety_flags": VETO, "decision": "accept"}
EASY_RUN = {"alternative": "easy_run_z2", "duration_min": 40, "effort": "moderate"}


@pytest.fixture(scope="module")
def client() -> TestClient:
    # No database: the decision never opens a connection.
    return TestClient(create_app(Settings(app_env="production")))


def decide(client: TestClient, **changes: Any) -> dict[str, Any]:
    response = client.post(URL, json={**VALID, **changes})
    assert response.status_code == 200, response.text
    return response.json()


def rejected(**changes: Any) -> str:
    with pytest.raises(ValidationError) as error:
        DailyDecisionRequest.model_validate({**VALID, **changes})
    return str(error.value)


def test_the_session_kinds_are_the_plan_kinds() -> None:
    assert set(get_args(PlannedSessionKind.__value__)) == PLAN_KINDS


@pytest.mark.parametrize(
    ("changes", "code"),
    [
        ({"note": "me dolía la rodilla"}, "extra_forbidden"),
        ({"decision": "keep_plan"}, "enum"),
        ({"decision": "decline", **EASY_RUN, "duration_min": 130}, "less_than_equal"),
        ({"decision": "decline", **EASY_RUN, "duration_min": 37}, "multiple_of"),
        ({"decision": "decline", **EASY_RUN, "duration_min": -5}, "greater_than_equal"),
        ({"decision": "decline", **EASY_RUN, "effort": "extreme"}, "enum"),
        ({"decision": "decline", **EASY_RUN, "alternative": "swim"}, "enum"),
        ({"decision": "decline", "alternative": "walk"}, "ALTERNATIVE_INCOMPLETE"),
        ({"decision": "decline", "duration_min": 30}, "ALTERNATIVE_INCOMPLETE"),
        ({**EASY_RUN}, "ACCEPT_TAKES_NO_ALTERNATIVE"),
        ({"saved_kind": "yoga"}, "literal_error"),
        ({"safety_flags": ["VETO_Z4_Z5", "VETO_Z4_Z5"]}, "SAFETY_FLAGS_REPEATED"),
    ],
)
def test_invalid_inputs_are_rejected(changes: dict[str, Any], code: str) -> None:
    assert code in rejected(**changes)


def test_accepting_under_a_veto_lowers_the_day_and_keeps_the_plan(client: TestClient) -> None:
    assert decide(client) == {
        "saved_kind": "quality_run",
        "proposed_kind": "easy_run",
        "adjusted_by_safety": True,
        "against_recommendation": False,
        "log": None,
        "stored_plan_changed": False,
    }


def test_a_p0_flag_proposes_rest(client: TestClient) -> None:
    day = decide(client, safety_flags=["VETO_Z4_Z5"])

    assert (day["proposed_kind"], day["adjusted_by_safety"]) == ("rest", True)


def test_declining_under_a_veto_logs_and_never_raises_the_proposal(client: TestClient) -> None:
    day = decide(client, decision="decline", **EASY_RUN)

    assert day["proposed_kind"] == "easy_run"
    assert day["log"] == {**EASY_RUN, "against_recommendation": False}
    assert day["against_recommendation"] is False


def test_full_gym_against_the_veto_is_flagged_and_the_proposal_stays(client: TestClient) -> None:
    gym = {"alternative": "full_gym", "duration_min": 60, "effort": "demanding"}

    day = decide(client, decision="decline", **gym)

    assert day["against_recommendation"] is True
    assert day["log"] == {**gym, "against_recommendation": True}
    assert day["proposed_kind"] == decide(client)["proposed_kind"]
    assert day["stored_plan_changed"] is False


def test_declining_without_a_veto_keeps_the_plan(client: TestClient) -> None:
    day = decide(client, safety_flags=[], decision="decline")

    assert (day["proposed_kind"], day["adjusted_by_safety"], day["log"]) == (
        "quality_run",
        False,
        None,
    )


@pytest.mark.parametrize(
    "changes",
    [
        {"decision": "keep_plan"},
        {"decision": "decline", **EASY_RUN, "duration_min": 130},
        {"comment": "texto libre"},
    ],
)
def test_the_endpoint_answers_422(client: TestClient, changes: dict[str, Any]) -> None:
    assert client.post(URL, json={**VALID, **changes}).status_code == 422


def test_the_same_input_gives_the_same_answer(client: TestClient) -> None:
    body = {"decision": "decline", **EASY_RUN}
    assert decide(client, **body) == decide(client, **body)
