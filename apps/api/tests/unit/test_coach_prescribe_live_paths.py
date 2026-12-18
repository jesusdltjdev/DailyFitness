"""POST /api/v1/coach/prescribe after the profile is read: error mapping and who is stored.

No database and no provider: the transaction, history, retriever and model are replaced. The HTTP
paths on the seeded database live in tests/integration/test_cu03_coach_api.py.
"""

from collections.abc import Callable, Iterator
from contextlib import contextmanager
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi.testclient import TestClient

import app.api.coach as coach
from app.agent.contracts import DailyPrescription
from app.config import Settings
from app.main import create_app
from tests.fakes import FakeLLM
from tests.unit.test_coach_agent import CASES, retriever

URL = "/api/v1/coach/prescribe"
BODY = {"user_id": "personal-x"}
BYOK = {"X-LLM-Provider": "gemini", "X-LLM-API-Key": "sk-inert-placeholder"}
UNUSED_DB_URL = "postgresql://unit:test@127.0.0.1:1/never_used"


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with TestClient(create_app(Settings(app_env="local", database_url=UNUSED_DB_URL))) as test:
        yield test


@contextmanager
def fake_transaction(*args: Any, **kwargs: Any) -> Iterator[None]:
    yield None


@pytest.fixture
def stored(monkeypatch: pytest.MonkeyPatch) -> list[DailyPrescription]:
    """Everything around the graph replaced; returns what would be written."""
    saved: list[DailyPrescription] = []
    monkeypatch.setattr(coach, "rls_transaction", fake_transaction)
    monkeypatch.setattr(coach, "build_llm_client", lambda provider, key, settings: FakeLLM())
    monkeypatch.setattr(coach, "build_coach_context", lambda history, variant: CASES["EVAL-04"])
    monkeypatch.setattr(coach, "pooled_retriever", lambda pool: retriever)
    monkeypatch.setattr(coach, "upsert_prescription", lambda conn, uid, rx: saved.append(rx))
    return saved


def athlete(monkeypatch: pytest.MonkeyPatch, *, demo: bool) -> None:
    history: Callable[..., Any] = lambda conn, user_id: SimpleNamespace(  # noqa: E731
        user=SimpleNamespace(is_demo=demo), biometrics=[object()]
    )
    monkeypatch.setattr(coach, "fetch_history", history)


def test_an_empty_knowledge_base_is_a_503_with_a_fixed_code(
    client: TestClient, stored: list[DailyPrescription], monkeypatch: pytest.MonkeyPatch
) -> None:
    athlete(monkeypatch, demo=False)
    monkeypatch.setattr(coach, "pooled_retriever", lambda pool: lambda key: [])

    response = client.post(URL, json=BODY, headers=BYOK)

    assert (response.status_code, response.json()["detail"]) == (503, "KNOWLEDGE_BASE_EMPTY")
    assert stored == []


@pytest.mark.parametrize(
    ("demo", "stores"),
    [
        # Case: the personal profile keeps its history.
        (False, True),
        # Case: a demo run is ephemeral (CU-05: zero writes).
        (True, False),
    ],
)
def test_only_a_personal_run_is_stored(
    client: TestClient,
    stored: list[DailyPrescription],
    monkeypatch: pytest.MonkeyPatch,
    demo: bool,
    stores: bool,
) -> None:
    athlete(monkeypatch, demo=demo)

    response = client.post(URL, json=BODY, headers=BYOK)

    assert response.status_code == 200, response.text
    assert [rx.model_dump(mode="json") for rx in stored] == ([response.json()] if stores else [])
