"""LLM access over the OpenAI-compatible Chat Completions API.

BYOK providers get the key from the request; Mistral (EU) and Groq (US, demo only) use a
server-side key and serve only the public demo. Base URLs are fixed in code (anti-SSRF); the
client never sees them.
The API key lives only in this object and never appears in errors, logs or traces.
"""

import logging
import re
import time
from collections.abc import Callable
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
LIVE_RETRIES = 1  # one more try on a timeout, a 429, a 5xx or a failed JSON generation
RETRYABLE_STATUS = frozenset({429, 500, 502, 503, 504})
MAX_RETRY_WAIT_S = 5.0  # a 429 asking for a longer pause is not retried: the run falls back
DEFAULT_RETRY_WAIT_S = 2.0  # a 429 that says nothing about when to come back
RUN_DEADLINE_S = 50.0  # whole live run, below the Vercel function limit
LIVE_MAX_CALLS = 4  # worst case of one live run: 2 draft attempts x (1 call + 1 retry)
# Groq's 400 when the model's output did not become valid JSON (its body carries the raw output
# in `failed_generation`, which is never read). The same request can succeed: one retry.
FAILED_GENERATION_CODE = "json_validate_failed"
# gpt-oss on Groq: reasoning and answer share max_completion_tokens. About 1500 completion
# tokens were observed per draft; the cap bounds a run's tokens (audit A-4) with room to spare.
GROQ_MAX_COMPLETION_TOKENS = 4096
GROQ_REASONING_MODELS = ("openai/gpt-oss-",)  # the models Groq documents reasoning_effort for
GROQ_REASONING_EFFORT = "low"
LOCAL_TIMEOUT_S = 120.0  # a desktop GPU is far slower than a hosted API
SERVER_KEY_PROVIDERS = frozenset({"mistral", "groq"})
SEED = 7  # RNF-07: sent where the provider accepts it
MAX_DETAIL_CHARS = 300
RATE_HEADER_PREFIXES = ("x-ratelimit-remaining-", "x-ratelimit-limit-")
_CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f-\x9f]+")
# Invisible format characters (zero-width, soft hyphen, BOM) could split a key in two.
_FORMAT_CHARS = re.compile(r"[­​-‏‪-‮⁠-⁤﻿]")
_KEY_LIKE = re.compile(
    r"(?:gsk_|sk-)[A-Za-z0-9_\-]+|AIza[0-9A-Za-z_\-]{20,}|\b(?:Bearer|Basic)\b[\s:=]+\S+",
    re.IGNORECASE,
)
_TOKEN = re.compile(r"[A-Za-z0-9_\-]{8,}")
KEY_FRAGMENT_CHARS = 8  # a run sharing this many characters with the key is a piece of it
MAX_SCANNED_CHARS = 1000  # only the head of a body is summarised (well above MAX_DETAIL_CHARS)
_NUMBER = re.compile(r"\d+(?:\.\d+)?")
_TRY_AGAIN = re.compile(r"try again in (?:(\d+)m)?(\d+(?:\.\d+)?)s", re.IGNORECASE)
_TPM_USED = re.compile(r"Used (\d+)")

logger = logging.getLogger(__name__)


class LLMError(RuntimeError):
    """Provider failure. The message is safe to log: it never carries the key.

    On a 429, `retry_after` (seconds) and `tokens_used` (the provider's own per-minute count)
    are the numbers the provider reported, when it reported them.
    """

    def __init__(
        self,
        message: str,
        *,
        status: int | None = None,
        retry_after: float | None = None,
        tokens_used: int | None = None,
    ) -> None:
        super().__init__(message)
        self.status = status
        self.retry_after = retry_after
        self.tokens_used = tokens_used


@dataclass
class CallStats:
    """Provider calls actually made by one client: the live budget refunds what was not used."""

    calls: int = 0
    started: float | None = None


class LLMClient(Protocol):
    provider: LLMProviderName
    model: str
    # Tokens spent so far, as reported by the provider (RF-12).
    usage: dict[str, int]

    def complete_json(self, system: str, user: str, schema: dict[str, Any]) -> str: ...


def _key_fragments(api_key: str) -> frozenset[str]:
    key = api_key.lower()
    n = KEY_FRAGMENT_CHARS
    return frozenset(key[i : i + n] for i in range(len(key) - n + 1))


def _redact_key_pieces(text: str, api_key: str) -> str:
    """Any run of key characters that shares 8 of them with the key, in any letter case:
    the key whole, cut in two, partly masked or with its case changed."""
    fragments = _key_fragments(api_key)
    if not fragments:
        return text

    def redact(match: re.Match[str]) -> str:
        run = match.group().lower()
        n = KEY_FRAGMENT_CHARS
        pieces = (run[i : i + n] for i in range(len(run) - n + 1))
        return "[redacted]" if any(piece in fragments for piece in pieces) else match.group()

    return _TOKEN.sub(redact, text)


