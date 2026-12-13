"""CU-07: the stateless plan preview over a seeded database, as the production app (A5)."""

import json
from collections.abc import Iterator
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient

from tests.integration.test_cu01_demo_metrics import OWNER_URL, SEED, client_for

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

URL = "/api/v1/plans/preview"
RULE_FILE = Path(__file__).resolve().parents[2] / "firewall" / "api-rate-limit.json"
TODAY = date.today()
ANSWERS: dict[str, Any] = {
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


@pytest.fixture(scope="module", autouse=True)
def seeded() -> None:
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with client_for(app_env="production") as test_client:
        yield test_client


def row_versions() -> dict[str, object]:
    """Row count and xmin sum of every public table: any insert, update or delete changes it."""
    with psycopg.connect(OWNER_URL) as connection:
        tables = [
            row[0]
            for row in connection.execute(
                "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
            )
        ]
        return {
            table: connection.execute(
                f'SELECT count(*), sum(xmin::text::bigint) FROM "{table}"'
            ).fetchone()
            for table in tables
        }


@pytest.mark.parametrize(
    "changes",
    [
        {},
        {"race_date": None, "goal": "half"},
        {"focus": "health", "goal": "general_fitness", "race_date": None, "long_run_day": None},
        {"focus": "muscle", "goal": "general_fitness", "race_date": None, "long_run_day": None},
        {"focus": "hybrid", "goal": "hyrox", "runner_level": "beginner", "gym": False},
    ],
)
def test_valid_answers_give_a_plan_and_write_nothing(
    client: TestClient, changes: dict[str, Any]
) -> None:
    before = row_versions()

    response = client.post(URL, json={**ANSWERS, **changes})

    assert response.status_code == 200, response.text
    plan = response.json()
    assert len(plan["days"]) == 7
    assert 1 <= len(plan["weeks"]) <= 4
    assert row_versions() == before


@pytest.mark.parametrize(
    "changes",
    [
        {"user_id": "demo-optimo"},
        {"note": "quiero correr más"},
        {"long_run_day": "monday"},
        {"race_date": (TODAY - timedelta(days=1)).isoformat()},
        {"focus": "health"},
        {"focus": "muscle", "race_date": None, "long_run_day": None},
    ],
)
def test_extra_fields_and_invalid_combos_are_rejected(
    client: TestClient, changes: dict[str, Any]
) -> None:
    assert client.post(URL, json={**ANSWERS, **changes}).status_code == 422


def test_a_marathon_in_ten_weeks_is_short_notice_and_capped(client: TestClient) -> None:
    body = {**ANSWERS, "goal": "marathon", "race_date": (TODAY + timedelta(weeks=10)).isoformat()}

    plan = client.post(URL, json=body).json()

    assert plan["flags"]["short_notice"] is True
    assert all(week["volume_factor"] <= 1.1 for week in plan["weeks"])


def test_a_far_race_is_not_short_notice(client: TestClient) -> None:
    plan = client.post(URL, json=ANSWERS).json()

    assert plan["flags"]["short_notice"] is False
    assert plan["block_count"] == 5


def test_two_days_raise_few_days(client: TestClient) -> None:
    body = {**ANSWERS, "available_days": ["saturday", "sunday"], "gym": False}

    plan = client.post(URL, json=body).json()

    assert plan["flags"]["few_days"] is True
    run_days = {day["weekday"] for day in plan["days"] if day["kind"] != "rest"}
    assert run_days <= {"saturday", "sunday"}
    assert all(day["kind"] != "strength" for day in plan["days"])


def test_public_traffic_falls_under_the_rate_limit_rule() -> None:
    """ADR-006: the Vercel WAF answers 429 above 120 calls per minute per IP on /api/."""
    rule = json.loads(RULE_FILE.read_text(encoding="utf-8"))["value"]
    [group] = rule["conditionGroup"]
    [condition] = group["conditions"]

    assert URL.startswith(condition["value"])
    assert rule["action"]["mitigate"]["rateLimit"]["action"] == "rate_limit"
