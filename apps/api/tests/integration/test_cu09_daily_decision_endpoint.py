"""CU-09: the stateless daily decision over a seeded database, as the production app (A5)."""

import json
from collections.abc import Iterator
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient

from tests.integration.test_cu01_demo_metrics import OWNER_URL, SEED, client_for
from tests.integration.test_cu07_plans_preview import RULE_FILE, row_versions
from tests.unit.test_cu09_daily_decision_schema import VALID

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

URL = "/api/v1/daily/decision"


@pytest.fixture(scope="module", autouse=True)
def seeded() -> None:
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with client_for(app_env="production") as test_client:
        yield test_client


EASY_RUN = {"alternative": "easy_run_z2", "duration_min": 40, "effort": "moderate"}
VALID_CHANGES: list[dict[str, Any]] = [
    {},
    {"decision": "decline", **EASY_RUN},
    {"decision": "decline", "alternative": "full_gym", "duration_min": 60, "effort": "maximal"},
    {"safety_flags": [], "decision": "decline"},
    {"safety_flags": ["VETO_Z4_Z5"]},
]
INVALID_CHANGES: list[dict[str, Any]] = [
    {"user_id": "demo-optimo"},
    {"note": "me dolía la rodilla"},
    {"decision": "keep_plan"},
    {"decision": "decline", **EASY_RUN, "duration_min": 130},
    {"decision": "decline", "alternative": "walk"},
]


def test_valid_inputs_answer_and_write_nothing(client: TestClient) -> None:
    before = row_versions()

    answers = [client.post(URL, json={**VALID, **changes}) for changes in VALID_CHANGES]

    assert [response.status_code for response in answers] == [200] * len(VALID_CHANGES)
    assert row_versions() == before


def test_the_same_input_gives_the_same_answer(client: TestClient) -> None:
    first, second = (client.post(URL, json=VALID) for _ in range(2))

    assert first.json() == second.json()


@pytest.mark.parametrize("changes", INVALID_CHANGES)
def test_free_text_and_out_of_range_values_are_rejected(
    client: TestClient, changes: dict[str, Any]
) -> None:
    before = row_versions()

    assert client.post(URL, json={**VALID, **changes}).status_code == 422
    assert row_versions() == before


def test_public_traffic_falls_under_the_rate_limit_rule() -> None:
    """ADR-006: the Vercel WAF answers 429 above 120 calls per minute per IP on /api/."""
    rule = json.loads(RULE_FILE.read_text(encoding="utf-8"))["value"]
    [group] = rule["conditionGroup"]
    [condition] = group["conditions"]

    assert URL.startswith(condition["value"])
