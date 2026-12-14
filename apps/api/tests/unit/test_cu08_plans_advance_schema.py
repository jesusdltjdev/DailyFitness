"""CU-08 weekly advance contract: closed inputs, the CU table through the endpoint, no DB."""

from datetime import date, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.main import create_app
from app.schemas.plan_advance import MAX_WEEKLY_LOAD_AU, PlanAdvanceRequest

URL = "/api/v1/plans/advance"
MONDAY = date(2027, 1, 4)


def outline(*weeks: tuple[str, float]) -> list[dict[str, Any]]:
    return [
        {"start": (MONDAY + timedelta(weeks=i)).isoformat(), "kind": kind, "volume_factor": factor}
        for i, (kind, factor) in enumerate(weeks)
    ]


def finished(kind: str = "build", factor: float = 1.0, done: int = 4, streak: int = 1) -> dict:
    return {
        "kind": kind,
        "volume_factor": factor,
        "sessions_planned": 4,
        "sessions_done": done,
        "consecutive_build_weeks": streak,
    }


VALID: dict[str, Any] = {
    "goal": "half",
    "race_date": None,
    "runner_level": "intermediate",
    "acwr_status": "optimal",
    "finished": finished(),
    "outline": outline(("build", 1.05), ("build", 1.1), ("deload", 0.7), ("build", 1.0)),
    "weekly_load_au": [300.0] * 8,
}


@pytest.fixture(scope="module")
def client() -> TestClient:
    # No database: the advance never opens a connection.
    return TestClient(create_app(Settings(app_env="production")))


def advance(client: TestClient, **changes: Any) -> dict[str, Any]:
    response = client.post(URL, json={**VALID, **changes})
    assert response.status_code == 200, response.text
    return response.json()


def rejected(**changes: Any) -> str:
    with pytest.raises(ValidationError) as error:
        PlanAdvanceRequest.model_validate({**VALID, **changes})
    return str(error.value)


@pytest.mark.parametrize(
    ("changes", "code"),
    [
        ({"note": "texto libre"}, "extra_forbidden"),
        ({"acwr_status": "high"}, "literal_error"),
        ({"runner_level": "elite"}, "literal_error"),
        ({"outline": []}, "too_short"),
        ({"outline": outline(*[("build", 1.0)] * 5)}, "too_long"),
        ({"weekly_load_au": [100.0] * 13}, "too_long"),
        ({"weekly_load_au": [-1.0]}, "greater_than_equal"),
        ({"weekly_load_au": [MAX_WEEKLY_LOAD_AU + 1]}, "less_than_equal"),
        ({"finished": {**finished(), "sessions_done": -1}}, "greater_than_equal"),
        ({"finished": {**finished(), "extra": 1}}, "extra_forbidden"),
        ({"outline": [*outline(("build", 1.0)), *outline(("build", 1.0))]}, "NOT_CONSECUTIVE"),
        ({"race_date": "2027-06-01", "goal": "general_fitness"}, "RACE_DATE_WITHOUT_RACE_GOAL"),
    ],
)
def test_invalid_inputs_are_rejected(changes: dict[str, Any], code: str) -> None:
    assert code in rejected(**changes)


def test_a_normal_week_details_the_next_and_slides_the_outline(client: TestClient) -> None:
    plan = advance(client)

    assert plan["next_week"] == {
        "start": VALID["outline"][0]["start"],
        "kind": "build",
        "volume_factor": 1.05,
        "keep_intensity": False,
        "reasons": [],
    }
    assert plan["outline"][:3] == VALID["outline"][1:]
    assert len(plan["outline"]) == 4
    assert plan["history_weeks_used"] == 8


def test_after_three_load_weeks_the_next_is_a_deload(client: TestClient) -> None:
    plan = advance(client, finished=finished(factor=1.1, streak=3))

    assert plan["next_week"]["kind"] == "deload"
    assert plan["next_week"]["volume_factor"] == 0.7
    assert "deload_after_load_weeks" in plan["next_week"]["reasons"]


def test_two_weeks_before_the_race_the_taper_keeps_intensity(client: TestClient) -> None:
    race = MONDAY + timedelta(days=13)
    plan = advance(
        client,
        race_date=race.isoformat(),
        outline=outline(("taper", 0.6), ("taper", 0.4)),
    )

    week = plan["next_week"]
    assert (week["kind"], week["volume_factor"], week["keep_intensity"]) == ("taper", 0.6, True)
    assert week["reasons"] == ["taper_keeps_intensity"]
    # The race falls inside the outline: nothing new is appended after it.
    assert plan["outline"] == outline(("taper", 0.6), ("taper", 0.4))[1:]


@pytest.mark.parametrize(
    ("finished_week", "head", "expected"),
    [
        (finished(kind="deload", factor=0.7, streak=0), 1.0, 0.8),
        (finished(factor=0.9, streak=1), 1.05, 0.9),
        (finished(factor=1.0, streak=2), 1.1, 1.0),
    ],
)
def test_an_acwr_spike_gives_0_8_0_9_1_0(
    client: TestClient, finished_week: dict, head: float, expected: float
) -> None:
    plan = advance(
        client, acwr_status="spike", finished=finished_week, outline=outline(("build", head))
    )

    assert plan["next_week"]["volume_factor"] == expected
    assert "acwr_spike" in plan["next_week"]["reasons"]


def test_short_history_does_not_invent_a_baseline(client: TestClient) -> None:
    plan = advance(client, weekly_load_au=[0.0] * 9 + [250.0, 260.0, 270.0])

    assert plan["history_weeks_used"] == 3
    assert plan["next_week"]["volume_factor"] == 1.0
    assert "short_history" in plan["next_week"]["reasons"]


def test_an_unfulfilled_week_does_not_raise_the_load(client: TestClient) -> None:
    plan = advance(client, finished=finished(done=0))

    assert plan["next_week"]["volume_factor"] == 1.0
    assert "unfulfilled_week" in plan["next_week"]["reasons"]


def test_a_past_race_is_a_domain_422(client: TestClient) -> None:
    body = {**VALID, "race_date": (MONDAY - timedelta(days=1)).isoformat()}

    response = client.post(URL, json=body)

    assert response.status_code == 422
    assert response.json()["detail"] == "INVALID_PLAN_ADVANCE"


def test_the_same_input_gives_the_same_answer(client: TestClient) -> None:
    assert advance(client) == advance(client)


@pytest.mark.parametrize(
    ("load", "accepted"),
    [(0.0, True), (MAX_WEEKLY_LOAD_AU, True), (-0.1, False), (MAX_WEEKLY_LOAD_AU + 0.1, False)],
)
def test_weekly_load_bounds_match_the_published_schema(load: float, accepted: bool) -> None:
    items = PlanAdvanceRequest.model_json_schema()["properties"]["weekly_load_au"]["items"]
    assert (items["minimum"], items["maximum"]) == (0, MAX_WEEKLY_LOAD_AU)
    if accepted:
        PlanAdvanceRequest.model_validate({**VALID, "weekly_load_au": [load]})
    else:
        assert "than_equal" in rejected(weekly_load_au=[load])
