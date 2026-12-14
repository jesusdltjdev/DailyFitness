"""Non-MDR boundary (RNF-05, audit M3): the filter catches clinical terms in Spanish and
English and leaves ordinary sport vocabulary alone."""

import unicodedata

import pytest

from app.agent.output_guardrails import mentions_medical_terms


@pytest.mark.parametrize(
    ("text", "blocked"),
    [
        ("This may be a diagnosis of overtraining.", True),
        ("Consider this medication before running.", True),
        ("Take a drug for the pain.", True),
        ("Injury treatment is a physio matter.", True),
        ("Signs of an arrhythmia today.", True),
        ("Si tienes fiebre, descansa.", True),
        ("Con hipertensión, baja el ritmo.", True),
        ("Tu ansiedad previa a la carrera es normal.", True),
        ("Una depresión puede afectar al sueño.", True),
        ("Antecedentes de cardiopatía.", True),
        ("Tras el covid, vuelve despacio.", True),
        ("Con la gripe, no entrenes.", True),
        ("Una lesión cardiaca exige consulta.", True),
        ("Tu HRV está estable; mantén Z2.", False),
        ("Para prevenir una lesión muscular por volumen, baja un 10 %.", False),
        ("La lesión de la semana pasada ya no limita tu rodaje.", False),
        ("Rodaje suave de 40 min, ritmo conversacional.", False),
        ("Fuerza de tren superior con RPE 6 y pausas largas.", False),
        ("El pulso medio fue de 142 ppm en la tirada larga.", False),
        ("Hoy toca movilidad; cuida la hidratación y el sueño.", False),
        # Spanish sport vocabulary that contains an English stem (re-audit 2026-12-14).
        ("Tu frecuencia cardiaca en reposo está estable.", False),
        ("La deriva cardiaca sube con el calor; bebe agua.", False),
        ("Signs of cardiac arrest need a doctor.", True),
        ("Las lesiones cardiacas exigen consulta.", True),
        # Conditions the first list missed.
        ("Si tienes diabetes, ajusta los hidratos.", True),
        ("Con asma, calienta más despacio.", True),
        ("Tras un cáncer, vuelve poco a poco.", True),
        ("Si notas dolor en el pecho, para.", True),
        ("Stop if you feel chest pain.", True),
        ("Revisa tu plasma y el fantasma del sobreentrenamiento.", False),
    ],
)
def test_medical_terms_filter(text: str, blocked: bool) -> None:
    assert mentions_medical_terms(text) is blocked


@pytest.mark.parametrize(
    "text",
    [
        unicodedata.normalize("NFD", "Esto parece un diagnóstico."),
        unicodedata.normalize("NFD", "Toma un fármaco antes."),
        "Posible enferme​dad.",
        "Posible enferme­dad.",
        "Posible ｅｎｆｅｒｍｅｄａｄ.",
    ],
)
def test_unicode_variants_do_not_bypass_the_filter(text: str) -> None:
    """Decomposed accents, zero-width or soft-hyphen characters and full-width letters."""
    assert mentions_medical_terms(text)
