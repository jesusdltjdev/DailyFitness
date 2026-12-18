# ADR-002: Arquitectura Web MVP Desacoplada (React + FastAPI + LangGraph + Neon pgvector)

| Campo | Valor |
| :--- | :--- |
| **ID** | `ADR-002` |
| **Estado** | **Aceptado** (Alcance activo — Web MVP), enmendado por `ADR-004`, `ADR-005`, `ADR-011` y `ADR-013` (nota 2026-12-18) |
| **Fecha** | 2026-12-05 |
| **Relación con otros ADRs** | La app móvil final se define en `ADR-003`, que sustituye a `ADR-001`. Este ADR sigue vigente para el MVP web. |
| **Alcance** | Monorepo Web MVP (`apps/web`, `apps/api`, `knowledge/`, `compose.yaml`, `.github/workflows/ci.yml`) |
| **Cumplimiento** | RGPD (UE) · Art. 50 EU AI Act · Frontera no-MDR |

> **Enmienda 2026-12-07 (alojamiento de `apps/api`):** se sustituye Google Cloud Run por **Vercel Functions** (Python 3.14, plan Hobby, región `fra1` Fráncfort, junto a Neon). Motivo: Google exigía un prepago para activar la facturación. Las menciones a Cloud Run en este documento quedan sin efecto; `apps/api/Dockerfile` se mantiene para el entorno local.

> **Enmienda 2026-12-08 (ajuste al código):** el front-end no usa TanStack Query (llama directamente al SDK generado desde OpenAPI), el back-end accede a PostgreSQL solo con Psycopg 3 (sin SQLAlchemy) y las trazas se envían a Langfuse por OTLP/HTTP, sin SDK.

---

## 1. Resumen Ejecutivo (< 60 s)

Para validar el producto y exponer un flujo **Agentic RAG** auditable en un entorno web accesible en un clic sin requerir instalación móvil ni credenciales externas, DailyFitness adopta un **monorepo desacoplado**:

* **Frontend (`apps/web`):** SPA en **React 19 + Vite 8 + TypeScript 7 (strict) + Tailwind v4** desplegada en **Vercel** (alternativa: Cloudflare Pages), reutilizando los 32 tokens W3C DTCG de `tokens/dailyfitness.tokens.json` y consumiendo un SDK tipado autogenerado desde OpenAPI.
* **Backend e IA (`apps/api`):** Microservicio **Python 3.14 + FastAPI + Pydantic v2** en contenedor Docker desplegado en **Google Cloud Run (`europe-southwest1` — Madrid, Always Free Tier)**, con separación estricta entre **motor fisiológico 100 % determinista** (`app/domain/`) y **grafo agéntico controlado** en **LangGraph** (4 nodos) con *guardrail* duro de seguridad.
* **Datos y RAG:** **Neon Free (PostgreSQL 17 + `pgvector` HNSW + `tsvector` RRF)** en región **UE**, con embeddings generados offline en local y vectores de plantillas precomputados (`query_template_embeddings`) para compatibilidad total con **BYOK puro multi-proveedor**.
* **Operación Dual:** **Modo Demo inmutable precalculado** en `seed.sql` (< 200 ms p95 en instancia caliente, 0 costes de API) + **Modo Live (BYOK puro)** sin texto libre (`RF-05`) mediante cabeceras efímeras (`X-LLM-Provider`, `X-LLM-API-Key`), observabilidad *fail-open* en **Langfuse Cloud (EU)** y aislamiento total del perfil personal (`personal-garmin`).

---

## 2. Contexto y Relación con `ADR-001`

`ADR-001` definió la arquitectura móvil nativa en **Expo (React Native)** para leer sensores locales vía Apple HealthKit / Google Health Connect y operar con caché offline (`react-native-mmkv`). Sin embargo, el **Web MVP** introduce dos requisitos que `ADR-001` no cubría:

1. **Accesibilidad web inmediata para evaluación técnica:** Cualquier revisor debe poder inspeccionar el dashboard, la evidencia científica recuperada y el recálculo reactivo sin instalar una app nativa ni conectar un dispositivo Garmin.
2. **Motor GenAI / Agentic RAG de grado empresarial:** Orquestación controlada con estado, *Structured Outputs* estrictos, búsqueda híbrida SQL/vectorial, *guardrails* verificables, trazabilidad y evaluación automatizada (`eval-rag`).

