"""CU-05: stateless recalculation over the demo seed, as the least-privilege role."""

from collections.abc import Iterator

import psycopg
import pytest
from fastapi.testclient import TestClient

from tests.integration.test_cu01_demo_metrics import OWNER_URL, SEED, client_for, dashboard

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

URL = "/api/v1/nutrition/recalculate"
TABLES = ("users", "daily_biometrics", "workouts", "daily_nutrition_logs", "daily_prescriptions")


@pytest.fixture(scope="module", autouse=True)
def seeded() -> None:
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with client_for(app_env="production") as test_client:
        yield test_client


def row_versions() -> list[object]:
    """Any insert, update or delete changes this."""
    with psycopg.connect(OWNER_URL) as connection:
        return [
            connection.execute(f"SELECT count(*), sum(xmin::text::bigint) FROM {table}").fetchone()
            for table in TABLES
        ]


@pytest.mark.parametrize("user_id", ["demo-optimo", "demo-doble"])
def test_rest_removes_training_fuel_and_restore_brings_it_back(
    client: TestClient, user_id: str
) -> None:
    before = row_versions()
    budget = dashboard(client, user_id)["nutrition"]
    results = {
        variant: client.post(URL, json={"user_id": user_id, "plan_variant": variant}).json()
        for variant in ("total_rest", "planned_workout")
    }

    assert results["total_rest"]["nutrition"] == budget["rest"]
    assert results["planned_workout"]["nutrition"] == budget["planned"]
    assert budget["rest"]["kcal_today"] < budget["planned"]["kcal_today"]
    assert budget["rest"]["carbs_g"] < budget["planned"]["carbs_g"]
    assert row_versions() == before


@pytest.mark.parametrize(
    ("payload", "status"),
    [
        ({"user_id": "demo-optimo", "plan_variant": "total_rest", "note": "texto"}, 422),
        ({"user_id": "demo-optimo", "plan_variant": "other"}, 422),
        ({"user_id": "demo-optimo"}, 422),
        ({"user_id": "personal-garmin", "plan_variant": "total_rest"}, 404),
    ],
)
def test_only_closed_inputs_and_visible_profiles(
    client: TestClient, payload: dict[str, str], status: int
) -> None:
    assert client.post(URL, json=payload).status_code == status
