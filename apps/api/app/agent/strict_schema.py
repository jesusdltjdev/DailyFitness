"""Strict structured-output schema from a Pydantic model.

Strict mode (constrained decoding on Groq and OpenAI-style providers) accepts a JSON Schema
subset: every property required, `additionalProperties: false` on every object, an optional
value written as a union with null. Bounds such as `minimum`, `maxLength` or `minItems` are not
part of the documented subset, so they are dropped here: Pydantic still enforces them when the
draft is parsed, and the output guardrails check the rest.
"""

from collections.abc import Sequence
from typing import Any

from pydantic import BaseModel

_KEPT = frozenset({"type", "enum", "items", "properties"})


def strict_json_schema(model: type[BaseModel], first: Sequence[str] = ()) -> dict[str, Any]:
    """The model's schema reduced to the strict subset, `$ref`s inlined.

    `first` names root properties that come before the rest: under constrained decoding the
    model writes the fields in schema order.
    """
    source = model.model_json_schema()
    schema = _strict(source, source.get("$defs", {}))
    properties = schema["properties"]
    ordered = [*first, *(name for name in properties if name not in first)]
    schema["properties"] = {name: properties[name] for name in ordered}
    schema["required"] = ordered
    return schema


def _strict(node: dict[str, Any], defs: dict[str, Any]) -> dict[str, Any]:
    if ref := node.get("$ref"):
        return _strict(defs[ref.removeprefix("#/$defs/")], defs)
    if options := node.get("anyOf"):
        return _nullable(options, defs)
    out = {key: value for key, value in node.items() if key in _KEPT}
    if "items" in out:
        out["items"] = _strict(out["items"], defs)
    if "properties" in out:
        out["properties"] = {name: _strict(sub, defs) for name, sub in out["properties"].items()}
        out["required"] = list(out["properties"])
        out["additionalProperties"] = False
    return out


def _nullable(options: list[dict[str, Any]], defs: dict[str, Any]) -> dict[str, Any]:
    """`X | None` becomes X with `"type": [<X's type>, "null"]`; other unions are refused."""
    values = [option for option in options if option.get("type") != "null"]
    if len(values) != 1 or len(values) == len(options):
        raise ValueError("only `X | None` unions are supported in a strict schema")
    value = _strict(values[0], defs)
    if not isinstance(value.get("type"), str):
        raise ValueError("a nullable value needs a single JSON type")
    return {**value, "type": [value["type"], "null"]}