def _safe_text(value: Any, api_key: str) -> str:
    raw = value[:MAX_SCANNED_CHARS] if isinstance(value, str) else ""
    text = _CONTROL_CHARS.sub(" ", _FORMAT_CHARS.sub("", raw)).strip()
    if api_key:
        text = text.replace(api_key, "[redacted]")
        text = _redact_key_pieces(text, api_key)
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


def _error_message(response: httpx.Response) -> str:
    try:
        message = response.json()["error"]["message"]
    except ValueError, KeyError, TypeError, AttributeError:
        return ""
    return message if isinstance(message, str) else ""


def _retry_after(response: httpx.Response) -> float | None:
    """Seconds to wait: the `retry-after` header, else "try again in 11.775s" in the message."""
    header = response.headers.get("retry-after", "").strip()
    if _NUMBER.fullmatch(header):
        return float(header)
    if found := _TRY_AGAIN.search(_error_message(response)):
        return float(found.group(1) or 0) * 60 + float(found.group(2))
    return None


def _error_code(response: httpx.Response) -> str:
    try:
        code = response.json()["error"]["code"]
    except ValueError, KeyError, TypeError, AttributeError:
        return ""
    return code if isinstance(code, str) else ""


def provider_error(response: httpx.Response, api_key: str) -> LLMError:
    """The scrubbed error plus, on a 429, the wait and the tokens the provider reported."""
    rate_limited = response.status_code == 429
    used = _TPM_USED.search(_error_message(response)) if rate_limited else None
    return LLMError(
        describe_http_error(response, api_key),
        status=response.status_code,
        retry_after=_retry_after(response) if rate_limited else None,
        tokens_used=int(used.group(1)) if used else None,
    )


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
    # Groq only: retry the 400 `json_validate_failed` like a 5xx (same retry slot, same budget).
    retry_failed_generation: bool = False
    max_completion_tokens: int | None = None
    stats: CallStats = field(default_factory=CallStats, repr=False)
    sleep: Callable[[float], None] = field(default=time.sleep, repr=False)
    clock: Callable[[], float] = field(default=time.monotonic, repr=False)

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
        if self.max_completion_tokens:
            body["max_completion_tokens"] = self.max_completion_tokens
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
        if self.stats.started is None:
            self.stats.started = self.clock()
        with httpx.Client(timeout=self.timeout_s, transport=self.transport) as client:
            for attempt in range(self.retries + 1):
                self.stats.calls += 1
                try:
                    response = client.post(
                        f"{self.base_url}/chat/completions", json=body, headers=headers
                    )
                except httpx.HTTPError as failure:
                    error = LLMError(f"LLM_UNREACHABLE: {type(failure).__name__}")
                    continue
                if response.status_code == 200:
                    return response
                error = provider_error(response, self.api_key)
                logger.warning("%s rate_limit_headers=%s", error, rate_limit_numbers(response))
                if self._failed_generation(response):
                    # Retried at once, only if the retry can still end inside the run deadline.
                    if attempt < self.retries and self._fits_deadline(0.0):
                        continue
                    break
                if response.status_code not in RETRYABLE_STATUS:
                    break
                if response.status_code == 429 and attempt < self.retries:
                    if (wait := self._rate_limit_wait(error)) is None:
                        break
                    self.sleep(wait)
        raise error

    def _failed_generation(self, response: httpx.Response) -> bool:
        return (
            self.retry_failed_generation
            and response.status_code == 400
            and _error_code(response) == FAILED_GENERATION_CODE
        )

    def _rate_limit_wait(self, error: LLMError) -> float | None:
        """Seconds to wait before the retry, or None when waiting cannot pay off."""
        wait = DEFAULT_RETRY_WAIT_S if error.retry_after is None else error.retry_after
        if wait > MAX_RETRY_WAIT_S:
            return None
        return wait if self._fits_deadline(wait) else None

    def _fits_deadline(self, wait: float) -> bool:
        """The retry itself may take the whole timeout: it must still end inside the deadline."""
        elapsed = self.clock() - (self.stats.started or 0.0)
        return elapsed + wait + self.timeout_s <= RUN_DEADLINE_S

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
    settings: Settings,
    transport: httpx.BaseTransport | None = None,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
) -> OpenAICompatibleClient:
    """The server-side demo client for LIVE_PROVIDER, or ProviderNotAllowedError when off."""
    if not settings.live_demo_enabled:
        raise ProviderNotAllowedError(settings.live_provider)
    groq = settings.live_provider == "groq"
    model = settings.groq_model if groq else settings.mistral_model
    reasoning = groq and model.startswith(GROQ_REASONING_MODELS)
    return OpenAICompatibleClient(
        settings.live_provider,
        model,
        BASE_URLS[settings.live_provider],
        settings.live_demo_key,
        seed_field="seed" if groq else "random_seed",
        transport=transport,
        timeout_s=LIVE_TIMEOUT_S,
        reasoning_effort=GROQ_REASONING_EFFORT if reasoning else None,
        retries=LIVE_RETRIES,
        retry_failed_generation=groq,
        max_completion_tokens=GROQ_MAX_COMPLETION_TOKENS if groq else None,
        sleep=sleep,
        clock=clock,
    )
