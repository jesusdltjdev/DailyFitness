"""Which responses the CDN may keep (audit doc 12). No database needed."""

import pytest
from fastapi.testclient import TestClient

from app.caching import DEMO_CACHE_CONTROL, NO_STORE, cache_control
from app.config import Settings
from app.main import create_app

DEMO_DASHBOARD = "/api/v1/users/demo-optimo/dashboard"


def decide(
    method: str = "GET", path: str = DEMO_DASHBOARD, status: int = 200, personal: bool = False
) -> str:
    return cache_control(method=method, path=path, status=status, personal_profile_enabled=personal)


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/users",
        DEMO_DASHBOARD,
        "/api/v1/users/demo-fatiga/prescription",
        "/api/v1/users/demo-doble/runs/00000000-0000-4000-8000-000000000000",
    ],
)
def test_successful_demo_reads_are_cached_for_a_few_minutes(path: str) -> None:
    assert decide(path=path) == DEMO_CACHE_CONTROL


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/users/personal-garmin/dashboard",
        "/api/v1/users/nobody-demo-/dashboard",
        "/api/v1/usersdemo-optimo/dashboard",
        "/api/v1/exercises",
        "/health",
    ],
)
def test_other_paths_are_never_cached(path: str) -> None:
    assert decide(path=path) == NO_STORE


@pytest.mark.parametrize("status", [204, 307, 403, 404, 422, 500, 503])
def test_only_a_200_is_cached(status: int) -> None:
    assert decide(status=status) == NO_STORE


@pytest.mark.parametrize("method", ["POST", "PUT", "HEAD", "OPTIONS"])
def test_only_get_is_cached(method: str) -> None:
    assert decide(method=method) == NO_STORE


def test_nothing_is_cached_once_the_personal_profile_is_on() -> None:
    assert decide(personal=True) == NO_STORE
    assert decide(path="/api/v1/users", personal=True) == NO_STORE


def test_error_responses_leave_the_app_as_no_store() -> None:
    with TestClient(create_app(Settings(app_env="production"))) as client:
        unavailable = client.get(DEMO_DASHBOARD)
        oversized = client.post("/api/v1/nutrition/recalculate", content=b" " * 70_000)

    assert (unavailable.status_code, unavailable.headers["cache-control"]) == (503, NO_STORE)
    assert (oversized.status_code, oversized.headers["cache-control"]) == (413, NO_STORE)
