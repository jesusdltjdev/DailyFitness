"""Invented FIT files."""

import io
import zipfile

from garmin_fit_sdk import Encoder, Profile

from app.garmin.strength_sets import CATALOG_BY_GARMIN_NAME, read_strength_sets
from app.services.exercise_catalog import CATALOG


def code(category: str, name: str) -> int:
    names = Profile["types"][f"{category}_exercise_name"]
    return int(next(key for key, value in names.items() if value == name))


def set_zip(*sets: tuple[str, str, int, float | None]) -> bytes:
    encoder = Encoder()
    encoder.write_mesg({"mesg_num": Profile["mesg_num"]["FILE_ID"], "type": "activity"})
    for index, (category, name, reps, weight) in enumerate(sets):
        message = {
            "mesg_num": Profile["mesg_num"]["SET"],
            "message_index": index,
            "set_type": "active",
            "category": [category],
            "category_subtype": [code(category, name)],
            "repetitions": reps,
        }
        encoder.write_mesg(message if weight is None else message | {"weight": weight})
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as files:
        files.writestr("1_ACTIVITY.fit", bytes(encoder.close()))
    return buffer.getvalue()


def test_every_mapping_names_a_real_fit_exercise_and_a_catalog_id() -> None:
    for (category, name), exercise_id in CATALOG_BY_GARMIN_NAME.items():
        assert code(category, name) >= 0
        assert exercise_id in CATALOG


def test_only_catalog_mappable_sets_are_read() -> None:
    sets = read_strength_sets(
        set_zip(
            ("bench_press", "barbell_bench_press", 8, 80.0),
            ("bench_press", "dumbbell_floor_press", 8, 20.0),
            ("pull_up", "pull_up", 6, None),
            ("squat", "leg_press", 10, None),
        )
    )

    assert [(s.exercise_id, s.reps, s.weight_kg) for s in sets] == [
        ("bench_press", 8, 80.0),
        ("pull_up", 6, 0.0),
    ]


def test_an_unreadable_file_has_no_sets() -> None:
    assert read_strength_sets(b"not a zip") == ()