**Estrategia de coexistencia:** la app final (`ADR-003`) reutiliza el back-end construido aquí (`apps/api`, fórmulas en `app/domain/`, esquema PostgreSQL/`pgvector` y contratos OpenAPI).

---

## 3. Arquitectura del Sistema

```mermaid
flowchart TB
    subgraph Client["apps/web (Vercel / Cloudflare Pages · SPA Estática)"]
        UI["React 19 + Vite 8 + Tailwind v4<br/>32 Penpot Tokens · Recharts · Aviso Art. 50"]
        SDK["Generated API Client<br/>(@hey-api/openapi-ts)"]
        BYOK["Modal BYOK (Memoria efímera)<br/>X-LLM-Provider · X-LLM-API-Key"]
        UI --> SDK
        BYOK -.->|"Solo Modo Live"| SDK
    end

    subgraph API["apps/api (Google Cloud Run · europe-southwest1 Madrid · Docker · Python 3.14 + FastAPI)"]
        CORS["CORS Estricto + Header Sanitizer<br/>(0 logs de API keys · Feature Flag personal-garmin)"]
        DOM["app/domain/ (100% Determinista)<br/>Fitness Score · LnRMSSD · EWMA ACWR · e1RM · Carbs"]
        STATELESS["Endpoint Stateless CU-05<br/>Recálculo Calórico en Vivo"]

        subgraph LG["LangGraph (app/agent/ · 4 Nodos)"]
            N1["1. Physiology Node<br/>(Python puro)"] --> N2["2. Query Synthesizer<br/>(Plantillas deterministas · Sin LLM)"]
            N2 --> N3["3. Hybrid Retriever<br/>(HNSW + tsvector RRF)"]
            N3 --> N4["4. Coach & Safety Guardrail<br/>(LLMProvider + Pydantic v2 · Veto Z4/Z5)"]
            N4 -->|"Fallo esquema / citas / guardrail (max 1)"| N4
        end

        PROV["LLMProvider Adapter (BYOK Puro)<br/>temp=0.0 · top_p=1.0 · seed · model pin"]
        CORS --> DOM
        CORS --> STATELESS
        CORS --> N1
        N4 <--> PROV
    end

    subgraph DB["Neon Free — Región UE (PostgreSQL 17 + pgvector 0.8.7)"]
        SEED[("seed.sql Inmutable<br/>demo-optimo · demo-fatiga · demo-doble<br/>Snapshots RAG precalculados")]
        VEC[("knowledge_chunks (HNSW)<br/>+ query_template_embeddings<br/>+ tsvector RRF")]
    end

    subgraph External["Servicios Externos (Solo Modo Live / Eval)"]
        LLM["Gemini / OpenAI API<br/>(Allowlist fija en producción)"]
        LF["Langfuse Cloud Hobby (EU)<br/>Async Fail-Open · Sin PII · Sin API Keys<br/>Excluye personal-garmin"]
    end

    subgraph LocalOnly["Exclusivo Entorno Local (APP_ENV=local · compose.yaml)"]
        GARMIN["personal-garmin<br/>Garmin Personal API (source_device)"]
        L_LLM["Local OpenAI-Compatible<br/>(LLM_LOCAL_BASE_URL · p.ej. llama-server / Bonsai 2.5)"]
        INGEST["ingest_knowledge.py<br/>Embeddings offline locales"]
    end

    SDK -->|"HTTPS JSON (OpenAPI 3.1)"| CORS
    DOM --> SEED
    STATELESS --> DOM
    N2 --> VEC
    N3 --> VEC
    PROV -->|"Prod: Allowlist"| LLM
    LG -.->|"Trazas anonimizadas"| LF
    GARMIN -.->|"Feature Flag local"| API
    PROV -.->|"Solo APP_ENV=local"| L_LLM
    INGEST -.->|"Offline"| VEC
```

---

## 4. Decisiones Cerradas por Capa (Component Table)

