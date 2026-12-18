"""Embeds knowledge/ and the deterministic query templates, then upserts them into Postgres.

Runs offline with the owner role. It never deletes: rows that no longer exist in knowledge/
are only reported.

Usage: uv run --group ingest python scripts/ingest_knowledge.py
"""

import hashlib
import json
import os
import re
import sys
import unicodedata
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path

import psycopg
from psycopg.types.json import Jsonb

KNOWLEDGE_DIR = Path(__file__).resolve().parents[3] / "knowledge"
TEMPLATES_FILE = "query_templates.json"
MODEL = "intfloat/multilingual-e5-small"
MODEL_REVISION = "614241f622f53c4eeff9890bdc4f31cfecc418b3"
DIMENSIONS = 384
MAX_TOKENS = 512
# One item of the `refs:` list in a knowledge/ frontmatter.
REF_ITEM = "  - "

# Takes already-prefixed texts, returns one L2-normalised vector per text.
Embedder = Callable[[Sequence[str]], list[list[float]]]


@dataclass(frozen=True)
class Chunk:
    chunk_id: str
    source_slug: str
    source_title: str
    domain: str
    section_title: str
    evidence_level: str
    content: str
    references: tuple[dict[str, str | None], ...]

    @property
    def passage(self) -> str:
        return f"passage: {self.source_title}. {self.section_title}. {self.content}"

    @property
    def content_hash(self) -> str:
        return hashlib.sha256(f"{self.source_slug}\n{self.passage}".encode()).hexdigest()


@dataclass(frozen=True)
class QueryTemplate:
    template_key: str
    target_domains: list[str]
    query_text: str
    lexical_query: str

    @property
    def query(self) -> str:
        return f"query: {self.query_text}"


def slugify(text: str) -> str:
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_text.lower()).strip("-")


def parse_reference(line: str) -> dict[str, str | None]:
    pmid, citation, doi = (part.strip() for part in line.split("|"))
    return {"pmid": pmid, "citation": citation, "doi": None if doi == "-" else doi}


def unquote(value: str) -> str:
    """Strips the double quotes that keep the frontmatter valid YAML (no escapes are used)."""
    value = value.strip()
    return value[1:-1] if len(value) >= 2 and value[0] == value[-1] == '"' else value


def parse_document(path: Path) -> list[Chunk]:
    """One chunk per `## ` section; the frontmatter applies to all of them.

    The frontmatter is valid YAML (quoted strings and a `refs:` list), read line by line so
    ingestion needs no YAML dependency.
    """
    _, frontmatter, body = path.read_text(encoding="utf-8").split("---\n", 2)
    fields: dict[str, str] = {}
    references = []
    for line in frontmatter.strip().splitlines():
        if line.startswith(REF_ITEM):
            references.append(parse_reference(unquote(line.removeprefix(REF_ITEM))))
            continue
        key, value = line.split(":", 1)
        if key != "refs":
            fields[key] = unquote(value)

    chunks = []
    for section in re.split(r"^## ", body, flags=re.MULTILINE)[1:]:
        title, content = section.split("\n", 1)
        chunks.append(
            Chunk(
                chunk_id=f"{path.stem}/{slugify(title)}",
                source_slug=path.stem,
                source_title=fields["title"],
                domain=fields["domain"],
                section_title=title.strip(),
                evidence_level=fields["evidence_level"],
                content=content.strip(),
                references=tuple(references),
            )
        )
    return chunks


def load_chunks(directory: Path = KNOWLEDGE_DIR) -> list[Chunk]:
    return [chunk for path in sorted(directory.glob("*.md")) for chunk in parse_document(path)]


def load_templates(directory: Path = KNOWLEDGE_DIR) -> list[QueryTemplate]:
    raw = json.loads((directory / TEMPLATES_FILE).read_text(encoding="utf-8"))
    return [QueryTemplate(**item) for item in raw]


def to_vector(values: list[float]) -> str:
    if len(values) != DIMENSIONS:
        raise ValueError(f"Expected {DIMENSIONS} dimensions, got {len(values)}")
    return "[" + ",".join(f"{value:.8f}" for value in values) + "]"


