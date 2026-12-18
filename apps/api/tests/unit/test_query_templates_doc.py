"""The query-template catalogue in docs/backend/03-DATABASE_SCHEMA_RLS.md lists every template
of knowledge/query_templates.json with the same target domains, so the doc cannot drift."""

import json
import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[4]
DOC = REPO_ROOT / "docs/backend/03-DATABASE_SCHEMA_RLS.md"
TEMPLATES = REPO_ROOT / "knowledge/query_templates.json"
ROW = re.compile(r"^\| `([a-z0-9_]+)` \| `\{([a-z_, ]+)\}` \|", re.MULTILINE)
CATALOGUE = re.compile(
    r"^### Catálogo de Plantillas Deterministas.*?(?=^## )", re.MULTILINE | re.DOTALL
)


def documented() -> dict[str, set[str]]:
    section = CATALOGUE.search(DOC.read_text(encoding="utf-8"))
    assert section, "the template catalogue is missing from the schema doc"
    return {key: set(re.split(r",\s*", domains)) for key, domains in ROW.findall(section.group(0))}


def in_code() -> dict[str, set[str]]:
    rows = json.loads(TEMPLATES.read_text(encoding="utf-8"))
    return {row["template_key"]: set(row["target_domains"]) for row in rows}


def test_doc_lists_every_template_of_the_json() -> None:
    doc, code = documented(), in_code()
    assert set(doc) == set(code), (
        f"doc-only: {sorted(set(doc) - set(code))}, json-only: {sorted(set(code) - set(doc))}"
    )
    assert len(doc) == len(code)


def test_doc_target_domains_match_the_json() -> None:
    doc, code = documented(), in_code()
    assert {key: doc[key] for key in code} == code
