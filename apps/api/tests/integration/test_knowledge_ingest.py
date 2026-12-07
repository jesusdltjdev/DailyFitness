"""Ingestion against a real schema, with a fake embedder. Everything is rolled back."""

import hashlib
import os
from collections.abc import Iterator, Sequence

import psycopg
import pytest

from scripts.ingest_knowledge import DIMENSIONS, ingest, load_chunks, load_templates

OWNER_URL = os.environ.get("DATABASE_OWNER_URL")
if not OWNER_URL and os.environ.get("CI"):
    raise RuntimeError("DATABASE_OWNER_URL is required in CI")
pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")


def fake_embed(texts: Sequence[str]) -> list[list[float]]:
    return [
        [byte / 255 for byte in hashlib.shake_256(text.encode()).digest(DIMENSIONS)]
        for text in texts
    ]


@pytest.fixture
def conn() -> Iterator[psycopg.Connection]:
    with psycopg.connect(OWNER_URL) as connection:
        yield connection
        connection.rollback()


def test_ingest_is_idempotent_and_every_template_retrieves(conn: psycopg.Connection) -> None:
    chunks, templates = load_chunks(), load_templates()
    ids = [c.chunk_id for c in chunks]
    query = "SELECT chunk_id, xmin::text FROM knowledge_chunks WHERE chunk_id = ANY(%s) ORDER BY 1"

    ingest(conn, chunks, templates, fake_embed)
    first = conn.execute(query, (ids,)).fetchall()
    ingest(conn, chunks, templates, fake_embed)

    assert len(first) == len(chunks)
    assert conn.execute(query, (ids,)).fetchall() == first
    for template in templates:
        rows = conn.execute(
            "SELECT domain::text FROM match_knowledge_chunks_by_template(%s, 5)",
            (template.template_key,),
        ).fetchall()
        assert len(rows) == 5, template.template_key
        assert {row[0] for row in rows} <= set(template.target_domains)
