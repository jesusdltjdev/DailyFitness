"""Readiness on a real database (audit doc 12): `/ready` pings it, `/health` never does."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from tests.integration.test_personal_profile_privacy import OWNER_URL, app_role_url

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(create_app(Settings(database_url=app_role_url()))) as client:
        yield client


def test_ready_pings_the_database(client: TestClient) -> None:
    response = client.get("/ready")

    assert (response.status_code, response.json()) == (
        200,
        {"status": "ready", "live_demo": "off"},
    )
    assert response.headers["cache-control"] == "no-store"
