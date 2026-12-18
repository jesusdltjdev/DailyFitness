"""Zones and session types in the coach's text must be named by a cited chunk (#305).

Case | Input | Expected
Supported | the term is in a cited chunk | accepted
Unsupported | the term is in no cited chunk | repair; the hint names the chunks that state it
Repeated | unsupported twice, nothing else wrong | trimmed: those sentences are dropped
Repeated | unsupported twice, and a safety fault | fallback, citing chunks that name its terms
Safety | P0 profile, unsupported twice | fallback still rest or active recovery, Z1 at most
"""

from dataclasses import replace
from typing import Any

import pytest

from app.agent.coach import run_coach, supporting_ids
from app.agent.contracts import RetrievedChunk
from app.agent.figure_grounding import normalize
from app.agent.output_guardrails import check_draft, term_violations, trim_ungrounded
from app.agent.session_plans import REFERRAL_NOTICE, ZONE_RANK, peak_zone
from app.agent.term_grounding import NamedTerm, terms_in, ungrounded_terms
from app.domain.models import SafetyFlag
from tests.evals.profiles import EVAL_CASES
from tests.fakes import FakeLLM, naive_draft
from tests.unit.test_coach_agent import chunk, draft, safety

CONTEXT = {case.eval_id: case.context for case in EVAL_CASES}["EVAL-04"]
ZONES = "El trabajo en zona 2 construye la base aeróbica; los rodajes suaves la mantienen."
SLEEP = "Dormir 7 horas o más mejora la recuperación."
MOBILITY = "La movilidad suave ayuda a recuperar sin sumar fatiga."


def with_text(chunk_id: str, content: str) -> RetrievedChunk:
    return replace(chunk(chunk_id), content=content)


@pytest.mark.parametrize(
    ("text", "values"),
    [
        ("Hoy haces intervalos en Z4.", ["Z4", "interval_run"]),
        ("Trabaja en zona 2 y luego Z2 otra vez.", ["Z2", "Z2"]),
        ("Una tirada larga y fuerza.", ["long_run", "strength"]),
        ("Duerme bien esta noche.", []),
    ],
)
def test_terms_are_zones_and_session_types(text: str, values: list[str]) -> None:
    assert [t.value for t in terms_in(normalize(text))] == values


@pytest.mark.parametrize(
    ("text", "ungrounded"),
    [
        ("Rueda en Z2 con un rodaje.", []),  # the source names zona 2 and rodajes
        ("Tus series en Z4 esperan.", ["series", "z4"]),
        ("Zona 4 y luego Z4.", ["zona 4"]),  # one report per zone
    ],
)
def test_a_term_is_grounded_only_by_the_source(text: str, ungrounded: list[str]) -> None:
    assert sorted(t.word for t in ungrounded_terms(text, ZONES)) == sorted(ungrounded)


def test_exempt_terms_are_never_reported() -> None:
    assert ungrounded_terms("Has elegido descansar hoy.", SLEEP, frozenset({"rest"})) == []
    assert [t.value for t in ungrounded_terms("Has elegido descansar hoy.", SLEEP)] == ["rest"]


def test_only_cited_chunks_ground_a_term_and_the_hint_names_the_others() -> None:
    evidence = [with_text("doc/a", SLEEP), with_text("doc/b", ZONES)]
    rationale = "Un rodaje suave te ayuda a recuperar."
    cited_a = draft(CONTEXT, coach_rationale=rationale, cited_chunk_ids=["doc/a"])
    cited_b = cited_a.model_copy(update={"cited_chunk_ids": ["doc/a", "doc/b"]})

    assert term_violations(cited_a, evidence) == [
        "UNGROUNDED_TERM: coach_rationale names rodaje, which no cited chunk states; the app "
        "already shows the session, so remove it or cite the chunk that states it; retrieved "
        "chunks that state it: rodaje (doc/b)"
    ]
    assert term_violations(cited_b, evidence) == []


def test_the_referral_notice_is_not_checked() -> None:
    notice = draft(CONTEXT, coach_rationale=f"Prioriza el sueño. {REFERRAL_NOTICE}")
    assert term_violations(notice, [with_text("doc/a", SLEEP)]) == []


def test_supported_terms_are_accepted() -> None:
    evidence = [with_text("doc/a", ZONES), with_text("doc/b", SLEEP)]

    def respond(prompt: str) -> dict[str, Any]:
        return naive_draft(prompt) | {"coach_rationale": "El trabajo en Z2 es tu base aeróbica."}

    assert run_coach(CONTEXT, safety(), evidence, FakeLLM(respond)).outcome == "accepted"


