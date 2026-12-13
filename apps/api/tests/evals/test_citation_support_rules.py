"""Rules of the citation-support check, without a database."""

import pytest

from tests.evals.citation_support import Term, is_supported, key_terms, normalize, sentences

CHUNK = normalize(
    "Puestas a punto que reducían el volumen del 41 al 60 % mejoraron el rendimiento. "
    "Rodaje suave en zona 2 y 2 o 3 sesiones de fuerza por semana; 1,5 a 10 km."
)


@pytest.mark.parametrize(
    ("sentence", "expected"),
    [
        ("Reduce un 50 % el volumen.", [Term("number", "50", "%")]),
        (
            "Entre 30 y 40 minutos.",
            [Term("number", "30", "min"), Term("number", "40", "min")],
        ),
        ("Toma 1,2 g/kg.", [Term("number", "1.2", "g/kg")]),
        ("Mantén RPE 4.", [Term("rpe", "4", "RPE")]),
        ("Corre en Z2.", [Term("zone", "Z2")]),
        ("Hoy, tirada larga.", [Term("session", "long_run")]),
        ("Haz 3 series cortas.", [Term("session", "interval_run")]),
        ("Escucha a tu cuerpo.", []),
    ],
)
def test_key_terms(sentence: str, expected: list[Term]) -> None:
    assert key_terms(sentence) == expected


@pytest.mark.parametrize(
    ("term", "supported"),
    [
        (Term("number", "41", "%"), True),
        (Term("number", "50", "%"), True),  # inside the 41-60 % range
        (Term("number", "70", "%"), False),
        (Term("number", "50", "min"), False),  # same figure, other unit
        (Term("number", "5", "km"), True),
        (Term("zone", "Z2"), True),
        (Term("zone", "Z4"), False),
        (Term("session", "easy_run"), True),
        (Term("session", "strength"), True),
        (Term("session", "mobility"), False),
        (Term("rpe", "4", "RPE"), False),
    ],
)
def test_is_supported(term: Term, supported: bool) -> None:
    assert is_supported(term, CHUNK) is supported


def test_referral_notice_is_not_checked() -> None:
    text = (
        "Descansa hoy. Si esta alteración de tus métricas persiste, "
        "consulta con un profesional sanitario."
    )
    assert sentences(text) == ["Descansa hoy."]
