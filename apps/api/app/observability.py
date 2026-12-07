"""Langfuse traces of live coach runs (RF-12): async and fail-open.

One OTLP/HTTP JSON span per run, with no SDK. Only operational fields leave the process:
never the API key, prompts, completions, biometrics or user identifiers.
"""

import json
import logging
import secrets
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Any

import httpx

from app.config import Settings

TRACE_PATH = "/api/public/otel/v1/traces"
TIMEOUT_S = 5.0

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class CoachTrace:
    start_ns: int
    end_ns: int
    provider: str
    model: str
    outcome: str
    plan_variant: str
    usage: dict[str, int]
    template_keys: list[str] = field(default_factory=list)
    chunk_ids: list[str] = field(default_factory=list)
    violation_codes: list[str] = field(default_factory=list)


def _attribute(key: str, value: str) -> dict[str, Any]:
    return {"key": key, "value": {"stringValue": value}}


def otlp_payload(trace: CoachTrace) -> dict[str, Any]:
    metadata = {
        "provider": trace.provider,
        "plan_variant": trace.plan_variant,
        "guardrail_outcome": trace.outcome,
        "latency_ms": str((trace.end_ns - trace.start_ns) // 1_000_000),
        "template_keys": ",".join(trace.template_keys),
        "chunk_ids": ",".join(trace.chunk_ids),
        "violation_codes": ",".join(trace.violation_codes),
    }
    attributes = [
        _attribute("langfuse.trace.name", "coach_run"),
        _attribute("langfuse.observation.type", "generation"),
        _attribute("langfuse.observation.model.name", trace.model),
        _attribute("langfuse.observation.usage_details", json.dumps(trace.usage)),
        *(_attribute(f"langfuse.observation.metadata.{k}", v) for k, v in metadata.items()),
    ]
    span = {
        "traceId": secrets.token_hex(16),
        "spanId": secrets.token_hex(8),
        "name": "coach_run",
        "kind": 1,
        "startTimeUnixNano": str(trace.start_ns),
        "endTimeUnixNano": str(trace.end_ns),
        "attributes": attributes,
    }
    return {
        "resourceSpans": [{"scopeSpans": [{"scope": {"name": "dailyfitness"}, "spans": [span]}]}]
    }


class LangfuseTracer:
    def __init__(
        self,
        host: str,
        public_key: str,
        secret_key: str,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self._client = httpx.Client(
            base_url=host.rstrip("/"),
            auth=(public_key, secret_key),
            headers={"x-langfuse-ingestion-version": "4"},
            timeout=TIMEOUT_S,
            transport=transport,
        )
        self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="langfuse")

    def record(self, trace: CoachTrace) -> None:
        """Returns immediately; delivery problems never reach the request."""
        self._executor.submit(self._send, trace)

    def _send(self, trace: CoachTrace) -> None:
        try:
            self._client.post(TRACE_PATH, json=otlp_payload(trace)).raise_for_status()
        except Exception as error:  # fail-open by contract (RF-12)
            logger.warning("Langfuse trace dropped: %s", type(error).__name__)

    def close(self) -> None:
        self._executor.shutdown(wait=True, cancel_futures=True)
        self._client.close()


def build_tracer(settings: Settings) -> LangfuseTracer | None:
    public_key = settings.langfuse_public_key
    secret_key = settings.langfuse_secret_key.get_secret_value()
    if not (public_key and secret_key and settings.langfuse_host):
        return None
    return LangfuseTracer(settings.langfuse_host, public_key, secret_key)