| Capa | Tecnología / Estándar | Responsabilidad y Restricciones Bloqueadas |
| :--- | :--- | :--- |
| **Frontend Web (`apps/web`)** | **React 19 (`19.3.1`)**, **Vite 8 (`8.4`)**, **TypeScript 7 (`7.0.2`, strict)**, **Tailwind v4**, **Recharts**, **Biome (`2.6.9`)**, **Vitest + RTL** | SPA pura desacoplada sin lógica de negocio ni tipado manual de endpoints. Aplica los 32 tokens de `tokens/dailyfitness.tokens.json`. Despliegue público en **Vercel** (alternativa: Cloudflare Pages). |
| **Backend API (`apps/api`)** | **Python 3.14**, **uv**, **FastAPI (`0.165.1`)**, **Pydantic v2**, **Psycopg 3**, **Ruff**, **Pytest** | Expone contratos OpenAPI 3.1 y aloja `app/domain/` (lógica fisiológica 100 % determinista, cobertura objetivo >= 90 %, cero aritmética delegada al LLM). Contenedor Docker agnóstico desplegado en **Google Cloud Run (`europe-southwest1` — Madrid, Always Free Tier, `min-instances=0`, `max-instances=2`, `memory=512Mi`)**. |
| **Base de Datos (`Neon Free UE`)** | **PostgreSQL 17** + **`pgvector 0.8.7`** en región **UE** | Índice vectorial **estrictamente `HNSW`** con `hnsw.iterative_scan` combinado con búsqueda léxica `tsvector` vía **RRF** (`match_knowledge_chunks`, desempate determinista `ORDER BY rrf_score DESC, chunk_id ASC`). **Veto absoluto a `IVFFlat`.** |
| **Orquestación RAG (`LangGraph`)** | **LangGraph (`1.2.25`)** (grafo de 4 nodos) | Flujo sin texto libre (`RF-05`): `Fisiología -> Query Synthesizer por plantillas (sin LLM) -> Hybrid Retriever -> Coach & Safety Guardrail`. Bloqueo duro de alta intensidad (Z4/Z5) si VHR < SWC2 o carga crítica, y validación estricta de `chunk_id` reales. |
| **Embeddings y Vectorización** | **Embeddings locales offline** (`ingest_knowledge.py`) + tabla **`query_template_embeddings`** | Modelo abierto reproducible ejecutado en local: **`intfloat/multilingual-e5-small`** (`384` dims, normalizado L2, `vector_cosine_ops`). Resuelve BYOK puro multi-proveedor: **0 claves en servidor**, **0 MB de modelo en RAM de la API**, **0 ms** de vectorización en runtime y **100 % determinismo** en Nodos 1–3. |
| **Interfaz `LLMProvider` (BYOK Puro)** | Cabeceras HTTP efímeras (`X-LLM-Provider`, `X-LLM-API-Key`) / `.env` en local | Sin clave de API en el servidor. Fija `temperature=0.0`, `top_p=1.0`, `seed` y versión exacta de modelo (`RNF-07`). **Anti-SSRF:** en `APP_ENV=production` solo lista blanca (`gemini`, `openai`) con *endpoints* fijados en código; `local_openai_compatible` solo habilitado en `APP_ENV=local` leyendo `LLM_LOCAL_BASE_URL` desde `.env`. |
| **Modo Demo vs. Perfil Personal** | **4 usuarios en `seed.sql`**: `demo-optimo`, `demo-fatiga`, `demo-doble`, `personal-garmin` | Los 3 perfiles Demo son **estrictamente inmutables** (snapshots reales precalculados con el pipeline RAG propio, incluyendo variante *Descanso total*). `personal-garmin` usa exclusivamente **Garmin Personal API** oficial (preservando `source_device`) y se oculta en producción vía *feature flag* (`ENABLE_PERSONAL_PROFILE=false`). `python-garminconnect`, Apple Health y Google Health Connect quedan fuera del MVP. |
| **Observabilidad y Evals** | **Langfuse Cloud (Hobby EU, OTLP/HTTP sin SDK)** + **`eval-rag`** en `pytest` | Trazas en modo asíncrono ***fail-open*** solo para ejecuciones *Live (BYOK)* y `eval-rag`, excluyendo `personal-garmin` y filtrando `X-LLM-API-Key`. Suite `eval-rag` sobre 10 perfiles sintéticos (3 críticos / 4 híbridos / 3 borde). |
| **Infraestructura y CI/CD** | **`compose.yaml`** + **GitHub Actions** + **Playwright** | Entorno local completo en 1 comando (`docker compose up --build`). CI en `push`/`pull_request` a `main`: `ruff`, `pytest`, `biome`, `tsc --noEmit`, `vitest`, `vite build`, verificación de drift OpenAPI y smoke E2E Playwright progresivo. |

