"""Figures in the coach's text must be the athlete's numbers or stated by a cited chunk."""

from dataclasses import replace
from typing import Any

import pytest

from app.agent.coach import prompt_figures, run_coach
from app.agent.contracts import RetrievedChunk
from app.agent.figure_grounding import Figure, figures_in, normalize, ungrounded_figures
from app.agent.output_guardrails import figure_violations
from app.agent.session_plans import REFERRAL_NOTICE
from tests.evals.profiles import EVAL_CASES
from tests.fakes import FakeLLM, naive_draft
from tests.unit.test_coach_agent import chunk, draft, safety

CONTEXT = {case.eval_id: case.context for case in EVAL_CASES}["EVAL-04"]
SOURCE = "Duerme 7 horas o más. Reduce el volumen del 41 al 60 % durante 2 semanas."


def with_text(chunk_id: str, content: str) -> RetrievedChunk:
    return replace(chunk(chunk_id), content=content)


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Has dormido 4,25 horas.", [Figure("4.25", "h")]),
        ("Entre 30 y 40 minutos.", [Figure("30", "min"), Figure("40", "min")]),
        ("Mantén RPE 4.", [Figure("4", "RPE")]),
        ("Haz 3 series en Z4.", []),
    ],
)
def test_figures_are_numbers_with_a_unit_or_rpe(text: str, expected: list[Figure]) -> None:
    assert figures_in(normalize(text)) == expected


@pytest.mark.parametrize(
    ("text", "ungrounded"),
    [
        ("Conviene dormir 7 horas.", []),  # stated by the source
        ("Recorta un 50 % el volumen.", []),  # inside the source's range
        ("Has dormido 4,3 horas.", []),  # the athlete's 4.25 h, rounded
        ("Duerme menos de 6 horas.", [Figure("6", "h")]),
        ("Recorta un 70 % el volumen.", [Figure("70", "%")]),
        ("Descansa 2 días.", [Figure("2", "dias")]),  # 2 semanas is another unit
    ],
)
def test_a_figure_is_grounded_by_the_athlete_or_the_source(
    text: str, ungrounded: list[Figure]
) -> None:
    assert ungrounded_figures(text, SOURCE, known=(4.25, 12.0)) == ungrounded


def test_only_cited_chunks_ground_a_figure() -> None:
    evidence = [with_text("doc/a", "Sin cifras."), with_text("doc/b", SOURCE)]
    rationale = "Conviene dormir 7 horas."
    cited_a = draft(CONTEXT, coach_rationale=rationale, cited_chunk_ids=["doc/a"])
    cited_b = cited_a.model_copy(update={"cited_chunk_ids": ["doc/a", "doc/b"]})
    assert figure_violations(cited_a, evidence, ()) == [
        "UNGROUNDED_FIGURE: coach_rationale states 7 h, which is neither in the athlete's "
        "numbers nor in a cited chunk; remove it or cite the chunk that states it"
    ]
    assert figure_violations(cited_b, evidence, ()) == []


def test_the_referral_notice_is_safety_copy_not_a_claim() -> None:
    notice = draft(CONTEXT, coach_rationale=f"Hoy descansa. {REFERRAL_NOTICE}")
    assert figure_violations(notice, [with_text("doc/a", "Sin cifras.")], ()) == []


def test_prompt_figures_are_the_athlete_numbers_without_the_evidence() -> None:
    prompt = '{"metrics": {"sleep": 4.25, "run_s": 600}, "evidence": [{"content": 99}]}'
    assert prompt_figures(prompt) == (4.25, 600.0, 10.0)


def test_an_invented_figure_is_sent_back_for_repair() -> None:
    evidence = [with_text("doc/a", SOURCE), with_text("doc/b", "Sin cifras.")]
    rationales = iter(["Duerme menos de 5 horas esta semana.", "Conviene dormir 7 horas."])

    def respond(prompt: str) -> dict[str, Any]:
        return naive_draft(prompt) | {"coach_rationale": next(rationales)}

    llm = FakeLLM(respond)
    result = run_coach(CONTEXT, safety(), evidence, llm)
    assert result.outcome == "repaired"
    assert "UNGROUNDED_FIGURE: coach_rationale states 5 h" in llm.prompts[1]
    assert result.draft.coach_rationale == "Conviene dormir 7 horas."
