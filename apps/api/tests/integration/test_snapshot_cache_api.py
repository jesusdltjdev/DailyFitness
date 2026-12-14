"""prescribe-demo reads the stored snapshot once per TTL; live results and 404s are never cached."""

from typing import Any

import pytest
from fastapi.testclient import TestClient

import app.api.coach as coach_api
from app.services.snapshot_cache import TTL_SECONDS, SnapshotCache
from tests.integration.test_cu01_demo_metrics import OWNER_URL, client_for
from tests.integration.test_cu03_coach_api import seeded, stored_rows  # noqa: F401

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

URL = "/api/v1/coach/prescribe-demo"


class Clock:
    now = 0.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def reads(monkeypatch: pytest.MonkeyPatch) -> list[tuple[Any, ...]]:
    calls: list[tuple[Any, ...]] = []
    real = coach_api.fetch_latest_prescription

    def counting(conn: Any, user_id: str, variant: str) -> Any:
        calls.append((user_id, variant))
        return real(conn, user_id, variant)

    monkeypatch.setattr(coach_api, "fetch_latest_prescription", counting)
    return calls


def post(client: TestClient, user_id: str = "demo-fatiga") -> int:
    return client.post(URL, json={"user_id": user_id}).status_code


def test_a_repeated_snapshot_reads_the_database_once(reads: list[tuple[Any, ...]]) -> None:
    with client_for(app_env="production") as client:
        assert (post(client), post(client)) == (200, 200)

    assert len(reads) == 1


def test_the_snapshot_is_read_again_after_the_ttl(reads: list[tuple[Any, ...]]) -> None:
    clock = Clock()
    with client_for(app_env="production") as client:
        client.app.state.snapshot_cache = SnapshotCache(clock=clock)  # type: ignore[attr-defined]
        post(client)
        clock.now = TTL_SECONDS + 1
        post(client)

    assert len(reads) == 2


def test_a_missing_snapshot_is_not_cached(
    reads: list[tuple[Any, ...]], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(coach_api, "fetch_latest_prescription", lambda *_: reads.append(()))
    with client_for(app_env="production") as client:
        assert (post(client), post(client)) == (404, 404)

    assert len(reads) == 2


def test_an_unknown_profile_is_not_cached(reads: list[tuple[Any, ...]]) -> None:
    with client_for(app_env="production") as client:
        assert (post(client, "no-such-user"), post(client, "no-such-user")) == (404, 404)

    assert reads == []
