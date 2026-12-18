"""POST /api/v1/training-plan/generate: error mapping and the stored result, no database.

The pool is never connected (`create_pool` is lazy) and the transaction, history and generation
steps are replaced, so these tests need neither Postgres nor a provider key.
"""

from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import replace
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi.testclient import TestClient

import app.api.training_plan as training_plan
from app.agent.contracts import TrainingPlan
from app.agent.graph import NoEvidenceError
from app.agent.llm import LLMError
from app.agent.training_plan import PlanInputs
from app.config import Settings
from app.main import create_app
from app.schemas.training_goal import TrainingGoal
from tests.unit.test_training_plan import INPUTS, fallback_plan

URL = "/api/v1/training-plan/generate"
BODY = {"user_id": "personal-x"}
BYOK = {"X-LLM-Provider": "gemini", "X-LLM-API-Key": "sk-inert-placeholder"}
# Syntactically valid and never connected to: the Pool dependency only refuses None.
UNUSED_DB_URL = "postgresql://unit:test@127.0.0.1:1/never_used"
GOAL = TrainingGoal(
    goal="10k",
    weekdays=["monday", "tuesday", "wednesday", "saturday"],
    long_run_day="saturday",
    gym=True,
)


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with TestClient(create_app(Settings(app_env="local", database_url=UNUSED_DB_URL))) as test:
        yield test


@contextmanager
def fake_transaction(*args: Any, **kwargs: Any) -> Iterator[None]:
    yield None


def own_history(*, demo: bool = False, nights: int = 1) -> Any:
    return SimpleNamespace(user=SimpleNamespace(is_demo=demo), biometrics=[object()] * nights)


def plan_inputs(history: Any, goal: TrainingGoal | None) -> PlanInputs:
    """The stored goal's weekdays reach the plan (F-013)."""
    assert goal is GOAL
    return replace(INPUTS, available_days=frozenset({0, 1, 2, 5}))


@pytest.fixture
def stored(monkeypatch: pytest.MonkeyPatch) -> list[TrainingPlan]:
    """Replaces everything around the generation; returns what would be written."""
    saved: list[TrainingPlan] = []
    monkeypatch.setattr(training_plan, "rls_transaction", fake_transaction)
    monkeypatch.setattr(training_plan, "refresh_levels", lambda conn, user_id: None)
    monkeypatch.setattr(training_plan, "fetch_history", lambda conn, user_id: own_history())
    monkeypatch.setattr(training_plan, "fetch_training_goal", lambda conn, user_id: GOAL)
    monkeypatch.setattr(training_plan, "build_plan_inputs", plan_inputs)
    monkeypatch.setattr(training_plan, "pooled_retriever", lambda pool: object())
    monkeypatch.setattr(
        training_plan, "upsert_training_plan", lambda conn, user_id, plan: saved.append(plan)
    )
    return saved


def fail_with(monkeypatch: pytest.MonkeyPatch, error: Exception) -> None:
    def generate(*args: Any, **kwargs: Any) -> Any:
        raise error

    monkeypatch.setattr(training_plan, "generate_training_plan", generate)


@pytest.mark.parametrize(
    ("headers", "detail"),
    [
        # Case: a server-key provider can never be selected with a BYOK header.
        (
            {"X-LLM-Provider": "mistral", "X-LLM-API-Key": "sk-inert-placeholder"},
            "LLM_PROVIDER_NOT_ALLOWED",
        ),
        # Case: a BYOK provider without its key.
        ({"X-LLM-Provider": "gemini"}, "LLM_API_KEY_REQUIRED"),
    ],
)
def test_a_bad_provider_choice_is_a_400_before_any_database_work(
    client: TestClient, headers: dict[str, str], detail: str
) -> None:
    response = client.post(URL, json=BODY, headers=headers)

    assert response.status_code == 400
    assert response.json()["detail"] == detail


@pytest.mark.parametrize("history", [None, own_history(nights=0)])
def test_no_history_or_no_nights_is_404(
    client: TestClient, stored: list[TrainingPlan], monkeypatch: pytest.MonkeyPatch, history: Any
) -> None:
    monkeypatch.setattr(training_plan, "fetch_history", lambda conn, user_id: history)

    response = client.post(URL, json=BODY, headers=BYOK)

    assert (response.status_code, response.json()["detail"]) == (404, "PROFILE_NOT_FOUND")
    assert stored == []


@pytest.mark.parametrize(
    ("error", "status", "detail"),
    [
        # Case: the provider fails -> its message is passed through as a bad gateway.
        (LLMError("provider said no", status=500), 502, "provider said no"),
        # Case: nothing retrieved -> a fixed code, never the internal message.
        (NoEvidenceError("empty corpus"), 503, "KNOWLEDGE_BASE_EMPTY"),
    ],
)
def test_generation_failures_map_to_502_and_503_and_store_nothing(
    client: TestClient,
    stored: list[TrainingPlan],
    monkeypatch: pytest.MonkeyPatch,
    error: Exception,
    status: int,
    detail: str,
) -> None:
    fail_with(monkeypatch, error)

    response = client.post(URL, json=BODY, headers=BYOK)

    assert (response.status_code, response.json()["detail"]) == (status, detail)
    assert stored == []


def test_a_generated_plan_is_stored_and_returned(
    client: TestClient, stored: list[TrainingPlan], monkeypatch: pytest.MonkeyPatch
) -> None:
    plan = fallback_plan(INPUTS)
    seen: dict[str, Any] = {}

    def generate(inputs: Any, **kwargs: Any) -> Any:
        seen.update(inputs=inputs, source_mode=kwargs["source_mode"])
        return SimpleNamespace(plan=plan)

    monkeypatch.setattr(training_plan, "generate_training_plan", generate)

    response = client.post(URL, json=BODY, headers=BYOK)

    assert response.status_code == 200, response.text
    assert TrainingPlan.model_validate(response.json()) == plan
    assert stored == [plan]
    weekdays_of_the_goal = replace(INPUTS, available_days=frozenset({0, 1, 2, 5}))
    assert seen == {"inputs": weekdays_of_the_goal, "source_mode": "live_byok"}
