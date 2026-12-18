"""Heart rate zones and session types in the coach's Spanish text (closed vocabulary).

A term is grounded when a cited chunk names it: the same zone ("Z2" or "zona 2"), or any
synonym of the same session type. Text is compared with `figure_grounding.normalize`.
Figures (numbers with a unit, RPE) are checked apart, in `figure_grounding`.
"""

import re
from dataclasses import dataclass

from app.agent.figure_grounding import normalize

ZONE_RE = re.compile(r"\b(?:z|zona\s*)([1-5])\b")
KIND_SYNONYMS: dict[str, tuple[str, ...]] = {
    "rest": (r"descans\w*",),
    "easy_run": (r"rodajes?", r"trote", r"carrera suave"),
    "quality_run": (r"umbral", r"tempo"),
    "interval_run": (r"series", r"intervalos?", r"intervalicos?"),
    "long_run": (r"tiradas? largas?", r"rodajes? largos?", r"salidas? largas?"),
    "strength": (r"fuerza", r"pesas"),
    "mobility": (r"movilidad", r"estiramientos?"),
}
KIND_RES = {
    kind: re.compile(r"\b(?:" + "|".join(words) + r")\b") for kind, words in KIND_SYNONYMS.items()
}


@dataclass(frozen=True)
class NamedTerm:
    """A zone ("Z4") or a session type ("interval_run") and the word that named it."""

    kind: str
    value: str
    word: str


def terms_in(text: str) -> list[NamedTerm]:
    """Zones, then session types, of normalized text; each session type once."""
    zones = [NamedTerm("zone", f"Z{m.group(1)}", m.group(0)) for m in ZONE_RE.finditer(text)]
    kinds = [
        NamedTerm("session", kind, match.group(0))
        for kind, pattern in KIND_RES.items()
        if (match := pattern.search(text))
    ]
    return zones + kinds


def term_stated_in(text: str, term: NamedTerm) -> bool:
    """True when normalized text names the zone or a synonym of the session type."""
    if term.kind == "session":
        return bool(KIND_RES[term.value].search(text))
    return bool(re.search(rf"\b(?:z|zona\s*){term.value[1]}\b", text))


def ungrounded_terms(
    text: str, sources: str, exempt: frozenset[str] = frozenset()
) -> list[NamedTerm]:
    """Terms of `text` that `sources` does not name; `exempt` values are never reported."""
    cited = normalize(sources)
    found: dict[str, NamedTerm] = {}
    for term in terms_in(normalize(text)):
        if term.value not in exempt:
            found.setdefault(term.value, term)
    return [term for term in found.values() if not term_stated_in(cited, term)]
