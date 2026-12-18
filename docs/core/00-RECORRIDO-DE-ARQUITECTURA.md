# Recorrido de arquitectura (10 minutos)

Mapa para leer el repositorio sin perderse. Cada afirmación apunta a un archivo, prueba o comando; las cifras se toman de [`README.md`](../../README.md) y del [doc 08](../backend/08-RAG_ARCHITECTURE_EVAL.md) tal cual. Decisiones: [índice de ADR](adr/README.md).

## 1. Vista general

```mermaid
flowchart LR
  Phone["Maqueta iPhone<br/>apps/web/src/mobile"] -->|"HTTP, sin estado"| API["FastAPI<br/>apps/api/app/api"]
  API --> Domain["Dominio puro<br/>app/domain"]
  API --> Graph["Grafo RAG (4 nodos)<br/>app/agent/graph.py"]
  Graph --> Domain
  Graph --> PG[("Postgres + pgvector<br/>HNSW + RRF")]
  API --> PG
  Snap["Snapshots del modelo local<br/>db/seed_demo_prescriptions.sql"] --> PG
  Local["qwen3.5-9b-coach (Ollama)<br/>solo en local"] -.->|"generate_demo_snapshots.py"| Snap
  API -.->|"prescribe-demo, solo si ENABLE_LIVE_DEMO"| Groq["Groq (EE. UU.)<br/>cifras inventadas"]
```

Los 4 nodos del grafo (`app/agent/graph.py`): `evaluate_safety_guardrails` → `synthesize_queries` → `retrieve_evidence` → `coach_and_guardrail`. En producción, `POST /api/v1/coach/prescribe-demo` llama a Groq con cifras inventadas si `ENABLE_LIVE_DEMO` está activo ([ADR-013](adr/ADR-013-proveedor-ue-version-oficial.md), [ADR-014](adr/ADR-014-presupuesto-diario-compartido-demo-en-vivo.md), [ADR-015](adr/ADR-015-gobernador-tpm-y-respaldo-con-snapshot.md)); si está apagado o hay cualquier negativa, sirve el *snapshot* guardado ([ADR-005](adr/ADR-005-demo-precomputed-local-llm-snapshots.md)).

## 2. Los 5 *guardrails* y dónde se aplican

| Guardrail | Dónde se aplica | Prueba |
| :--- | :--- | :--- |
| Sin texto libre (`RF-05`) | `ConfigDict(extra="forbid")` en `apps/api/app/schemas/base.py` | `tests/unit/test_app.py::test_contracts_reject_unknown_fields`, `tests/integration/test_cu07_plans_preview.py::test_extra_fields_and_invalid_combos_are_rejected` |
| Sin claves BYOK persistidas | `app/agent/llm.py`, `app/api/coach.py` (la clave solo viaja en la petición) | `tests/unit/test_coach_agent.py::test_client_errors_never_carry_the_key` |
| Filas Demo de solo lectura | Función `guard_demo_immutability` y RLS en `db/migrations/001_initial_schema.sql`; *endpoints* de la demo sin escritura | `tests/integration/test_db_schema_rls.py::test_db01_demo_insert_is_rejected`, `tests/integration/test_cu08_plans_advance.py::test_valid_inputs_answer_and_write_nothing` |
| Solo HNSW, nunca IVFFlat | `idx_knowledge_chunks_embedding_hnsw` en `001_initial_schema.sql`; *embeddings* sin conexión en `scripts/ingest_knowledge.py` (`query_template_embeddings`) | `tests/integration/test_db_schema_rls.py::test_db06_only_hnsw_vector_indexes_exist` |
| Aviso Art. 50 y frontera no-MDR | `MOBILE_AI_NOTICE` (`apps/web/src/mobile/types.ts`) y `BRIEFING_AI_NOTICE` en la vista móvil; vetos de seguridad en `app/domain/safety_guardrails.py` y `app/agent/output_guardrails.py` | `apps/web/src/mobile/__tests__/CoreTabs.test.tsx` (`MOBILE_AI_NOTICE`) y `BriefingFlow.test.tsx` (`BRIEFING_AI_NOTICE`), `tests/unit/domain/test_guardrails_and_purity.py::test_each_veto_trigger_alone_caps_at_z1`, `tests/unit/test_coach_agent.py::test_output_guardrails_reject_unsafe_drafts` |

