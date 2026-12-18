"""Perfil rules that never reach the database: what an edit may or may not store."""

from dataclasses import replace

import pytest

from app.services.profile import ProfileRuleError, check_goal
from tests.unit.test_dashboard_service import history

STORED = history([0])


def test_a_goal_that_the_stored_profile_allows_is_accepted() -> None:
    check_goal(STORED, -300)


@pytest.mark.parametrize(
    ("stored", "goal_delta_kcal", "code"),
    [
        # Case: protein above the limit of a non-deficit goal (2.2 g/kg) -> its own code.
        ({"protein_g_per_kg": 2.4}, 200, "PROTEIN_ABOVE_GOAL_LIMIT"),
        # Case: a stored value the nutrition engine rejects -> reported as a rule, never a 500.
        ({"neat_factor": 2.0}, -300, "ENERGY_TARGET_TOO_LOW"),
        ({"protein_g_per_kg": 1.5}, -300, "ENERGY_TARGET_TOO_LOW"),
    ],
)
def test_a_goal_that_breaks_a_rule_is_refused_with_its_code(
    stored: dict[str, float], goal_delta_kcal: int, code: str
) -> None:
    athlete = replace(STORED, user=replace(STORED.user, **stored))

    with pytest.raises(ProfileRuleError, match=f"^{code}$"):
        check_goal(athlete, goal_delta_kcal)
