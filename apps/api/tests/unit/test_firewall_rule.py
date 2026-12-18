"""The prepared Vercel rate-limit rule (audit doc 12) fits the Hobby plan and our routes."""

import json
from pathlib import Path

from app.config import Settings
from app.main import create_app

RULE_FILE = Path(__file__).resolve().parents[2] / "firewall" / "api-rate-limit.json"
RULE = json.loads(RULE_FILE.read_text(encoding="utf-8"))["value"]


def test_the_rule_stays_within_the_hobby_plan() -> None:
    mitigate = RULE["action"]["mitigate"]
    limit = mitigate["rateLimit"]

    assert mitigate["action"] == "rate_limit"
    assert "actionDuration" not in mitigate  # persistent actions need a paid plan
    assert limit["algo"] == "fixed_window"
    assert limit["keys"] == ["ip"]
    assert 10 <= limit["window"] <= 600
    assert limit["action"] == "rate_limit"  # answers 429


def test_the_rule_covers_every_route_including_the_health_check() -> None:
    [group] = RULE["conditionGroup"]
    [condition] = group["conditions"]
    assert (condition["type"], condition["op"]) == ("path", "pre")

    paths = create_app(Settings(app_env="local", enable_personal_profile=True)).openapi()["paths"]
    uncovered = [path for path in paths if not path.startswith(condition["value"])]

    assert uncovered == []  # audit A-6: /health and /ready are rate-limited too
