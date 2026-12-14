"""Non-MDR boundary (RNF-05, audit M3): the filter catches clinical terms in Spanish and
English and leaves ordinary sport vocabulary alone."""

import pytest

from app.agent.output_guardrails import MEDICAL_TERMS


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
    ],
)
def test_medical_terms_filter(text: str, blocked: bool) -> None:
    assert bool(MEDICAL_TERMS.search(text)) is blocked
