"""Adversarial provider error bodies: the summary in LLMError and the logs never carries the
key, a recognisable piece of it, or another credential (security re-audit 2026-12-14)."""

import httpx
import pytest

from app.agent.llm import describe_http_error

# Mistral-shaped fake key: no prefix, so only the key itself can identify it.
KEY = "AbCdEfGhIjKlMnOpQrStUvWxYz012345"
FAKE_BASIC = "dXNlcjpwYXNzd29yZA=="
FAKE_GOOGLE = "AIzaSy" + "B" * 33


def summary(message: object, key: str = KEY) -> str:
    return describe_http_error(httpx.Response(401, json={"error": {"message": message}}), key)


@pytest.mark.parametrize(
    "message",
    [
        KEY.lower(),
        KEY.upper(),
        f"{KEY[:16]}\x01{KEY[16:]}",
        f"{KEY[:16]}​{KEY[16:]}",
        f"{KEY[:16]}­{KEY[16:]}",
        f"key {KEY[:12]}...",
        f"...{KEY[-10:]}",
        f"prefix{KEY}suffix",
    ],
)
def test_the_key_or_a_piece_of_it_never_survives(message: str) -> None:
    text = summary(f"Invalid key: {message}")
    assert "[redacted]" in text
    for start in range(len(KEY) - 7):
        assert KEY[start : start + 8].lower() not in text.lower()


@pytest.mark.parametrize(
    ("message", "leak"),
    [
        (f"Authorization: Basic {FAKE_BASIC}", FAKE_BASIC),
        ("Authorization:Bearer:tok123456789", "tok123456789"),
        ("bearer=tok123456789", "tok123456789"),
        (f"https://example.invalid/?key={FAKE_GOOGLE}", FAKE_GOOGLE),
    ],
)
def test_other_credentials_are_redacted(message: str, leak: str) -> None:
    assert leak not in summary(message)


def test_ordinary_messages_are_kept() -> None:
    text = summary("Rate limit reached for model on tokens per minute: Limit 8000, Used 7000")
    assert text == (
        "LLM_HTTP_401: Rate limit reached for model on tokens per minute: Limit 8000, Used 7000"
    )


def test_a_short_or_empty_key_does_not_mangle_the_message() -> None:
    assert summary("model not found", key="") == "LLM_HTTP_401: model not found"
    assert summary("model not found", key="x") == "LLM_HTTP_401: model not found"


def test_a_huge_message_is_summarised_quickly_and_short() -> None:
    text = summary("a" * 2_000_000 + KEY)
    assert len(text) <= 300 and KEY not in text
