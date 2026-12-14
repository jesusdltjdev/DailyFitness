"""Live demo budget guard: caps below one run's worst case are reported (invented data only)."""

import logging

import pytest
from fastapi.testclient import TestClient

from app.agent.llm import LIVE_MAX_CALLS
from app.config import Settings
from app.main import create_app
from app.services.live_config import live_config_problems, live_demo_status


def settings(**overrides: object) -> Settings:
    base: dict[str, object] = {
        "enable_live_demo": True,
        "live_provider": "groq",
        "groq_api_key": "test-key",
        "live_daily_budget": 90,
        "live_daily_budget_per_ip": 12,
    }
    return Settings(_env_file=None, **(base | overrides))  # type: ignore[arg-type]


def test_a_per_ip_cap_below_one_run_is_reported() -> None:
    cfg = settings(live_daily_budget_per_ip=3)
    assert live_config_problems(cfg) == ["LIVE_DAILY_BUDGET_PER_IP_BELOW_RUN_COST"]
    assert live_demo_status(cfg) == "misconfigured"


def test_a_global_cap_below_one_run_is_reported() -> None:
    assert live_config_problems(settings(live_daily_budget=LIVE_MAX_CALLS - 1)) == [
        "LIVE_DAILY_BUDGET_BELOW_RUN_COST"
    ]


def test_a_good_configuration_has_no_problem() -> None:
    assert live_config_problems(settings()) == []
    assert live_demo_status(settings()) == "ok"


def test_caps_exactly_one_run_are_enough() -> None:
    cfg = settings(live_daily_budget=LIVE_MAX_CALLS, live_daily_budget_per_ip=LIVE_MAX_CALLS)
    assert live_config_problems(cfg) == []


def test_a_disabled_demo_is_never_reported() -> None:
    cfg = settings(enable_live_demo=False, live_daily_budget_per_ip=0)
    assert (live_config_problems(cfg), live_demo_status(cfg)) == ([], "off")


def test_startup_logs_one_error_line_without_secrets_and_still_serves(
    caplog: pytest.LogCaptureFixture,
) -> None:
    app = create_app(settings(live_daily_budget_per_ip=3))
    with caplog.at_level(logging.ERROR, logger="app.main"), TestClient(app) as client:
        assert client.get("/health").json() == {"status": "ok"}
    errors = [r for r in caplog.records if r.name == "app.main"]
    assert len(errors) == 1
    assert "LIVE_DAILY_BUDGET_PER_IP_BELOW_RUN_COST" in errors[0].getMessage()
    assert "test-key" not in errors[0].getMessage()


def test_startup_is_silent_with_a_good_configuration(caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.ERROR, logger="app.main"), TestClient(create_app(settings())):
        pass
    assert not [r for r in caplog.records if r.name == "app.main"]