def test_an_unsupported_term_is_sent_back_for_repair() -> None:
    evidence = [with_text("doc/a", SLEEP), with_text("doc/b", ZONES)]
    rationales = iter(["Tus intervalos en Z4 marcan el día.", "Dormir 7 horas te recupera."])

    def respond(prompt: str) -> dict[str, Any]:
        return naive_draft(prompt) | {"coach_rationale": next(rationales)}

    llm = FakeLLM(respond)
    result = run_coach(CONTEXT, safety(), evidence, llm)

    assert result.outcome == "repaired"
    assert "UNGROUNDED_TERM: coach_rationale names z4, intervalos" in llm.prompts[1]
    assert result.draft.coach_rationale == "Dormir 7 horas te recupera."


def test_a_repeated_unsupported_term_falls_back_with_supporting_citations() -> None:
    evidence = [with_text("doc/a", SLEEP), with_text("doc/b", ZONES), with_text("doc/c", MOBILITY)]
    p0 = safety(SafetyFlag.SEVERE_BIOMETRIC_ANOMALY, zone="Z1", rpe=3)

    def respond(prompt: str) -> dict[str, Any]:
        return naive_draft(prompt) | {"coach_rationale": "Hoy toca series en Z5 a tope."}

    result = run_coach(CONTEXT, p0, evidence, FakeLLM(respond))

    assert result.outcome == "fallback"
    assert any(v.startswith("UNGROUNDED_TERM") for v in result.violations)
    # The fallback is mobility: the chunk that names it comes first.
    assert result.draft.cited_chunk_ids == ["doc/c", "doc/a"]
    assert result.draft.decision_status in ("rest", "active_recovery")
    assert peak_zone(result.draft) <= ZONE_RANK["Z1"]
    assert check_draft(result.draft, CONTEXT, p0) == []
    assert term_violations(result.draft, evidence) == []


def test_a_last_draft_with_only_ungrounded_sentences_wrong_is_trimmed() -> None:
    evidence = [with_text("doc/a", SLEEP), with_text("doc/b", ZONES)]
    rationale = "Dormir 7 horas te recupera. Tus series en Z4 marcan el día. Cuida la comida."

    def respond(prompt: str) -> dict[str, Any]:
        return naive_draft(prompt) | {"coach_rationale": rationale}

    result = run_coach(CONTEXT, safety(), evidence, FakeLLM(respond))

    assert result.outcome == "trimmed"
    assert result.draft.coach_rationale == "Dormir 7 horas te recupera. Cuida la comida."
    assert [v.split(":")[0] for v in result.violations] == ["UNGROUNDED_TERM"]


def test_nothing_left_after_trimming_falls_back() -> None:
    def respond(prompt: str) -> dict[str, Any]:
        return naive_draft(prompt) | {"coach_rationale": "Tus series en Z4 marcan el día."}

    result = run_coach(CONTEXT, safety(), [with_text("doc/a", SLEEP)], FakeLLM(respond))

    assert result.outcome == "fallback"


def test_a_structural_fault_is_never_trimmed_away() -> None:
    p0 = safety(SafetyFlag.SEVERE_BIOMETRIC_ANOMALY, zone="Z1", rpe=3)
    rationale = "Dormir 7 horas te recupera. Tus series en Z4 marcan el día."

    def respond(prompt: str) -> dict[str, Any]:
        return naive_draft(prompt) | {"coach_rationale": rationale}

    result = run_coach(CONTEXT, p0, [with_text("doc/a", SLEEP)], FakeLLM(respond))

    assert result.outcome == "fallback"
    assert result.draft.decision_status in ("rest", "active_recovery")


def test_trimming_keeps_the_referral_notice_out_of_the_check() -> None:
    rationale = f"Prioriza el sueño. Haz series en Z4. {REFERRAL_NOTICE}"
    noted = draft(CONTEXT, coach_rationale=rationale)
    trimmed = trim_ungrounded(noted, [with_text("doc/a", SLEEP)], ())
    assert trimmed is not None and trimmed.coach_rationale == "Prioriza el sueño."


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Haz movilidad suave.", ["doc/c", "doc/a"]),
        ("Un rodaje y movilidad.", ["doc/b", "doc/c"]),
        ("Prioriza el sueño.", ["doc/a", "doc/b"]),  # no terms: retrieval order
        ("Un rodaje en zona 2.", ["doc/b", "doc/a"]),  # doc/b names both
    ],
)
def test_supporting_ids_cover_the_terms_first(text: str, expected: list[str]) -> None:
    evidence = [with_text("doc/a", SLEEP), with_text("doc/b", ZONES), with_text("doc/c", MOBILITY)]
    assert supporting_ids(text, evidence, 2) == expected


def test_named_term_keeps_the_word_that_named_it() -> None:
    assert terms_in(normalize("Zona 3."))[0] == NamedTerm("zone", "Z3", "zona 3")