---

## 5. Flujo Contract-First (Zero Drift)

El backend FastAPI es la única fuente de verdad (*Single Source of Truth*) para los contratos de datos entre servidor y cliente. Queda prohibido definir interfaces HTTP manualmente en `apps/web`.

```mermaid
flowchart LR
    A["Pydantic v2 Models<br/>(apps/api/app/schemas/)"] --> B["FastAPI OpenAPI 3.1"]
    B --> C["scripts/export_openapi.py<br/>-> openapi.json"]
    C --> D["@hey-api/openapi-ts (>=0.97.3)<br/>-> apps/web/src/api/generated/"]
    D --> E["CI Drift Gate<br/>(git diff --exit-code)"]
```

1. **Definición:** Todo contrato (`DailyMetricsResponse`, `DailyPrescription`, `RecalculateDayRequest`, `EvidenceChunk`) se modela en Pydantic v2 dentro de `apps/api`.
2. **Exportación:** `scripts/export_openapi.py` serializa el esquema OpenAPI 3.1 en `openapi.json` sin necesidad de levantar base de datos.
3. **Generación SDK:** `@hey-api/openapi-ts` genera el cliente HTTP y los tipos estrictos en `apps/web/src/api/generated/`.
4. **Barrera CI:** GitHub Actions regenera `openapi.json` y el SDK en cada PR; si existe divergencia no commiteada, el pipeline falla bloqueando el merge.

---

## 6. Privacidad por Diseño (RGPD + Art. 50 EU AI Act)

* **Residencia de datos 100 % en UE:** `apps/api` corre en **Google Cloud Run Madrid (`europe-southwest1`)**, Neon PostgreSQL en región **UE** y Langfuse Cloud en región **EU**.
* **Aislamiento de entradas y *PII Stripping* (`RF-05`):** No existe texto libre ni caja de chat en el MVP. La nutrición se ingesta solo como macronutrientes/micronutrientes numéricos y las sensaciones mediante escalares acotados (p. ej. sRPE). Antes de invocar `LLMProvider`, el payload elimina cualquier identificador personal y envía únicamente métricas fisiológicas anonimizadas.
* **Frontera del perfil personal (`personal-garmin`):**
  * Desactivado y oculto en producción mediante *feature flag* de entorno (`ENABLE_PERSONAL_PROFILE=false`).
  * En entorno local (`APP_ENV=local`), el propietario puede usar un proveedor externo o el local (`LLM_LOCAL_BASE_URL`) con sus datos sincronizados desde la **Garmin Personal API** (decisión del 2026-12-07). Siguen **excluidos de Langfuse Cloud**.
* **Blindaje BYOK:** `X-LLM-API-Key` reside solo en memoria efímera de la pestaña del navegador (prohibido persistir en `localStorage`, `sessionStorage`, cookies o BD). En `apps/api`, un middleware dedicado y la configuración de CORS/Cloud Run restringen los orígenes permitidos y garantizan que `X-LLM-API-Key` jamás se escriba en Cloud Logging, trazas de error ni eventos de Langfuse.
* **Transparencia (Art. 50 EU AI Act) y límite no-MDR:** Toda tarjeta de prescripción muestra de forma persistente el aviso: *«Generado por IA · Orientación deportiva, no consejo médico»*. El *system prompt* y el *guardrail* prohíben de manera absoluta diagnósticos clínicos, interpretación patológica o recomendaciones terapéuticas, con la intención de mantener el producto fuera del alcance del Reglamento de Productos Sanitarios (MDR); es una finalidad declarada, no una conclusión jurídica (véase el doc 09).

---

## 7. Alternativas Evaluadas y Descartadas

