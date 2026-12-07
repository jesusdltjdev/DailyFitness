"""FIT `set` messages to catalog sets. Anything without an exact catalog match is left out."""

from garmin_fit_sdk import Decoder, Profile, Stream

from app.garmin.fit import fit_bytes
from app.schemas.strength import LoggedSet

MAX_SETS = 80
CATALOG_BY_GARMIN_NAME = {
    ("bench_press", "barbell_bench_press"): "bench_press",
    ("bench_press", "incline_dumbbell_bench_press"): "incline_dumbbell_press",
    ("shoulder_press", "overhead_barbell_press"): "overhead_press",
    ("shoulder_press", "barbell_shoulder_press"): "overhead_press",
    ("shoulder_press", "military_press"): "overhead_press",
    ("lateral_raise", "dumbbell_lateral_raise"): "lateral_raise",
    ("triceps_extension", "body_weight_dip"): "dip",
    ("triceps_extension", "weighted_dip"): "dip",
    ("triceps_extension", "triceps_pressdown"): "triceps_pushdown",
    ("triceps_extension", "rope_pressdown"): "triceps_pushdown",
    ("row", "barbell_row"): "barbell_row",
    ("pull_up", "lat_pulldown"): "lat_pulldown",
    ("pull_up", "wide_grip_lat_pulldown"): "lat_pulldown",
    ("pull_up", "pull_up"): "pull_up",
    ("squat", "barbell_back_squat"): "back_squat",
    ("squat", "leg_press"): "leg_press",
    ("deadlift", "romanian_deadlift"): "romanian_deadlift",
    ("lunge", "walking_lunge"): "walking_lunge",
    ("lunge", "walking_dumbbell_lunge"): "walking_lunge",
    ("curl", "dumbbell_biceps_curl"): "dumbbell_curl",
    ("curl", "standing_dumbbell_biceps_curl"): "dumbbell_curl",
}
# A missing weight means body weight only for these; elsewhere the set is unknown.
BODYWEIGHT = frozenset({"dip", "pull_up"})


def _first(value: object) -> object:
    return value[0] if isinstance(value, list) and value else value


def _logged(message: dict) -> LoggedSet | None:
    category = _first(message.get("category"))
    names = Profile["types"].get(f"{category}_exercise_name", {})
    subtype = _first(message.get("category_subtype"))
    name = names.get(subtype, names.get(str(subtype)))
    exercise_id = CATALOG_BY_GARMIN_NAME.get((category, name))
    reps, weight = message.get("repetitions"), message.get("weight")
    if weight is None and exercise_id in BODYWEIGHT:
        weight = 0.0
    if message.get("set_type") != "active" or exercise_id is None:
        return None
    if reps is None or weight is None or not (1 <= reps <= 100 and 0 <= weight <= 600):
        return None
    return LoggedSet(exercise_id=exercise_id, weight_kg=round(weight, 2), reps=reps)


def read_strength_sets(archive: bytes) -> tuple[LoggedSet, ...]:
    """Empty when the file cannot be fully read."""
    content = fit_bytes(archive)
    if content is None:
        return ()
    messages, errors = Decoder(Stream.from_byte_array(bytearray(content))).read()
    if errors:
        return ()
    sets = (_logged(m) for m in messages.get("set_mesgs", []))
    return tuple(s for s in sets if s is not None)[:MAX_SETS]
