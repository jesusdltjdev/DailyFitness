"""CU-10 missed run contract: closed inputs, the CU table through the endpoint, no DB."""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.main import create_app
from app.schemas.plan_replacement import ReplaceMissedRequest

URL = "/api/v1/plans/replace-missed"
GYM = {"weekday": "wednesday", "kind": "strength", "minutes": 0.0}
WEEK: list[dict[str, Any]] = [
    {"weekday": "tuesday", "kind": "quality_run", "minutes": 45.0},
    GYM,
    {"weekday": "saturday", "kind": "easy_run", "minutes": 35.0},
    {"weekday": "sunday", "kind": "long_run", "minutes": 60.0},
]
VALID: dict[str, Any] = {
    "sessions": WEEK,
    "missed_day": "tuesday",
    "available_days": ["tuesday", "wednesday", "thursday", "saturday", "sunday"],
    "vetoed_days": [],
    "volume_cap_minutes": 200.0,
}


@pytest.fixture(scope="module")
def client() -> TestClient:
    # No database: the re-placement never opens a connection.
    return TestClient(create_app(Settings(app_env="production")))


def replace(client: TestClient, **changes: Any) -> dict[str, Any]:
    response = client.post(URL, json={**VALID, **changes})
    assert response.status_code == 200, response.text
    return response.json()


def rejected(**changes: Any) -> str:
    with pytest.raises(ValidationError) as error:
        ReplaceMissedRequest.model_validate({**VALID, **changes})
    return str(error.value)


@pytest.mark.parametrize(
    ("changes", "code"),
    [
        ({"note": "texto libre"}, "extra_forbidden"),
        ({"missed_day": "someday"}, "literal_error"),
        ({"sessions": [{**GYM, "kind": "yoga"}]}, "literal_error"),
        ({"sessions": [{**GYM, "minutes": -1}]}, "greater_than_equal"),
        ({"sessions": [{**GYM, "note": "x"}]}, "extra_forbidden"),
        ({"sessions": []}, "too_short"),
        ({"sessions": [*WEEK, {**GYM, "kind": "rest"}]}, "SESSION_DAYS_REPEATED"),
        ({"missed_day": "monday"}, "MISSED_DAY_HAS_NO_SESSION"),
        ({"available_days": ["friday", "friday"]}, "WEEKDAYS_REPEATED"),
        ({"vetoed_days": ["friday", "friday"]}, "WEEKDAYS_REPEATED"),
        ({"volume_cap_minutes": -10}, "greater_than_equal"),
    ],
)
def test_invalid_inputs_are_rejected(changes: dict[str, Any], code: str) -> None:
    assert code in rejected(**changes)


def test_a_missed_quality_run_moves_to_the_free_thursday(client: TestClient) -> None:
    result = replace(client)

    assert (result["action"], result["new_day"], result["reason"]) == ("moved", "thursday", None)
    assert result["missed"] == WEEK[0]
    assert {"weekday": "thursday", "kind": "quality_run", "minutes": 45.0} in result["sessions"]


def test_a_missed_sunday_long_run_is_dropped(client: TestClient) -> None:
    result = replace(client, missed_day="sunday")

    assert (result["action"], result["new_day"], result["reason"]) == (
        "dropped",
        None,
        "no_free_slot",
    )
    assert result["sessions"] == WEEK[:3]


def test_a_week_at_its_volume_cap_drops_the_missed_run(client: TestClient) -> None:
    result = replace(client, missed_day="saturday", volume_cap_minutes=120.0)

    assert (result["action"], result["reason"]) == ("dropped", "volume_cap")


def test_a_hard_run_is_never_placed_next_to_another_hard_run(client: TestClient) -> None:
    week = [WEEK[0], {"weekday": "friday", "kind": "long_run", "minutes": 60.0}]

    result = replace(client, sessions=week, available_days=["tuesday", "thursday", "friday"])

    assert (result["action"], result["reason"]) == ("dropped", "hard_spacing")


def test_a_vetoed_day_is_skipped(client: TestClient) -> None:
    result = replace(client, vetoed_days=["thursday"], available_days=["tuesday", "thursday"])

    assert (result["action"], result["reason"]) == ("dropped", "safety_veto")


def test_the_gym_session_never_changes(client: TestClient) -> None:
    for missed_day in ("tuesday", "saturday", "sunday"):
        assert GYM in replace(client, missed_day=missed_day)["sessions"]


def test_a_missed_gym_day_is_a_domain_422(client: TestClient) -> None:
    response = client.post(URL, json={**VALID, "missed_day": "wednesday"})

    assert response.status_code == 422
    assert response.json()["detail"] == "INVALID_MISSED_SESSION"


def test_the_same_input_gives_the_same_answer(client: TestClient) -> None:
    assert replace(client) == replace(client)
