"""Cache and CORS headers on real reads of the seeded database (audit doc 12)."""

from collections.abc import Iterator

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.caching import DEMO_CACHE_CONTROL, NO_STORE
from app.config import Settings
from app.main import create_app
from tests.integration.test_personal_profile_privacy import OWNER_URL, SEEDS, app_role_url

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

ORIGIN = "https://web.test"
DEMO = "demo-optimo"


@pytest.fixture(scope="module", autouse=True)
def seeded() -> None:
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        for seed in SEEDS:
            connection.execute(seed.read_text(encoding="utf-8"))


def client_with(**settings: object) -> Iterator[TestClient]:
    app = create_app(Settings(database_url=app_role_url(), cors_allowed_origins=ORIGIN, **settings))
    with TestClient(app) as client:
        yield client


@pytest.fixture(scope="module")
def deployed() -> Iterator[TestClient]:
    yield from client_with(app_env="production")


@pytest.fixture(scope="module")
def personal() -> Iterator[TestClient]:
    yield from client_with(app_env="local", enable_personal_profile=True)


def demo_reads(client: TestClient) -> list[str]:
    """The profile list and every GET under a profile, taken from the app's own schema."""
    run_id = client.get(f"/api/v1/users/{DEMO}/runs").json()["runs"][0]["run_id"]
    routine_id = client.get(f"/api/v1/users/{DEMO}/routines").json()["routines"][0]["routine_id"]
    schema = create_app(Settings(app_env="local")).openapi()
    urls = [
        path.replace("{user_id}", DEMO)
        .replace("{run_id}", run_id)
        .replace("{routine_id}", routine_id)
        for path, operations in schema["paths"].items()
        if "get" in operations and path.startswith("/api/v1/users")
    ]
    assert len(urls) >= 12
    return urls


@pytest.mark.parametrize(
    ("origin", "allowed"), [(None, None), (ORIGIN, ORIGIN), ("https://evil.test", None)]
)
def test_demo_reads_are_cacheable_and_vary_by_origin(
    deployed: TestClient, origin: str | None, allowed: str | None
) -> None:
    for url in demo_reads(deployed):
        response = deployed.get(url, headers={"Origin": origin} if origin else {})

        assert response.status_code == 200, url
        assert response.headers["cache-control"] == DEMO_CACHE_CONTROL, url
        # Also without an Origin: otherwise the CDN would serve that copy to the web app.
        assert "Origin" in response.headers["vary"].split(", "), url
        assert response.headers.get("access-control-allow-origin") == allowed, url


def test_missing_profiles_are_not_cached(deployed: TestClient) -> None:
    response = deployed.get("/api/v1/users/demo-nobody/dashboard")

    assert response.status_code == 404
    assert response.headers["cache-control"] == NO_STORE


def test_posts_are_not_cached(deployed: TestClient) -> None:
    summary = deployed.post(
        f"/api/v1/users/{DEMO}/strength-summary",
        json={"sets": [{"exercise_id": "bench_press", "weight_kg": 60.0, "reps": 8}]},
    )

    assert summary.status_code == 200
    assert summary.headers["cache-control"] == NO_STORE


def test_nothing_is_cached_where_the_personal_profile_exists(personal: TestClient) -> None:
    for url in ("/api/v1/users", "/api/v1/users/personal-garmin/runs", *demo_reads(personal)):
        response = personal.get(url)

        assert response.headers["cache-control"] == NO_STORE, url
