"""Contract details the fuzzer found: documented 400 and the wall-clock sleep times."""

from app.main import create_app
from app.schemas.biometrics import NightEntry


def test_malformed_body_status_is_documented_on_every_operation_with_a_body() -> None:
    paths = create_app().openapi()["paths"]
    for path, operations in paths.items():
        for method, operation in operations.items():
            if "requestBody" not in operation:
                continue
            assert "400" in operation["responses"], f"{method} {path}"


def test_sleep_times_are_not_declared_as_offset_date_times() -> None:
    properties = NightEntry.model_json_schema()["properties"]
    for name in ("sleep_start_local", "sleep_end_local"):
        formats = {option.get("format") for option in properties[name]["anyOf"]}
        assert "date-time" not in formats
