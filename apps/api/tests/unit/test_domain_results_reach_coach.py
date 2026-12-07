"""Every domain result listed in docs/core/10-STRUCTURED_TRAINING_PLAN.md section 9 reaches
the model. The test reads the paths from the doc, so the table and the payload stay in step."""

import json
import re
from dataclasses import replace
from pathlib import Path
from typing import Any

from app.agent.coach import build_user_prompt
from app.domain.models import GroupStrengthProgression, MuscleGroup, RunningEfficiencyResult
from tests.evals.profiles import EVAL_CASES
from tests.unit.test_coach_agent import chunk, safety

DOC = Path(__file__).resolve().parents[4] / "docs/core/10-STRUCTURED_TRAINING_PLAN.md"
SECTION = re.compile(r"^## 9\..*?(?=^## |\Z)", re.MULTILINE | re.DOTALL)
PATH = re.compile(
    r"`((?:metrics|heart_rate_zones|strength|nutrition_targets|safety_decision)\.[a-z0-9_.]+)`"
)


def listed_paths() -> list[str]:
    section = SECTION.search(DOC.read_text(encoding="utf-8"))
    assert section, "section 9 is missing from the doc"
    rows = [line for line in section.group(0).splitlines() if line.startswith("| ")]
    return [path for row in rows for path in PATH.findall(row.split("|")[3])]


def resolve(payload: dict[str, Any], path: str) -> Any:
    value: Any = payload
    for key in path.split("."):
        assert isinstance(value, dict) and key in value, path
        value = value[key]
    return value


def test_every_listed_domain_result_reaches_the_coach() -> None:
    context = replace(
        EVAL_CASES[0].context,
        running_eff=RunningEfficiencyResult(200.0, 1.4, 1.42, 1.38, 2.8, "optimal"),
        strength=(GroupStrengthProgression(MuscleGroup.PIERNA, 3.5, 6.0, 2400.0, 2),),
        e1rm_kg={"back_squat": 120.0},
        run_speed_m_per_min=190.0,
        fitness_score=78.0,
    )
    payload = json.loads(build_user_prompt(context, safety(), [chunk("c1")]))
    paths = listed_paths()

    assert len(paths) >= 40
    for path in paths:
        assert resolve(payload, path) is not None, path
