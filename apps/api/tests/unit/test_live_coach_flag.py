"""The public demo takes no keys: live prescribe is off unless enabled (RF-09)."""

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.mark.parametrize(
    ("app_env", "flag", "expected"),
    [
        ("production", None, False),
        ("production", True, True),
        ("local", None, True),
        ("local", False, False),
    ],
)
def test_live_is_off_by_default_outside_local(
    app_env: str, flag: bool | None, expected: bool
) -> None:
    assert Settings(app_env=app_env, enable_live_coach=flag).live_coach_enabled is expected


def test_disabled_live_prescribe_is_refused_before_anything_runs() -> None:
    client = TestClient(create_app(Settings(app_env="production")))

    response = client.post(
        "/api/v1/coach/prescribe",
        json={"user_id": "demo-optimo"},
        headers={"X-LLM-Provider": "gemini", "X-LLM-API-Key": "k"},
    )

    assert response.status_code == 403
    assert response.json() == {"detail": "LIVE_COACH_DISABLED"}