| Alternativa Descartada | Motivo Técnico de Rechazo |
| :--- | :--- |
| **Monolito Next.js Full-Stack** | Mezcla runtime JS de UI con lógica GenAI/RAG; se aleja del estándar desacoplado React + Python/FastAPI habitual en ingeniería GenAI y dificulta reutilizar el backend desde la futura app móvil. |
| **Render Free / Koyeb Free para `apps/api`** | Render Free impone *spin-down* tras 15 min con arranques en frío de 30–50 s; Koyeb Free exige preautorización de tarjeta y arranca en plan Pro de pago con instancias muy limitadas (0,1 vCPU). **Google Cloud Run (`europe-southwest1`)** ofrece 2M peticiones/mes gratis, arranque ligero (~1–3 s) y residencia en Madrid. |
| **Supabase Free + Supabase Auth** | Aplica pausa automática a los 7 días de inactividad (riesgo de caída en evaluación de portfolio) y añade superficie de Auth innecesaria para un MVP basado en 4 perfiles *seeded* sin registro público. |
| **Expo Web para el MVP Web** | Introduce fricción en layouts desktop responsive, gráficas interactivas complejas y CSS respecto a React 19 + Vite 8 + Tailwind v4. Expo se reserva intacto para `ADR-001`. |
| **Índice `IVFFlat` en `pgvector`** | Exige reentrenamiento manual de listas al crecer el corpus y degrada el *recall* con filtros SQL. Se veta explícitamente en favor de `HNSW` con `hnsw.iterative_scan`. |
| **Embeddings cloud en runtime (`gemini-embedding-001`)** | Incompatibilidad directa con BYOK puro multi-proveedor: un evaluador usando clave de OpenAI o ejecución local no podría vectorizar consultas en el mismo espacio vectorial sin mantener una clave Gemini en el servidor. |
| **Modelo ONNX embebido en el contenedor `apps/api`** | Incrementa el consumo base de RAM (~150–250 MB) y el tamaño de imagen Docker, alargando el *cold start* en Cloud Run, siendo innecesario al no existir consultas de texto libre. |
| **Chatbot conversacional de texto libre en MVP** | Abre superficie de *prompt injection*, riesgo regulatorio MDR, *LLM-jacking* y dificulta la evaluación cuantitativa determinista frente a un flujo agéntico estructurado. |
| **`python-garminconnect` integrado en el producto** | Librería no oficial dependiente de ingeniería inversa y credenciales de sesión; se sustituye en el producto por la **Garmin Personal API** oficial para el perfil personal local. |

---

## 8. Riesgos y Mitigaciones

| Riesgo | Impacto | Mitigación Arquitectónica |
| :--- | :--- | :--- |
| ***Cold start* en `Cloud Run` (`min-instances=0`, ~1–3 s) + *scale-to-zero* de Neon (~1–2 s)** | Primera petición tras inactividad ligeramente superior al objetivo < 200 ms. | Se acota el SLA `< 200 ms` (p95) a **instancia caliente**; `apps/web` (CDN) abre instantáneamente con *skeletons*; al no cargar modelos ML en RAM (Opción A), el contenedor FastAPI arranca en ~1–3 s y expone `GET /health`. |
| **Sobrecoste accidental en Google Cloud Run** | Facturación imprevista por picos de tráfico o configuración de `min-instances > 0`. | Configuración estricta en Always Free Tier: `min-instances=0`, `max-instances=2`, `memory=512Mi`, sin *keep-alive* artificiales y alerta de presupuesto en GCP fijada en 1 €. |
| **No-determinismo residual en APIs LLM cloud** | Variación menor de redacción pese a `temperature=0.0` y `seed` por *batching* interno en GPU. | Determinismo del 100 % en Nodos 1–3, cifras fisiológicas, `decision_status`, `guardrail` y citas verificables (determinismo funcional); Modo Demo garantiza identidad 100 % bit-a-bit mediante snapshots congelados en `seed.sql`. |
| **SSRF o filtración de `X-LLM-API-Key` en Modo Live** | Uso indebido de `apps/api` como proxy interno o exposición de credenciales de evaluadores. | Lista blanca estricta (`gemini` \| `openai`) con URLs base hardcodeadas en producción, prohibición de URLs de cliente, CORS estricto y filtrado de cabeceras sensibles en middlewares, Cloud Logging y Langfuse. |
| **Deriva de contratos API <-> UI** | Errores en tiempo de ejecución en React tras cambios en FastAPI. | Pipeline obligatorio `@hey-api/openapi-ts` + *drift gate* bloqueante en GitHub Actions. |
| **Indisponibilidad o límite de cuota en Langfuse Cloud** | Bloqueo o aumento de latencia al ejecutar el Coach en vivo. | Envío asíncrono *best-effort* en modo ***fail-open***: si Langfuse falla o no hay credenciales, el grafo responde con normalidad. |
| **Corrupción de datos Demo por usuarios concurrentes** | Un evaluador altera métricas y rompe la vista de otro. | Registros Demo estrictamente de solo lectura en Neon; los cambios de `CU-05` se calculan vía endpoint *stateless* sobre estado efímero de sesión en cliente. |

