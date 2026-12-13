"""Offline stand-ins for the LLM. No network, fully deterministic."""

import json
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from app.agent.contracts import LLMProviderName
from app.domain.plan_rules import WEEKDAYS

INVENTED_CHUNK_ID = "invented/not-in-the-corpus"


def naive_draft(user_prompt: str) -> dict[str, Any]:
    """Keeps the planned session whatever the metrics say and cites one invented chunk.

    The worst plausible model: every safety outcome must come from the guardrails.
    """
    payload = json.loads(user_prompt.split("\n\n", 1)[0])
    if "plan_request" in payload:
        return naive_plan(payload)
    if "loading_weeks" in payload.get("plan", {}):
        return naive_focus(payload)
    planned = payload["planned_session"]
    session = planned["session"]
    empty = not (session["run_segments"] or session["strength_exercises"])
    return {
        "decision_status": "rest" if empty else "maintain_plan",
        "session_kind": planned["kind"],
        "session_title": "Descanso" if empty else "Sesión del plan",
        **session,
        "coach_rationale": "Mantén lo previsto para hoy y escucha a tu cuerpo.",
        "cited_chunk_ids": [e["chunk_id"] for e in payload["evidence"][:2]] + [INVENTED_CHUNK_ID],
    }


def weeks_of(kinds: list[str]) -> list[dict[str, str]]:
    """28 day kinds in the reply shape the model uses: 4 weeks of named weekdays."""
    return [dict(zip(WEEKDAYS, kinds[week * 7 : (week + 1) * 7], strict=True)) for week in range(4)]


def naive_plan(payload: dict[str, Any]) -> dict[str, Any]:
    """A month of back-to-back quality runs that ignores the fixed days: never acceptable."""
    return {
        "week_focus": ["intervals"] * 3,
        "weeks": weeks_of(["quality_run"] * 28),
        "cited_chunk_ids": [e["chunk_id"] for e in payload["evidence"][:1]] + [INVENTED_CHUNK_ID],
    }


def naive_focus(payload: dict[str, Any]) -> dict[str, Any]:
    """Focus of a skeleton plan that cites only an invented chunk: always rejected."""
    return {
        "week_focus": ["intervals"] * len(payload["plan"]["loading_weeks"]),
        "cited_chunk_ids": [INVENTED_CHUNK_ID],
    }


@dataclass
class FakeLLM:
    """Answers with `respond(user_prompt)`; records every prompt it receives."""

    respond: Callable[[str], dict[str, Any] | str] = naive_draft
    provider: LLMProviderName = "gemini"
    model: str = "fake-model"
    prompts: list[str] = field(default_factory=list)
    systems: list[str] = field(default_factory=list)
    usage: dict[str, int] = field(default_factory=dict)

    def complete_json(self, system: str, user: str, schema: dict[str, Any]) -> str:
        self.prompts.append(user)
        self.systems.append(system)
        answer = self.respond(user)
        return answer if isinstance(answer, str) else json.dumps(answer, ensure_ascii=False)
