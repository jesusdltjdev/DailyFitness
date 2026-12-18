"""When the API trusts client-IP headers, and the local/Vercel mix-up (audit A-7)."""

import pytest
from pydantic import ValidationError

from app.config import Settings
from app.main import untrusted_proxy_in_production


@pytest.mark.parametrize(
    ("env", "trusted"),
    [
        # Case | Input | Expected
        ({}, False),
        ({"VERCEL": "1"}, True),
        ({"TRUST_PROXY_HEADERS": "true"}, True),
        ({"TRUST_PROXY_HEADERS": "false"}, False),
        ({"VERCEL": ""}, False),
    ],
)
def test_proxy_headers_are_trusted_only_on_vercel_or_when_asked(
    monkeypatch: pytest.MonkeyPatch, env: dict[str, str], trusted: bool
) -> None:
    monkeypatch.delenv("VERCEL", raising=False)
    monkeypatch.delenv("TRUST_PROXY_HEADERS", raising=False)
    for name, value in env.items():
        monkeypatch.setenv(name, value)

    assert Settings().proxy_headers_trusted is trusted


def test_a_local_environment_on_vercel_refuses_to_start(monkeypatch: pytest.MonkeyPatch) -> None:
    """APP_ENV=local turns on docs, BYOK and the personal profile: never on a deployment."""
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("APP_ENV", "local")

    with pytest.raises(ValidationError, match="APP_ENV_LOCAL_ON_VERCEL"):
        Settings()


def test_production_on_vercel_starts(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.delenv("APP_ENV", raising=False)

    assert Settings().app_env == "production"


@pytest.mark.parametrize(
    ("settings", "warned"),
    [
        # Case | Input | Expected
        ({"enable_live_demo": True, "groq_api_key": "k", "live_provider": "groq"}, True),
        (
            {
                "enable_live_demo": True,
                "groq_api_key": "k",
                "live_provider": "groq",
                "trust_proxy_headers": True,
            },
            False,
        ),
        ({"enable_live_demo": False}, False),
        (
            {
                "enable_live_demo": True,
                "groq_api_key": "k",
                "live_provider": "groq",
                "app_env": "local",
            },
            False,
        ),
    ],
)
def test_start_up_warns_when_a_deployed_live_demo_ignores_ip_headers(
    monkeypatch: pytest.MonkeyPatch, settings: dict[str, object], warned: bool
) -> None:
    monkeypatch.delenv("VERCEL", raising=False)
    monkeypatch.delenv("TRUST_PROXY_HEADERS", raising=False)

    assert untrusted_proxy_in_production(Settings(**settings)) is warned  # type: ignore[arg-type]
