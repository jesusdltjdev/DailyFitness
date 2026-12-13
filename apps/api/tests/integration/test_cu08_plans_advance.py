"""CU-08: the stateless weekly advance over a seeded database, as the production app (A5)."""

import json
from collections.abc import Iterator
from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient

from tests.integration.test_cu01_demo_metrics import OWNER_URL, SEED, client_for
from tests.integration.test_cu07_plans_preview import RULE_FILE, row_versions
from tests.unit.test_cu08_plans_advance_schema import VALID

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

URL = "/api/v1/plans/advance"


@pytest.fixture(scope="module", autouse=True)
def seeded() -> None:
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with client_for(app_env="production") as test_client:
        yield test_client


VALID_CHANGES: list[dict[str, Any]] = [
    {},
    {"acwr_status": "spike"},
    {"finished": {**VALID["finished"], "consecutive_build_weeks": 3}},
    {"finished": {**VALID["finished"], "sessions_done": 0}},
    {"weekly_load_au": [0.0, 250.0, 260.0]},
]
INVALID_CHANGES: list[dict[str, Any]] = [
    {"user_id": "demo-optimo"},
    {"note": "quiero correr más"},
    {"acwr_status": "very_high"},
    {"weekly_load_au": [-5.0]},
    {"race_date": "2020-01-01"},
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
