"""BYOK LLM access over the OpenAI-compatible Chat Completions API.

Base URLs are fixed in code (anti-SSRF); the client never sees them. The API key lives only
in this object for one request and never appears in errors, logs or traces.
"""

from dataclasses import dataclass, field
from typing import Any, Protocol

import httpx

from app.agent.contracts import LLMProviderName
from app.config import Settings

BASE_URLS: dict[str, str] = {
    "gemini": "https://generativelanguage.googleapis.com/v1beta/openai",
    "openai": "https://api.openai.com/v1",
}
TIMEOUT_S = 25.0
LOCAL_TIMEOUT_S = 120.0  # a desktop GPU is far slower than a hosted API
SEED = 7  # RNF-07: sent where the provider accepts it


class LLMError(RuntimeError):
    """Provider failure. The message is safe to log: it never carries the key."""


class LLMClient(Protocol):
    provider: LLMProviderName
    model: str
    # Tokens spent so far, as reported by the provider (RF-12).
    usage: dict[str, int]

    def complete_json(self, system: str, user: str, schema: dict[str, Any]) -> str: ...


class ProviderNotAllowedError(ValueError):
    pass


@dataclass(frozen=True)
class OpenAICompatibleClient:
    provider: LLMProviderName
    model: str
    base_url: str
    api_key: str = field(repr=False)
    send_seed: bool = True
    transport: httpx.BaseTransport | None = field(default=None, repr=False)
    usage: dict[str, int] = field(default_factory=dict)
    timeout_s: float = TIMEOUT_S
    # Reasoning models served locally spend the whole timeout thinking before the JSON.
    reasoning_effort: str | None = None

    def complete_json(self, system: str, user: str, schema: dict[str, Any]) -> str:
        body: dict[str, Any] = {
            "model": self.model,
            "temperature": 0.0,
            "top_p": 1.0,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": "coach_draft", "strict": True, "schema": schema},
            },
        }
        if self.send_seed:
            body["seed"] = SEED
        if self.reasoning_effort:
            body["reasoning_effort"] = self.reasoning_effort
        headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
        try:
            with httpx.Client(timeout=self.timeout_s, transport=self.transport) as client:
                response = client.post(
                    f"{self.base_url}/chat/completions", json=body, headers=headers
                )
        except httpx.HTTPError as error:
            raise LLMError(f"LLM_UNREACHABLE: {type(error).__name__}") from None
        if response.status_code != 200:
            raise LLMError(f"LLM_HTTP_{response.status_code}")
        try:
            payload = response.json()
            self._count_tokens(payload.get("usage"))
            return payload["choices"][0]["message"]["content"]
        except ValueError, KeyError, IndexError, TypeError, AttributeError:
            raise LLMError("LLM_MALFORMED_RESPONSE") from None

    def _count_tokens(self, reported: Any) -> None:
        if not isinstance(reported, dict):
            return
        for name, key in (("input", "prompt_tokens"), ("output", "completion_tokens")):
            if isinstance(tokens := reported.get(key), int):
                self.usage[name] = self.usage.get(name, 0) + tokens


def build_llm_client(
    provider: LLMProviderName, api_key: str, settings: Settings
) -> OpenAICompatibleClient:
    """Resolves the closed provider allowlist. The local provider exists only in local."""
    if provider == "local_openai_compatible":
        if settings.app_env != "local" or not settings.llm_local_base_url:
            raise ProviderNotAllowedError(provider)
        return OpenAICompatibleClient(
            provider,
            settings.llm_local_model,
            settings.llm_local_base_url.rstrip("/"),
            api_key,
            timeout_s=LOCAL_TIMEOUT_S,
            reasoning_effort="none",
        )
    model = settings.llm_gemini_model if provider == "gemini" else settings.llm_openai_model
    # Gemini's OpenAI-compatible endpoint does not document `seed`.
    return OpenAICompatibleClient(
        provider, model, BASE_URLS[provider], api_key, send_seed=provider == "openai"
    )
