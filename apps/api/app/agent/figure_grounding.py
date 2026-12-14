"""Figures in the coach's Spanish text: numbers with a unit and RPE values.

A figure is grounded when it is one of the numbers the app sent the model (the athlete's
data) or a cited chunk states it, alone or inside a range ("del 41 al 60 %"). Text is
compared lowercase and without accents, with decimal commas read as points.
"""

import re
import unicodedata
from collections.abc import Iterable, Mapping
from dataclasses import dataclass

NUMBER = r"(\d+(?:[.,]\d+)?)"
UNITS: dict[str, str] = {
    "%": "%",
    "por ciento": "%",
    "minutos": "min",
    "minuto": "min",
    "min": "min",
    "horas": "h",
    "hora": "h",
    "h": "h",
    "segundos": "s",
    "s": "s",
    "km": "km",
    "kilometros": "km",
    "m": "m",
    "metros": "m",
    "g/kg": "g/kg",
    "g/h": "g/h",
    "gramos": "g",
    "g": "g",
    "kcal": "kcal",
    "lpm": "lpm",
    "ppm": "lpm",
    "bpm": "lpm",
    "semanas": "semanas",
    "semana": "semanas",
    "dias": "dias",
    "dia": "dias",
}
# Longest first, so "g/kg" wins over "g" and "minutos" over "min".
UNIT = "(" + "|".join(re.escape(u) for u in sorted(UNITS, key=len, reverse=True)) + r")(?![\w/])"
RANGE_RE = re.compile(
    rf"(?:del |entre )?{NUMBER}\s*(?:{UNIT}\s*)?(?:a|al|y|-|–)\s*{NUMBER}\s*{UNIT}"
)
VALUE_RE = re.compile(rf"(?<![\d.,]){NUMBER}\s*{UNIT}")
RPE_RE = re.compile(rf"\brpe\s*(?:de\s*)?{NUMBER}")
# A figure the model rewrote with fewer decimals (4.25 h as 4.3 h) is still the same figure.
ROUNDING_TOLERANCE = 0.051


@dataclass(frozen=True)
class Figure:
    """A number with its unit; unit "RPE" for effort values."""

    value: str
    unit: str

    def label(self) -> str:
        return f"{self.value} {self.unit}"


def normalize(text: str) -> str:
    """Lowercase, no accents, decimal commas as points."""
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"(\d),(\d)", r"\1.\2", plain.lower())


def to_number(raw: str) -> float:
    return float(raw.replace(",", "."))


def _fmt(value: float) -> str:
    return f"{value:g}"


def figures_in(text: str) -> list[Figure]:
    """Figures of normalized text, ranges expanded to both ends; RPE values last."""
    found: list[Figure] = []
    consumed: list[tuple[int, int]] = []
    for match in RANGE_RE.finditer(text):
        low, _, high, unit = match.groups()
        found += [Figure(_fmt(to_number(v)), UNITS[unit]) for v in (low, high)]
        consumed.append(match.span())
    for match in VALUE_RE.finditer(text):
        if not any(start <= match.start() < end for start, end in consumed):
            found.append(Figure(_fmt(to_number(match.group(1))), UNITS[match.group(2)]))
    found += [Figure(_fmt(to_number(m.group(1))), "RPE") for m in RPE_RE.finditer(text)]
    return found


def stated_in(text: str, figure: Figure) -> bool:
    """True when normalized text states the figure, alone or inside a range."""
    value = to_number(figure.value)
    if any(to_number(f.value) == value and f.unit == figure.unit for f in figures_in(text)):
        return True
    return any(
        to_number(m.group(1)) <= value <= to_number(m.group(3)) and UNITS[m.group(4)] == figure.unit
        for m in RANGE_RE.finditer(text)
    )


def numeric_leaves(
    value: object, key: str = "", skip: frozenset[str] = frozenset()
) -> Iterable[float]:
    """Every number of a JSON-like value; durations in seconds also as minutes."""
    if isinstance(value, Mapping):
        for name, item in value.items():
            if name not in skip:
                yield from numeric_leaves(item, str(name), skip)
    elif isinstance(value, list | tuple):
        for item in value:
            yield from numeric_leaves(item, key, skip)
    elif isinstance(value, int | float) and not isinstance(value, bool):
        yield float(value)
        if key.endswith("_s"):
            yield value / 60


def is_known(figure: Figure, known: Iterable[float]) -> bool:
    value = to_number(figure.value)
    return any(abs(value - k) <= ROUNDING_TOLERANCE for k in known)


def ungrounded_figures(text: str, sources: str, known: Iterable[float]) -> list[Figure]:
    """Figures of `text` that are neither a known number nor stated in `sources`."""
    plain, cited = normalize(text), normalize(sources)
    numbers = tuple(known)
    return [f for f in figures_in(plain) if not is_known(f, numbers) and not stated_in(cited, f)]
