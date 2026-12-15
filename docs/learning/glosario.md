# Glosario de siglas

Siglas que aparecen en esta guía y en los documentos del repositorio. Entre paréntesis, dónde verlas en el código o en los documentos.

| Sigla | Significado | En este proyecto |
| :--- | :--- | :--- |
| ACWR | *Acute:Chronic Workload Ratio*, cociente de carga aguda y crónica | EWMA de 7 y 28 días (`app/domain/training_load.py`) |
| ADR | *Architecture Decision Record*, registro de decisión de arquitectura | `docs/core/adr/` (001-013) |
| AI Act | Reglamento (UE) 2024/1689 de Inteligencia Artificial | Art. 50: aviso de IA (`AI_NOTICE`), doc 09 §6 |
| API | *Application Programming Interface* | `apps/api` (FastAPI) |
| AST | *Abstract Syntax Tree*, árbol sintáctico | Test de pureza del dominio |
| BYOK | *Bring Your Own Key*, el usuario trae su clave de proveedor | Cabecera `X-LLM-API-Key`, nunca guardada |
| CDN | *Content Delivery Network* | Caché de Vercel, `s-maxage=300` (`app/caching.py`) |
| CI | Integración continua | `.github/workflows/ci.yml`, cinco *jobs* |
| CORS | *Cross-Origin Resource Sharing* | `CORSMiddleware` en `app/main.py` |
| CSP | *Content Security Policy* | Cabeceras de la API (`app/main.py`) y de la web (`apps/web/vercel.json`) |
| CU | Caso de uso (CU-01 a CU-11) | `docs/core/02-REQUIREMENTS_AND_USE_CASES.md` |
| CV | Coeficiente de variación | Estabilidad de la HRV a 7 días |
| DoD | *Definition of Done*, criterios para dar por terminado | `AGENTS.md` §4 |
| DOI / PMID | Identificadores de artículos científicos (DOI general, PMID de PubMed) | Referencias del corpus `knowledge/` |
| E2E | Pruebas de extremo a extremo | Playwright en `apps/web/e2e/`, *job* `compose` |
| e1RM | 1RM estimado: peso máximo estimado para una repetición | Progresión de fuerza |
| EF | *Efficiency Factor*, ritmo frente a FC | `app/domain/running_efficiency.py` |
| EWMA | Media móvil ponderada exponencialmente | Base del ACWR |
| FC, FCR, FCmáx | Frecuencia cardiaca, FC de reserva, FC máxima | Zonas de Karvonen (`app/domain/hr_zones.py`) |
| FIT | Formato de archivo de actividades de Garmin | Prohibido en el repo (`tools/privacy-guard.sh`) |
| GAP | *Grade-Adjusted Pace*, ritmo ajustado por pendiente | Solo informativo ([ADR-010](../core/adr/ADR-010-run-interval-detection-and-display-gap.md)) |
| GIN | *Generalized Inverted Index* de PostgreSQL | Índice léxico de `knowledge_chunks.search_tsv` |
| HNSW | *Hierarchical Navigable Small World*, índice vectorial aproximado por grafos | `idx_knowledge_chunks_embedding_hnsw` |
| HRV / VFC | Variabilidad de la frecuencia cardiaca | `app/domain/hrv_recovery.py` (LnRMSSD) |
| IVFFlat | Índice vectorial de `pgvector` por listas invertidas | Prohibido en este proyecto |
| LLM | *Large Language Model* | Solo redacta; local en snapshots |
| LnRMSSD | Logaritmo natural del RMSSD (medida de HRV) | `app/domain/hrv_recovery.py` |
| MDR | Reglamento (UE) 2017/745 de productos sanitarios | Frontera no-MDR: sin diagnóstico ni tratamiento |
| MVP | *Minimum Viable Product* | «Web MVP» |
| ONNX | Formato abierto de modelos de ML | *Embeddings* e5 en `scripts/ingest_knowledge.py` |
| OSM | OpenStreetMap | Teselas retiradas con la vista de escritorio, histórico ([ADR-008](../core/adr/ADR-008-osm-tiles-demo-routes-only.md)) |
| PR | *Pull Request* | Plantilla en `.github/PULL_REQUEST_TEMPLATE.md` |
| RAG | *Retrieval-Augmented Generation*, generación con recuperación | `app/agent/` + `knowledge/` |
| RED-S | *Relative Energy Deficiency in Sport* | Suelo de energía en `app/domain/nutrition_engine.py` |
| RF / RNF | Requisito funcional / no funcional | `RF-05` sin texto libre, `RNF-09` solo HNSW |
| RGPD | Reglamento General de Protección de Datos | Datos de salud, arts. 4 y 9 (doc 09) |
| RHR | *Resting Heart Rate*, FC en reposo | `rhr_delta_bpm` en el dominio |
| RLS | *Row-Level Security* de PostgreSQL | `001_initial_schema.sql`, `app/db/session.py` |
| RPE / sRPE | Esfuerzo percibido (1-10) / RPE × duración de la sesión | Límites de seguridad y carga sistémica |
| RRF | *Reciprocal Rank Fusion* | `k = 60` en `match_knowledge_chunks` |
| SQL | *Structured Query Language* | Migraciones en `apps/api/db/migrations/` |
| SSOT | *Single Source of Truth* | `tokens/dailyfitness.tokens.json` (32 tokens) |
| SWC | *Smallest Worthwhile Change*, cambio mínimo relevante | Bandas de la HRV |
| TRIMP | *Training Impulse* (Edwards: minutos por zona × zona) | `compute_edwards_trimp` |
| UE | Unión Europea | Neon Free en región UE, Vercel `fra1` |
| WAF | *Web Application Firewall* | Regla de 120 peticiones/60 s ([ADR-006](../core/adr/ADR-006-public-api-traffic-protection.md)) |
| Z1-Z5 | Zonas de intensidad cardiaca | `max_allowed_zone` de la decisión de seguridad |
