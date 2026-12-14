"""LLM access over the OpenAI-compatible Chat Completions API.

BYOK providers get the key from the request; Mistral (EU) and Groq (US, demo only) use a
server-side key and serve only the public demo. Base URLs are fixed in code (anti-SSRF); the
client never sees them.
The API key lives only in this object and never appears in errors, logs or traces.
"""

import logging
import re
from dataclasses import dataclass, field
from typing import Any, Protocol

import httpx

from app.agent.contracts import LLMProviderName
from app.config import Settings

BASE_URLS: dict[str, str] = {
    "gemini": "https://generativelanguage.googleapis.com/v1beta/openai",
    "openai": "https://api.openai.com/v1",
    # EU endpoint only (ADR-003, doc 09): data stays in the EU.
    "mistral": "https://api.eu.mistral.ai/v1",
    # US-hosted: acceptable only for the demo, which sends invented data (doc 09).
    "groq": "https://api.groq.com/openai/v1",
}
TIMEOUT_S = 25.0
LIVE_TIMEOUT_S = 20.0
LIVE_RETRIES = 1  # one more try on a timeout, a 429 or a 5xx
RETRYABLE_STATUS = frozenset({429, 500, 502, 503, 504})
LOCAL_TIMEOUT_S = 120.0  # a desktop GPU is far slower than a hosted API
SERVER_KEY_PROVIDERS = frozenset({"mistral", "groq"})
SEED = 7  # RNF-07: sent where the provider accepts it
MAX_DETAIL_CHARS = 300
RATE_HEADER_PREFIXES = ("x-ratelimit-remaining-", "x-ratelimit-limit-")
_CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f-\x9f]+")
_KEY_LIKE = re.compile(r"(?:gsk_|sk-)[A-Za-z0-9_\-]+|Bearer\s+\S+", re.IGNORECASE)
_NUMBER = re.compile(r"\d+(?:\.\d+)?")

logger = logging.getLogger(__name__)


class LLMError(RuntimeError):
    """Provider failure. The message is safe to log: it never carries the key."""


class LLMClient(Protocol):
    provider: LLMProviderName
    model: str
    # Tokens spent so far, as reported by the provider (RF-12).
    usage: dict[str, int]

    def complete_json(self, system: str, user: str, schema: dict[str, Any]) -> str: ...


def _safe_text(value: Any, api_key: str) -> str:
    text = _CONTROL_CHARS.sub(" ", value if isinstance(value, str) else "").strip()
    if api_key:
        text = text.replace(api_key, "[redacted]")
    return _KEY_LIKE.sub("[redacted]", text)


def describe_http_error(response: httpx.Response, api_key: str) -> str:
    """`LLM_HTTP_<code>` plus a short, scrubbed summary of an OpenAI-style error body.

    Never raises: a body that is not the expected JSON leaves the status code alone.
    """
    code = f"LLM_HTTP_{response.status_code}"
    try:
        error = response.json()["error"]
        names = ("type", "code", "message") if isinstance(error, dict) else ()
        parts = (_safe_text(error.get(name), api_key) for name in names)
        detail = ": ".join(part for part in parts if part)
    except ValueError, KeyError, TypeError, AttributeError:
        return code
    return f"{code}: {detail}"[:MAX_DETAIL_CHARS] if detail else code


def rate_limit_numbers(response: httpx.Response) -> dict[str, str]:
    """`retry-after` and `x-ratelimit-*` values, only where they are plain numbers."""
    found: dict[str, str] = {}
    for name, value in response.headers.items():
        lowered = name.lower()
        if (lowered == "retry-after" or lowered.startswith(RATE_HEADER_PREFIXES)) and (
            _NUMBER.fullmatch(value.strip())
        ):
            found[lowered] = value.strip()
    return found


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
    # Mistral calls the seed `random_seed`.
    seed_field: str = "seed"
    retries: int = 0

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
            body[self.seed_field] = SEED
        if self.reasoning_effort:
            body["reasoning_effort"] = self.reasoning_effort
        response = self._post_with_retries(body)
        try:
            payload = response.json()
            self._count_tokens(payload.get("usage"))
            return payload["choices"][0]["message"]["content"]
        except ValueError, KeyError, IndexError, TypeError, AttributeError:
            raise LLMError("LLM_MALFORMED_RESPONSE") from None

    def _post_with_retries(self, body: dict[str, Any]) -> httpx.Response:
        headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
        error = LLMError("LLM_UNREACHABLE")
        with httpx.Client(timeout=self.timeout_s, transport=self.transport) as client:
            for _ in range(self.retries + 1):
                try:
                    response = client.post(
                        f"{self.base_url}/chat/completions", json=body, headers=headers
                    )
                except httpx.HTTPError as failure:
                    error = LLMError(f"LLM_UNREACHABLE: {type(failure).__name__}")
                    continue
                if response.status_code == 200:
                    return response
                error = LLMError(describe_http_error(response, self.api_key))
                logger.warning("%s rate_limit_headers=%s", error, rate_limit_numbers(response))
                if response.status_code not in RETRYABLE_STATUS:
                    break
        raise error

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
    if provider in SERVER_KEY_PROVIDERS:
        # Server key only (ADR-003): never reachable with a key from the request.
        raise ProviderNotAllowedError(provider)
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


def build_live_client(
    settings: Settings, transport: httpx.BaseTransport | None = None
) -> OpenAICompatibleClient:
    """The server-side demo client for LIVE_PROVIDER, or ProviderNotAllowedError when off."""
    if not settings.live_demo_enabled:
        raise ProviderNotAllowedError(settings.live_provider)
    groq = settings.live_provider == "groq"
    return OpenAICompatibleClient(
        settings.live_provider,
        settings.groq_model if groq else settings.mistral_model,
        BASE_URLS[settings.live_provider],
        settings.live_demo_key,
        seed_field="seed" if groq else "random_seed",
        transport=transport,
        timeout_s=LIVE_TIMEOUT_S,
        retries=LIVE_RETRIES,
    )