---

## 9. Trazabilidad hacia Casos de Uso (`CU-01` .. `CU-05`)

| Caso de Uso | Componentes Arquitectónicos Implicados | Contratos / Módulos Clave | Verificación Automatizada en CI |
| :--- | :--- | :--- | :--- |
| **CU-01** — Modo Demo y Sincronización Biométrica | `apps/web` (selector 3 perfiles) · `apps/api` · `Neon (seed.sql)` · Garmin Personal API (solo `APP_ENV=local`) | `GET /api/v1/users/{id}/dashboard` · `ENABLE_PERSONAL_PROFILE` · columna `source_device` | `pytest` (integración `/dashboard` + contrato `seed.sql`) + Playwright smoke test |
| **CU-02** — Cálculo Fisiológico Determinista | `apps/api/app/domain/` (Python puro, sin LLM) | `FitnessScore` (30/30/40) · `LnRMSSD` + `SWC1/SWC2` · `sRPE` + `EWMA ACWR` · `e1RM` · Carbs Jeukendrup/ACSM | `pytest` unitario sobre `apps/api/app/domain/` (cobertura >= 90 %) |
| **CU-03** — Prescripción Diaria con RAG (`LangGraph`) | `apps/api/app/agent/` (4 nodos) · `Neon (HNSW + query_template_embeddings + tsvector RRF)` · `LLMProvider (BYOK)` · `Langfuse (EU)` | `POST /api/v1/coach/prescribe` · `DailyPrescription` (Pydantic v2) · `match_knowledge_chunks` | Suite `eval-rag` en `pytest` (10 perfiles sintéticos: *Safety* 100 %, *JSON* 100 %, *Grounding* 100 %, *Hit Rate@5* >= 85 %) |
| **CU-04** — Trazabilidad de Evidencia en UI | `apps/web` (*EvidenceDrawer* + aviso Art. 50 EU AI Act) · SDK OpenAPI | `EvidenceChunk` (`chunk_id`, `source_title`, `rrf_score`) | `Vitest` + React Testing Library (render de citas, scores y estados de carga/error) |
| **CU-05** — Decisión Diaria Reactiva (*Posponer / Descanso*) | `apps/web` (estado efímero de sesión) · `apps/api` (endpoint *stateless* + `app/domain/`) | `POST /api/v1/nutrition/recalculate` (0 escrituras en filas Demo de Neon) | `pytest` (recálculo *stateless*) + Playwright E2E (acción usuario -> respuesta FastAPI -> UI actualizada) |

---

**Actualización (2026-12-18, gráficos):** este ADR sigue citando **Recharts** (diagrama de §3 y tabla de §4), pero la dependencia se retiró el 2026-12-14 (#248, `chore/legacy-prune-deps`) al desaparecer la app de escritorio: las gráficas de la maqueta móvil son SVG propio, sin librería de gráficos. El resto de las decisiones de capa sigue vigente; el texto de arriba se conserva como registro histórico.

**Actualización 2026-12-18 (versiones, alojamiento y claves):** las versiones de §4 son las de la decisión; las vigentes están en `apps/web/package.json` y `apps/api/pyproject.toml` (por ejemplo, FastAPI `>=0.167.0`, LangGraph `>=1.3.2`, Biome `^2.6.10`). Cloud Run quedó sustituido por Vercel (`ADR-004`). El modal BYOK y el conmutador *Live* ya no existen en la web (`ADR-011`; BYOK solo por API en local). La demo en vivo usa una clave de servidor de Groq (`ADR-013`), así que «0 claves en servidor» ya no rige para la demo. El texto de arriba se conserva como registro histórico.