UPSERT_CHUNK = """
INSERT INTO knowledge_chunks AS k (
    chunk_id, source_slug, source_title, domain, section_title, evidence_level,
    content, content_hash, metadata, embedding, embedding_model
) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::vector, %s)
ON CONFLICT (chunk_id) DO UPDATE SET
    source_title = excluded.source_title, domain = excluded.domain,
    section_title = excluded.section_title, evidence_level = excluded.evidence_level,
    content = excluded.content, content_hash = excluded.content_hash,
    metadata = excluded.metadata, embedding = excluded.embedding,
    embedding_model = excluded.embedding_model, updated_at = now()
WHERE (k.content_hash, k.metadata, k.domain, k.evidence_level, k.embedding_model)
    IS DISTINCT FROM (excluded.content_hash, excluded.metadata, excluded.domain,
                      excluded.evidence_level, excluded.embedding_model)
"""

UPSERT_TEMPLATE = """
INSERT INTO query_template_embeddings (
    template_key, target_domains, query_text, lexical_query, embedding, embedding_model
) VALUES (%s, %s::knowledge_domain[], %s, %s, %s::vector, %s)
ON CONFLICT (template_key) DO UPDATE SET
    target_domains = excluded.target_domains, query_text = excluded.query_text,
    lexical_query = excluded.lexical_query, embedding = excluded.embedding,
    embedding_model = excluded.embedding_model
"""


def ingest(
    conn: psycopg.Connection,
    chunks: list[Chunk],
    templates: list[QueryTemplate],
    embed: Embedder,
) -> list[str]:
    """Upserts everything and returns the stale chunk_ids left in the database."""
    for chunk, vector in zip(chunks, embed([c.passage for c in chunks]), strict=True):
        conn.execute(
            UPSERT_CHUNK,
            (
                chunk.chunk_id,
                chunk.source_slug,
                chunk.source_title,
                chunk.domain,
                chunk.section_title,
                chunk.evidence_level,
                chunk.content,
                chunk.content_hash,
                Jsonb({"references": list(chunk.references)}),
                to_vector(vector),
                MODEL,
            ),
        )
    for template, vector in zip(templates, embed([t.query for t in templates]), strict=True):
        conn.execute(
            UPSERT_TEMPLATE,
            (
                template.template_key,
                template.target_domains,
                template.query_text,
                template.lexical_query,
                to_vector(vector),
                MODEL,
            ),
        )
    rows = conn.execute(
        "SELECT chunk_id FROM knowledge_chunks WHERE chunk_id <> ALL(%s) ORDER BY chunk_id",
        ([c.chunk_id for c in chunks],),
    ).fetchall()
    return [row[0] for row in rows]


def load_e5_embedder() -> Embedder:
    """ONNX e5-small with mean pooling; needs the `ingest` dependency group."""
    import numpy as np
    import onnxruntime
    from huggingface_hub import hf_hub_download
    from tokenizers import Tokenizer

    def fetch(filename: str) -> str:
        return hf_hub_download(MODEL, filename, revision=MODEL_REVISION)

    tokenizer = Tokenizer.from_file(fetch("onnx/tokenizer.json"))
    session = onnxruntime.InferenceSession(fetch("onnx/model.onnx"))
    input_names = {node.name for node in session.get_inputs()}

    def embed_one(text: str) -> list[float]:
        encoding = tokenizer.encode(text)
        if len(encoding.ids) > MAX_TOKENS:
            raise ValueError(f"Text exceeds {MAX_TOKENS} tokens: {text[:80]}")
        feeds = {
            "input_ids": np.array([encoding.ids], dtype=np.int64),
            "attention_mask": np.array([encoding.attention_mask], dtype=np.int64),
            "token_type_ids": np.array([encoding.type_ids], dtype=np.int64),
        }
        hidden = session.run(None, {k: v for k, v in feeds.items() if k in input_names})[0]
        # One text per run, so there is no padding to mask out of the mean.
        pooled = hidden[0].mean(axis=0)
        return (pooled / np.linalg.norm(pooled)).tolist()

    return lambda texts: [embed_one(text) for text in texts]


def main() -> None:
    url = os.environ.get("DATABASE_OWNER_URL")
    if not url:
        sys.exit("DATABASE_OWNER_URL is required (owner role).")
    chunks, templates = load_chunks(), load_templates()
    embed = load_e5_embedder()
    with psycopg.connect(url) as conn:
        stale = ingest(conn, chunks, templates, embed)
    print(f"Upserted {len(chunks)} chunks and {len(templates)} query templates.")
    if stale:
        print("Stale chunks (not deleted):", ", ".join(stale))


if __name__ == "__main__":
    main()