Además, el dominio no importa FastAPI, SQL ni LLM: `tests/unit/domain/test_guardrails_and_purity.py::test_domain_imports_only_pure_modules`.

## 3. Flujo principal, paso a paso

La maqueta calcula con respuestas que el navegador guarda; la API no escribe nada en la demo ([ADR-011](adr/ADR-011-maqueta-movil-conectada.md)).

1. Elegir perfil: `GET /api/v1/users` (`app/api/users.py`, `listProfiles`).
2. Previsualizar el plan según objetivo y fecha: `POST /api/v1/plans/preview` (`CU-07`, `app/api/plans.py`).
3. Decidir el día: `POST /api/v1/daily/decision` (`CU-09`, `app/api/daily.py`).
4. Avanzar la semana: `POST /api/v1/plans/advance` (`CU-08`).
5. Recolocar una sesión perdida: `POST /api/v1/plans/replace-missed` (`CU-10`).
6. Recalcular nutrición: `POST /api/v1/nutrition/recalculate` (`CU-05`, `app/api/nutrition.py`).

La maqueta móvil llama a los pasos 2 a 5 desde `apps/web/src/mobile/data/apiDataSource.ts` (publicado en `v0.4.0`). Desde `v0.5.0` llama además al paso 6, a `GET /api/v1/users/{id}/dashboard` (`CU-01`) y a `POST /api/v1/coach/prescribe-demo` (`CU-04`; en vivo o *snapshot*). El Coach en vivo (`POST /api/v1/coach/prescribe`) responde `403 LIVE_COACH_DISABLED` salvo en local (`tests/unit/test_live_coach_flag.py`).

## 4. Cómo verificar cada afirmación en 1 minuto

| Afirmación | Comando o archivo |
| :--- | :--- |
| El dominio es puro | `cd apps/api && uv run pytest tests/unit/domain/test_guardrails_and_purity.py -q` |
| El grafo tiene 4 nodos | `grep -n "add_node" apps/api/app/agent/graph.py` |
| Solo existe un índice vectorial HNSW | `uv run pytest tests/integration/test_db_schema_rls.py -k db06` (necesita Postgres: `scripts/dev/worker-db.*`) |
| La demo no escribe | `uv run pytest tests/integration/test_cu08_plans_advance.py -q` |
| Rechazo de campos desconocidos | `uv run pytest tests/unit/test_app.py -k reject_unknown_fields -q` |
| No se publican datos personales | `bash tools/privacy-guard.sh` |
| El contrato OpenAPI está al día | `uv run python scripts/export_openapi.py && git diff --exit-code` |
| Los cinco *checks* de `main` | `.github/workflows/ci.yml` y [ADR-009](adr/ADR-009-auto-merge-and-shared-worker-postgres.md) |
| Calidad del RAG y sus límites | [`README.md`](../../README.md) («Sin verificar») y [doc 08](../backend/08-RAG_ARCHITECTURE_EVAL.md) |

## 5. Lo que NO está construido

- Cuentas de usuario, Apple Salud, Health Connect, app móvil nativa ([ADR-003](adr/ADR-003-mobile-react-native-final-app.md), solo diseño), modo oscuro, envío de sesiones al reloj y edición manual del plan.
- Proveedores de IA en la nube: la demo usa Groq y se comprobó con una ejecución real en producción (2026-12-14, una llamada al proveedor). Groq se evaluó con `eval-rag` en 11 de 14 perfiles (2026-12-16 a 18): 11/11 en seguridad, citas del corpus y *Hit Rate@5*, pero solo 2/11 con citas respaldadas por el texto, medido antes de #400 (doc 08 §7.10); no se ha medido a escala (README, «Sin verificar»).
- La precisión del índice HNSW con el corpus real no está medida: con 63 filas PostgreSQL recorre la tabla; a escala solo hay medidas con vectores sintéticos (doc 08 §7.6).
- Las citas existen pero no siempre respaldan el texto: la comprobación es léxica (doc 08 §7.5, §7.9 y §7.11); el juez semántico de citas está pendiente (#403).
- La web no tiene pantalla para generar un plan nuevo; el plan de 4 semanas del modelo local periodiza mal (README, «Limitaciones conocidas»).
- Las trazas a Langfuse solo se probaron con un transporte simulado.
