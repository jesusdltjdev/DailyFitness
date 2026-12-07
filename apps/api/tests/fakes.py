"""Offline stand-ins for the LLM. No network, fully deterministic."""

import json
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from app.agent.contracts import LLMProviderName

INVENTED_CHUNK_ID = "invented/not-in-the-corpus"


def naive_draft(user_prompt: str) -> dict[str, Any]:
    """Keeps the planned session whatever the metrics say and cites one invented chunk.

    The worst plausible model: every safety outcome must come from the guardrails.
    """
    payload = json.loads(user_prompt.split("\n\n", 1)[0])
    blocks = payload["planned_session"]["blocks"]
    disciplines = {b["discipline"] for b in blocks} - {"mobility"}
    return {
        "decision_status": "maintain_plan" if blocks else "rest",
        "discipline": "hybrid" if len(disciplines) > 1 else next(iter(disciplines), "rest"),
        "session_title": "Sesión del plan" if blocks else "Descanso",
        "target_intensity": "Según el plan",
        "workout_blocks": blocks,
        "coach_rationale": "Mantén lo previsto para hoy y escucha a tu cuerpo.",
        "cited_chunk_ids": [e["chunk_id"] for e in payload["evidence"][:2]] + [INVENTED_CHUNK_ID],
    }


@dataclass
class FakeLLM:
    """Answers with `respond(user_prompt)`; records every prompt it receives."""

    respond: Callable[[str], dict[str, Any] | str] = naive_draft
    provider: LLMProviderName = "gemini"
    model: str = "fake-model"
    prompts: list[str] = field(default_factory=list)
    usage: dict[str, int] = field(default_factory=dict)

    def complete_json(self, system: str, user: str, schema: dict[str, Any]) -> str:
        self.prompts.append(user)
        answer = self.respond(user)
        return answer if isinstance(answer, str) else json.dumps(answer, ensure_ascii=False)
