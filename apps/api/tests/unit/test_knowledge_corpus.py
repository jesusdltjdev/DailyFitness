"""knowledge/ is well formed and fits the schema. No model and no database needed."""

import re
from pathlib import Path

import yaml

from scripts.ingest_knowledge import (
    KNOWLEDGE_DIR,
    load_chunks,
    load_templates,
    parse_document,
    parse_reference,
)

CHUNKS = load_chunks()
TEMPLATES = load_templates()
DOMAINS = {"running", "strength", "hybrid", "recovery_nutrition"}
EVIDENCE = {"consensus", "meta_analysis", "rct", "guideline"}


def test_corpus_size_and_domain_coverage() -> None:
    assert 15 <= len({c.source_slug for c in CHUNKS}) <= 25
    assert {c.domain for c in CHUNKS} == DOMAINS


def test_chunks_satisfy_schema_constraints() -> None:
    assert len({c.chunk_id for c in CHUNKS}) == len(CHUNKS)
    for chunk in CHUNKS:
        assert re.fullmatch(r"[a-z0-9_/-]{4,128}", chunk.chunk_id)
        assert chunk.evidence_level in EVIDENCE, chunk.chunk_id
        # The upper bound keeps passages under the model's 512 token window.
        assert 30 <= len(chunk.content) <= 1500, chunk.chunk_id
        assert chunk.passage.startswith("passage: ")


def test_every_chunk_cites_a_pubmed_record() -> None:
    for chunk in CHUNKS:
        assert chunk.references, chunk.chunk_id
        assert all(re.fullmatch(r"\d{7,9}", ref["pmid"]) for ref in chunk.references)


def test_templates_match_the_documented_catalog() -> None:
    assert {t.template_key: set(t.target_domains) for t in TEMPLATES} == {
        "veto_critical_hrv_sleep": {"recovery_nutrition", "running"},
        "overload_acwr_spike": {"running", "strength", "hybrid"},
        "modulate_z2_cardiac_drift": {"running", "recovery_nutrition"},
        "hybrid_interference_spacing": {"hybrid", "strength", "running"},
        "optimal_quality_running": {"running", "recovery_nutrition"},
        "double_session_fueling": {"hybrid", "recovery_nutrition"},
        "long_run_cho_protocol": {"running", "recovery_nutrition"},
        "reds_energy_floor_guard": {"recovery_nutrition"},
        "cold_start_calibration": {"running", "strength", "recovery_nutrition"},
        "planned_rest_adherence": {"recovery_nutrition", "hybrid"},
        "strength_progression_dosing": {"strength"},
        "training_block_periodization": {"running", "hybrid", "strength"},
        "race_goal_5k": {"running"},
        "race_goal_half_marathon": {"running", "recovery_nutrition"},
        "race_goal_marathon": {"running", "recovery_nutrition"},
        "race_goal_hyrox": {"hybrid", "running", "strength"},
    }
    assert all(t.query.startswith("query: ") for t in TEMPLATES)


def test_frontmatter_is_valid_yaml_and_matches_the_parser() -> None:
    """GitHub renders the frontmatter as YAML; the line parser must read the same values."""
    for path in sorted(KNOWLEDGE_DIR.glob("*.md")):
        frontmatter = path.read_text(encoding="utf-8").split("---\n", 2)[1]
        meta = yaml.safe_load(frontmatter)
        assert set(meta) == {"title", "domain", "evidence_level", "refs"}, path.name
        chunk = parse_document(path)[0]
        assert (chunk.source_title, chunk.domain, chunk.evidence_level) == (
            meta["title"],
            meta["domain"],
            meta["evidence_level"],
        ), path.name
        assert chunk.references == tuple(parse_reference(ref) for ref in meta["refs"]), path.name


def test_parser_unquotes_titles_with_colons_and_reads_the_refs_list(tmp_path: Path) -> None:
    doc = tmp_path / "ejemplo.md"
    doc.write_text(
        "---\n"
        'title: "Preparar un 5K: intensidad"\n'
        "domain: running\n"
        "evidence_level: rct\n"
        "refs:\n"
        '  - "12345678 | Autor A. Revista. 2020 | 10.1/abc"\n'
        '  - "87654321 | Autor B. Revista. 2021 | -"\n'
        "---\n\n## Sección uno\nTexto.\n",
        encoding="utf-8",
    )
    [chunk] = parse_document(doc)
    assert chunk.source_title == "Preparar un 5K: intensidad"
    assert chunk.chunk_id == "ejemplo/seccion-uno"
    assert chunk.references == (
        {"pmid": "12345678", "citation": "Autor A. Revista. 2020", "doi": "10.1/abc"},
        {"pmid": "87654321", "citation": "Autor B. Revista. 2021", "doi": None},
    )
