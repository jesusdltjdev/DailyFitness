"""Runner level from Perfil, against PostgreSQL as the runtime role (user decision 2026-12-07)."""

from collections.abc import Iterator

import psycopg
import pytest
from fastapi.testclient import TestClient

from tests.integration.test_cu01_demo_metrics import SEED, client_for
from tests.integration.test_rf03_garmin_sync import (
    OWNER_URL,
    PERSONAL,
    client,  # noqa: F401  (fixture)
    fake,  # noqa: F401  (fixture)
    owner_query,
    seeded,  # noqa: F401  (fixture)
)

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")


def url(user_id: str = PERSONAL) -> str:
    return f"/api/v1/users/{user_id}/runner-level"


def stored(user_id: str = PERSONAL) -> object:
    [(level,)] = owner_query("SELECT runner_level FROM users WHERE user_id = %s", user_id)
    return level


@pytest.fixture(autouse=True)
def unset() -> Iterator[None]:
    """Test database only: back to "not set" around every test."""
    owner_query("UPDATE users SET runner_level = NULL WHERE user_id = %s", PERSONAL)
    yield
    owner_query("UPDATE users SET runner_level = NULL WHERE user_id = %s", PERSONAL)


def profile_level(client: TestClient, user_id: str = PERSONAL) -> str:  # noqa: F811
    response = client.get(f"/api/v1/users/{user_id}/profile")
    assert response.status_code == 200, response.text
    return response.json()["runner_level"]


def test_an_unset_level_reads_as_experienced(client: TestClient) -> None:  # noqa: F811
    assert stored() is None
    assert profile_level(client) == "experienced"


@pytest.mark.parametrize("level", ["beginner", "experienced"])
def test_the_personal_profile_saves_either_level(
    client: TestClient,  # noqa: F811
    level: str,
) -> None:
    response = client.put(url(), json={"runner_level": level})

    assert response.status_code == 204, response.text
    assert stored() == level
    assert profile_level(client) == level


def test_a_demo_profile_is_read_only(client: TestClient) -> None:  # noqa: F811
    response = client.put(url("demo-optimo"), json={"runner_level": "beginner"})

    assert (response.status_code, response.json()["detail"]) == (403, "DEMO_READ_ONLY")
    assert stored("demo-optimo") is None
    assert profile_level(client, "demo-optimo") == "experienced"


@pytest.mark.parametrize(
    "body",
    [{"runner_level": "intermediate"}, {"runner_level": "beginner", "note": "x"}, {}],
)
def test_only_the_closed_choice_is_accepted(
    client: TestClient,  # noqa: F811
    body: dict[str, object],
) -> None:
    assert client.put(url(), json=body).status_code == 422
    assert stored() is None


def test_a_hidden_personal_profile_is_not_found() -> None:
    with client_for(app_env="production") as hidden:
        response = hidden.put(url(), json={"runner_level": "beginner"})

    assert response.status_code == 404
    assert stored() is None


def test_garmin_sync_and_seeds_keep_the_chosen_level(client: TestClient) -> None:  # noqa: F811
    assert client.put(url(), json={"runner_level": "beginner"}).status_code == 204

    assert client.post("/api/v1/garmin/sync", json={}).status_code == 200
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))

    assert stored() == "beginner"


def test_the_database_rejects_a_level_outside_the_choice() -> None:
    with pytest.raises(psycopg.errors.CheckViolation):
        owner_query("UPDATE users SET runner_level = 'pro' WHERE user_id = %s", PERSONAL)
