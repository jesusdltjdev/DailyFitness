"""Node 3: hybrid HNSW + tsvector RRF retrieval through match_knowledge_chunks_by_template."""

from collections.abc import Callable
from itertools import chain, zip_longest

from psycopg import Connection
from psycopg.rows import dict_row

from app.agent.contracts import RetrievedChunk

MATCH_COUNT = 5
MAX_CHUNKS = 8

# One template key in, its top chunks out (ORDER BY rrf_score DESC, chunk_id ASC).
type TemplateRetriever = Callable[[str], list[RetrievedChunk]]

MATCH_BY_TEMPLATE = """
SELECT chunk_id, source_slug, source_title, domain::text AS domain, section_title,
       evidence_level, content, metadata, cosine_similarity, lexical_rank_score, rrf_score
FROM match_knowledge_chunks_by_template(%s, %s)
"""


def sql_retriever(conn: Connection) -> TemplateRetriever:
    def retrieve(template_key: str) -> list[RetrievedChunk]:
        with conn.cursor(row_factory=dict_row) as cursor:
            rows = cursor.execute(MATCH_BY_TEMPLATE, (template_key, MATCH_COUNT)).fetchall()
        return [
            RetrievedChunk(
                chunk_id=row["chunk_id"],
                source_slug=row["source_slug"],
                source_title=row["source_title"],
                domain=row["domain"],
                section_title=row["section_title"],
                evidence_level=row["evidence_level"],
                content=row["content"],
                references=tuple(row["metadata"].get("references", [])),
                cosine_similarity=row["cosine_similarity"],
                lexical_rank_score=row["lexical_rank_score"],
                rrf_score=row["rrf_score"],
            )
            for row in rows
        ]

    return retrieve


def retrieve_evidence(
    template_keys: list[str], retrieve: TemplateRetriever
) -> list[RetrievedChunk]:
    """Interleaves the per-template rankings so every concern reaches the top positions."""
    rankings = [retrieve(key) for key in template_keys]
    merged: dict[str, RetrievedChunk] = {}
    for chunk in chain.from_iterable(zip_longest(*rankings)):
        if chunk is not None and chunk.chunk_id not in merged:
            merged[chunk.chunk_id] = chunk
    return list(merged.values())[:MAX_CHUNKS]
