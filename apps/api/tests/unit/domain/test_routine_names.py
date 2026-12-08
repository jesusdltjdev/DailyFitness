from app.domain.models import MuscleGroup
from app.domain.routine_names import lettered_name, routine_base_name

LEGS = MuscleGroup.PIERNA
BACK = MuscleGroup.ESPALDA
CHEST = MuscleGroup.PECHO_HOMBRO


def test_one_or_two_groups_name_the_routine_busiest_first() -> None:
    assert routine_base_name((LEGS, LEGS)) == "Pierna y glúteo"
    assert routine_base_name((BACK, CHEST, CHEST)) == "Pecho y hombro + Espalda"


def test_three_groups_are_full_body() -> None:
    assert routine_base_name((LEGS, BACK, CHEST)) == "Cuerpo completo"


def test_the_next_free_letter_is_taken() -> None:
    assert lettered_name("Espalda", current=None, taken=set()) == "Espalda · A"
    assert lettered_name("Espalda", current=None, taken={"Espalda · A"}) == "Espalda · B"


def test_editing_keeps_the_letter_while_the_groups_hold() -> None:
    assert lettered_name("Espalda", current="Espalda · C", taken=set()) == "Espalda · C"
    assert lettered_name("Espalda", current="Torso", taken=set()) == "Espalda · A"
