"""Training goal inputs (ADR-012, CU-06): closed choices and the rules between them."""

from datetime import date, timedelta
from typing import Any

import pytest
from pydantic import ValidationError

from app.schemas.training_goal import TrainingGoal, TrainingGoalRequest

RACE = date.today() + timedelta(days=120)
VALID: dict[str, Any] = {
    "goal": "10k",
    "race_date": RACE,
    "weekdays": ["tuesday", "thursday", "saturday", "sunday"],
    "long_run_day": "sunday",
    "gym": True,
}


def rejected(**changes: Any) -> str:
    with pytest.raises(ValidationError) as error:
        TrainingGoalRequest.model_validate({**VALID, **changes})
    return str(error.value)


def test_a_full_goal_is_accepted_as_given() -> None:
    goal = TrainingGoalRequest.model_validate(VALID)

    assert goal.model_dump() == VALID


def test_weekdays_are_kept_in_week_order() -> None:
    goal = TrainingGoalRequest.model_validate({**VALID, "weekdays": ["sunday", "tuesday"]})

    assert goal.weekdays == ["tuesday", "sunday"]


@pytest.mark.parametrize("goal", ["5k", "10k", "half", "marathon", "hyrox"])
def test_every_race_goal_takes_a_date(goal: str) -> None:
    assert TrainingGoalRequest.model_validate({**VALID, "goal": goal}).race_date == RACE


def test_health_and_muscle_use_general_fitness_without_a_date_or_long_run() -> None:
    goal = TrainingGoalRequest.model_validate(
        {**VALID, "goal": "general_fitness", "race_date": None, "long_run_day": None}
    )

    assert (goal.goal, goal.race_date, goal.long_run_day) == ("general_fitness", None, None)


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"goal": "sub 50"}, "goal"),
        ({"goal": "hybrid"}, "goal"),
        ({"goal": "general_fitness"}, "RACE_DATE_WITHOUT_RACE_GOAL"),
        ({"long_run_day": "monday", "weekdays": ["tuesday", "sunday"]}, "LONG_RUN_DAY_NOT_OFFERED"),
        ({"long_run_day": "funday"}, "long_run_day"),
        ({"race_date": date(2026, 12, 1)}, "RACE_DATE_NOT_FUTURE"),
        ({"race_date": date.today()}, "RACE_DATE_NOT_FUTURE"),
        ({"weekdays": []}, "weekdays"),
        ({"weekdays": ["tuesday", "tuesday"]}, "WEEKDAYS_REPEATED"),
        ({"weekdays": ["someday"]}, "weekdays"),
        ({"gym": None}, "gym"),
        ({"notes": "free text"}, "notes"),
    ],
)
def test_anything_outside_the_rules_is_rejected(changes: dict[str, Any], message: str) -> None:
    assert message in rejected(**changes)


def test_a_stored_race_date_that_has_passed_still_reads() -> None:
    goal = TrainingGoal.model_validate({**VALID, "race_date": date(2020, 1, 1)})

    assert goal.race_date == date(2020, 1, 1)
