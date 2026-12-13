"""Citation support (eval-rag): do the cited chunks back the key terms of the rationale?

Deterministic and lexical, no LLM judge. Rules (docs/backend/08-RAG_ARCHITECTURE_EVAL.md §7.5):

1. Only `coach_rationale` is checked, sentence by sentence; the fixed referral notice is
   safety copy, not an evidence claim, and is removed first.
2. Key terms come from a closed vocabulary: numbers with a unit, RPE values, heart rate
   zones and session kinds. Any other word is not checked.
3. A number or RPE that equals one of the prescription's own figures (session, physiology,
   nutrition, safety decision) is the athlete's data, not a claim: it is counted apart.
4. A term is supported when the text of at least one cited chunk contains it: a number
   with the same unit, either equal or inside a range the chunk states ("41 a 60 %"); the
   same zone; any synonym of the same session kind. Text is compared lowercase and without
   accents, with decimal commas read as points.
5. A case is fully supported when every cited chunk exists in the corpus and every checked
   term is supported. A rationale with no key terms proves nothing and is reported apart.
"""

import re
import unicodedata
from collections.abc import Iterable, Mapping
from dataclasses import dataclass

from app.agent.contracts import DailyPrescription
from app.agent.session_plans import REFERRAL_NOTICE
from app.domain.models import SafetyDecision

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
SENTENCE_END = re.compile(r"(?<=[.!?])\s+")
TEXT_FIELDS = {"coach_rationale", "session_title", "citations", "ai_disclaimer"}


@dataclass(frozen=True)
class Term:
    """One key term: kind is 'number', 'rpe', 'zone' or 'session'."""

    kind: str
    value: str
    unit: str = ""

    def label(self) -> str:
        return f"{self.value} {self.unit}".strip()


@dataclass(frozen=True)
class SupportResult:
    cited_in_corpus: bool
    supported: tuple[Term, ...]
    unsupported: tuple[Term, ...]
    own_figures: tuple[Term, ...]

    @property
    def checked(self) -> int:
        return len(self.supported) + len(self.unsupported)

    @property
    def fully_supported(self) -> bool:
        return self.cited_in_corpus and not self.unsupported


def normalize(text: str) -> str:
    """Lowercase, no accents, decimal commas as points."""
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"(\d),(\d)", r"\1.\2", plain.lower())


def _number(raw: str) -> float:
    return float(raw.replace(",", "."))


def _fmt(value: float) -> str:
    return f"{value:g}"


def number_terms(text: str) -> list[Term]:
    """Numbers with a unit, ranges expanded to both ends; RPE values; nothing else."""
    terms: list[Term] = []
    consumed: list[tuple[int, int]] = []
    for match in RANGE_RE.finditer(text):
        low, _, high, unit = match.groups()
        terms += [Term("number", _fmt(_number(v)), UNITS[unit]) for v in (low, high)]
        consumed.append(match.span())
    for match in VALUE_RE.finditer(text):
        if not any(start <= match.start() < end for start, end in consumed):
            terms.append(Term("number", _fmt(_number(match.group(1))), UNITS[match.group(2)]))
    terms += [Term("rpe", _fmt(_number(m.group(1))), "RPE") for m in RPE_RE.finditer(text)]
    return terms


def key_terms(sentence: str) -> list[Term]:
    text = normalize(sentence)
    zones = [Term("zone", f"Z{m.group(1)}") for m in ZONE_RE.finditer(text)]
    kinds = [Term("session", kind) for kind, pattern in KIND_RES.items() if pattern.search(text)]
    return number_terms(text) + zones + kinds


def sentences(rationale: str) -> list[str]:
    text = rationale.replace(REFERRAL_NOTICE, "").strip()
    return [part for part in SENTENCE_END.split(text) if part]


def _numeric_leaves(value: object, key: str = "") -> Iterable[float]:
    if isinstance(value, Mapping):
        for name, item in value.items():
            if name not in TEXT_FIELDS:
                yield from _numeric_leaves(item, str(name))
    elif isinstance(value, list | tuple):
        for item in value:
            yield from _numeric_leaves(item, key)
    elif isinstance(value, int | float) and not isinstance(value, bool):
        yield float(value)
        if key.endswith("_s"):
            yield value / 60


def own_figures(prescription: DailyPrescription, safety: SafetyDecision) -> set[float]:
    """Every figure the app itself computed for this day, rounded to one decimal."""
    dumped = prescription.model_dump(mode="json")
    safety_figures = (safety.max_allowed_rpe, safety.volume_reduction_pct)
    return {round(v, 1) for v in [*_numeric_leaves(dumped), *safety_figures]}


def chunk_values(text: str) -> tuple[set[tuple[float, str]], list[tuple[float, float, str]]]:
    """Single values and ranges a chunk states, with their unit."""
    values = {(_number(t.value), t.unit) for t in number_terms(text)}
    ranges = [
        (_number(m.group(1)), _number(m.group(3)), UNITS[m.group(4)])
        for m in RANGE_RE.finditer(text)
    ]
    return values, ranges


def is_supported(term: Term, cited_text: str) -> bool:
    if term.kind == "session":
        return bool(KIND_RES[term.value].search(cited_text))
    if term.kind == "zone":
        digit = term.value[1]
        return bool(re.search(rf"\b(?:z|zona\s*){digit}\b", cited_text))
    value = _number(term.value)
    values, ranges = chunk_values(cited_text)
    return (value, term.unit) in values or any(
        low <= value <= high and unit == term.unit for low, high, unit in ranges
    )


def citation_support(
    prescription: DailyPrescription, safety: SafetyDecision, corpus: Mapping[str, str]
) -> SupportResult:
    """Applies the rules of the module docstring to one served prescription."""
    cited = [c.chunk_id for c in prescription.citations]
    cited_text = normalize(" ".join(corpus.get(cid, "") for cid in cited))
    figures = own_figures(prescription, safety)
    supported: list[Term] = []
    unsupported: list[Term] = []
    own: list[Term] = []
    for sentence in sentences(prescription.coach_rationale):
        for term in key_terms(sentence):
            if term.kind in ("number", "rpe") and round(_number(term.value), 1) in figures:
                own.append(term)
            elif is_supported(term, cited_text):
                supported.append(term)
            else:
                unsupported.append(term)
    return SupportResult(
        cited_in_corpus=bool(cited) and all(cid in corpus for cid in cited),
        supported=tuple(supported),
        unsupported=tuple(unsupported),
        own_figures=tuple(own),
    )
