"""The deterministic fallback is served without a second check, so it must always pass
`check_draft` itself. Grid over plan kinds, levels, run caps and safety decisions.

Case | Input | Expected
every plan kind x level x run cap x flag set | fallback_draft(...) | check_draft(...) == []
beginner double day, cap 22 min, MODULATE_TO_Z2 | fallback easy run | run <= 22 min
"""

from dataclasses import replace
from itertools import combinations

import pytest

from app.agent.contracts import PlannedSession
from app.agent.output_guardrails import check_draft
from app.agent.session_plans import content_seconds, fallback_draft
from app.domain.athlete_level import SessionProfile
from app.domain.models import SafetyFlag
from app.domain.safety_guardrails import decision_for_flags
from tests.evals.profiles import EVAL_CASES

CONTEXT = EVAL_CASES[0].context
KINDS = (
    "rest",
    "easy_run",
    "quality_run",
    "interval_run",
    "long_run",
    "strength",
    "double_run_strength",
)
# The run cap is 110 % of the longest run of the last 30 days, in whole minutes.
PROFILES = (
    SessionProfile(),
    SessionProfile(max_run_min=33.0),
    SessionProfile(running="intermediate", strength="intermediate", max_run_min=27.0),
    SessionProfile(running="beginner", strength="beginner", max_run_min=22.0, quality_dose=1),
    SessionProfile(running="beginner", walk_run=True, strength_starter=True, max_run_min=11.0),
    SessionProfile(running_return=True, strength_return=True, strength_starter=True),
)
FLAG_SETS = [combo for size in range(3) for combo in combinations(tuple(SafetyFlag), size)]


@pytest.mark.parametrize("kind", KINDS)
@pytest.mark.parametrize("profile", PROFILES, ids=lambda p: f"{p.running}-{p.max_run_min}")
def test_fallback_always_passes_check_draft(kind: str, profile: SessionProfile) -> None:
    failures = []
    for minutes in (0.0, 20.0, 45.0):
        if kind == "rest" and minutes:
            continue
        for variant in ("planned_workout", "total_rest"):
            planned = PlannedSession(kind, minutes, profile)  # type: ignore[arg-type]
            context = replace(CONTEXT, planned=planned, plan_variant=variant)
            for flags in FLAG_SETS:
                safety = decision_for_flags(flags)
                draft = fallback_draft(context, safety, ["doc/a"])
                if violations := check_draft(draft, context, safety):
                    failures.append((minutes, variant, [f.value for f in flags], violations))
    assert failures == []


def test_double_day_easy_run_swap_keeps_the_run_cap() -> None:
    profile = SessionProfile(running="beginner", strength="beginner", max_run_min=22.0)
    context = replace(CONTEXT, planned=PlannedSession("double_run_strength", 20.0, profile))
    safety = decision_for_flags((SafetyFlag.MODULATE_TO_Z2,))

    draft = fallback_draft(context, safety, ["doc/a"])

    assert draft.session_kind == "easy_run"
    assert content_seconds(draft, None) <= 22 * 60
