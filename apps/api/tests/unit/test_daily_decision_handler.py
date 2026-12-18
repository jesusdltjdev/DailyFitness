"""The 422 mapping of POST /api/v1/daily/decision for errors raised by the domain.

Every body the schema allows is accepted by the domain today, so the handler is only reachable
by making the domain raise. The domain's own error cases live in test_cu09_daily_decision.py.
"""

from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.api import daily as daily_api
from app.config import Settings
from app.domain.daily_decision import DailyDecisionError
from app.main import create_app


def test_a_domain_error_becomes_a_422_with_the_stable_code(monkeypatch: pytest.MonkeyPatch) -> None:
    def reject(**kwargs: Any) -> Any:
        raise DailyDecisionError("contradictory combination")

    monkeypatch.setattr(daily_api, "decide_daily", reject)

    with TestClient(create_app(Settings())) as client:
        response = client.post(
            "/api/v1/daily/decision", json={"saved_kind": "quality_run", "decision": "accept"}
        )

    assert response.status_code == 422
    assert response.json()["detail"] == "INVALID_DAILY_DECISION"
