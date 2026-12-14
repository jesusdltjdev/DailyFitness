# 04. RAG: HNSW + RRF, *embeddings* de 384 dimensiones y respaldo de citas

Archivos: `knowledge/` (corpus), `apps/api/scripts/ingest_knowledge.py`, `apps/api/db/migrations/001_initial_schema.sql`, `apps/api/app/agent/query_synthesizer.py`, `apps/api/app/agent/retriever.py`, `apps/api/tests/evals/`. Especificación y cifras: [doc 08](../backend/08-RAG_ARCHITECTURE_EVAL.md).

## Qué hace

1. **Ingesta sin conexión** (`scripts/ingest_knowledge.py`): parte cada documento de `knowledge/` por secciones `##`, calcula *embeddings* con `intfloat/multilingual-e5-small` en ONNX (revisión fijada en `MODEL_REVISION`, `DIMENSIONS = 384`) y hace `UPSERT` en `knowledge_chunks`. También guarda las consultas fijas ya vectorizadas en `query_template_embeddings`.
2. **Consultas cerradas** (`query_synthesizer.py`): el nodo 2 del grafo no escribe consultas libres; elige hasta `MAX_TEMPLATES = 2` claves de plantilla según los *flags* de seguridad y la sesión del día. Primero la seguridad, luego el plan (`tests/unit/test_coach_agent.py::test_query_synthesizer_orders_flags_before_the_plan`).
3. **Búsqueda híbrida en SQL** (`match_knowledge_chunks_by_template` en la migración 001): para cada plantilla junta hasta 30 candidatos por distancia coseno (índice HNSW) y hasta 30 léxicos (`tsvector` en español con índice GIN), y los fusiona con RRF (`k = 60`), desempatando por `chunk_id`.
4. **Fusión en Python** (`retriever.py`): `retrieve_evidence` intercala los *rankings* de cada plantilla, quita duplicados y corta en `MAX_CHUNKS = 8`. Sin evidencia, el grafo no sigue (`NoEvidenceError` en `app/agent/graph.py`).
5. **Respaldo de citas** (`tests/evals/citation_support.py`): comprueba de forma léxica si los fragmentos citados contienen los términos clave de la explicación (números con unidad, RPE, zonas, tipos de sesión).

## Por qué así

- **HNSW y nunca IVFFlat**: HNSW no necesita reentrenar listas cuando cambia el corpus y da buena latencia con *recall* alto. Es una regla dura del repo; el índice es `idx_knowledge_chunks_embedding_hnsw` (`m = 16`, `ef_construction = 128`).
- **384 dimensiones y modelo pequeño**: corre en CPU, cabe en la ingesta local y no necesita ninguna API de *embeddings* en producción: las consultas son plantillas ya vectorizadas, así que **la API nunca calcula un *embedding***.
- **RRF**: combina dos *rankings* con escalas distintas (coseno y `ts_rank_cd`) usando solo la posición. Lo léxico rescata términos exactos (siglas, zonas como «Z2») que un modelo pequeño puede confundir.
- **Plantillas en vez de texto libre**: búsqueda reproducible (`test_db07_hybrid_search_is_deterministic`) y ninguna vía de inyección desde el usuario.

## Límites honestos (dilos tú antes que el entrevistador)

- Con el corpus actual, de pocas decenas de fragmentos, PostgreSQL elige recorrido secuencial: la búsqueda es exacta y el índice no se usa (doc 08 §4). El *recall* a escala solo se midió con vectores sintéticos (doc 08 §7.6, `scripts/benchmark_hnsw.py`).
- El respaldo de citas es léxico y sin umbral: 6 de 13 casos respaldados con el modelo local real (doc 08 §7.5). No entiende la negación.
- *Hit Rate@5* discrimina poco con este corpus (doc 08 §7.6).

## Qué se rompe si lo quitas

| Si quitas… | Falla |
| :--- | :--- |
| El índice HNSW o añades uno IVFFlat | `tests/integration/test_db_schema_rls.py::test_db06_only_hnsw_vector_indexes_exist` |
| El corte `MAX_CHUNKS` | `tests/unit/test_coach_agent.py::test_retrieval_is_capped` |
| La deduplicación | `test_retrieval_interleaves_templates_and_deduplicates` |
| La comprobación de evidencia vacía | `test_graph_refuses_to_run_without_evidence` |

## Cómo probarlo

```bash
cd apps/api
uv run pytest tests/unit/test_coach_agent.py -k retrieval -q
uv run pytest tests/evals/test_citation_support_rules.py -q
uv run pytest tests/evals/test_cu03_eval_rag.py -q   # necesita DATABASE_OWNER_URL; en CI usa un LLM falso
```
