# Detalle técnico (ampliación del README)

Material que estaba en el [README](../../README.md) y se trasladó aquí el 2026-12-16 para que la portada se lea en un par de minutos. El texto se conserva tal cual: solo se ajustaron las rutas de los enlaces y se añadieron frases que enlazan con el README; nada se ha suavizado. Los límites sin verificar están resumidos en el README, en [Estado del proyecto](../../README.md#estado-del-proyecto), y completos en [`15-EVIDENCIA-Y-ESTADO.md`](15-EVIDENCIA-Y-ESTADO.md#estado-detallado).

Otras lecturas: [recorrido de arquitectura de 10 minutos](00-RECORRIDO-DE-ARQUITECTURA.md), [seis diagramas con sus fuentes en el código](ARQUITECTURA_DIAGRAMAS.md), [RAG y evaluación (doc 08)](../backend/08-RAG_ARCHITECTURE_EVAL.md) y [entorno local, DoD y CI (doc 07)](../infra/07-TESTING_AND_CI.md).

## Índice

- [1. Flujo de una petición](#1-flujo-de-una-petición)
- [2. Grafo del Coach (LangGraph)](#2-grafo-del-coach-langgraph)
- [3. Recuperación híbrida (RAG)](#3-recuperación-híbrida-rag)
- [4. Modelo de datos y aislamiento (RLS)](#4-modelo-de-datos-y-aislamiento-rls)
- [5. Canal de calidad y entrega](#5-canal-de-calidad-y-entrega)
- [6. Evaluación RAG (`eval-rag`) y sus límites](#6-evaluación-rag-eval-rag-y-sus-límites)
- [7. Arranque local: comprobaciones y opciones](#7-arranque-local-comprobaciones-y-opciones)
- [8. Todas las pruebas](#8-todas-las-pruebas)

## 1. Flujo de una petición

La web pide la prescripción del día con `prescribe-demo`; el modo Live BYOK solo existe en local y se prueba con un cliente HTTP (la web ya no tiene selector Live):

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant W as Web (React)
    participant A as API (FastAPI)
    participant D as Dominio
    participant G as Grafo LangGraph
    participant P as PostgreSQL (RLS)
    participant L as LLM

    U->>W: Abre el Resumen
    W->>A: POST /api/v1/coach/prescribe-demo
    A->>P: set_config('app.current_user_id', id)
    P-->>A: Snapshot guardado (políticas RLS)
    A-->>W: DailyPrescription con citas

    rect rgba(127, 127, 127, 0.12)
    Note over U,L: Modo Live BYOK · solo en local (APP_ENV=local), con ENABLE_LIVE_COACH
    U->>A: Cliente HTTP local (p. ej. curl)<br/>POST /api/v1/coach/prescribe<br/>X-LLM-Provider · X-LLM-API-Key
    A->>P: Biometría, cargas, historial
    A->>D: Métricas, zonas, nutrición
    A->>G: invoke(CoachContext)
    G->>P: match_knowledge_chunks_by_template
    G->>L: Prompt con métricas sin identificadores
    L-->>G: Borrador JSON
    G-->>A: Borrador validado o fallback
    A-->>U: DailyPrescription (source_mode = live_byok)
    end
```

Con `ENABLE_LIVE_DEMO` activo, `prescribe-demo` genera antes en vivo con Groq (cifras inventadas, con presupuesto y gobernador TPM) y solo cae al *snapshot* ante cualquier negativa: secuencia completa en [ARQUITECTURA §2](ARQUITECTURA_DIAGRAMAS.md#2-secuencia-de-prescribe-demo-snapshot-frente-a-modo-en-vivo).

## 2. Grafo del Coach (LangGraph)

Cuatro nodos en secuencia ([`app/agent/graph.py`](../../apps/api/app/agent/graph.py)). Los tres primeros son deterministas; solo el cuarto llama al modelo, y su salida no se sirve sin pasar los *guardrails*.

```mermaid
flowchart TD
    CTX(["CoachContext<br/>métricas numéricas sin identificadores"])

    N1["<b>① evaluate_safety_guardrails</b><br/>app/domain/safety_guardrails.py<br/>flags, zona máxima, RPE máximo, reducción de volumen"]
    N2["<b>② synthesize_queries</b><br/>app/agent/query_synthesizer.py<br/>elige claves de plantilla según contexto y flags"]
    N3["<b>③ retrieve_evidence</b><br/>app/agent/retriever.py<br/>HNSW + texto completo + RRF · hasta 8 fragmentos"]

    subgraph N4["<b>④ coach_and_guardrail</b> · app/agent/coach.py"]
        direction TB
        DRAFT["LLM redacta un borrador JSON<br/>con esquema forzado"]
        CHECK{"check_draft + cifras y términos<br/>¿respeta seguridad, catálogo,<br/>nivel y citas?"}
        OK(["accepted / repaired"])
        TR(["trimmed<br/>sin las frases sin cita"])
        FB(["fallback determinista<br/>session_plans.fallback_draft"])
        DRAFT --> CHECK
        CHECK -- "sí" --> OK
        CHECK -- "no · 1.er intento:<br/>se reenvían las violaciones" --> DRAFT
        CHECK -- "no · 2.º intento,<br/>solo cifras o términos sin cita" --> TR
        CHECK -- "no · 2.º intento,<br/>otro fallo" --> FB
    end

    BUILD["<b>assemble_prescription</b><br/>el código calcula FC, cargas, duración y nutrición"]
    OUT(["DailyPrescription<br/>from_fallback · safety_flags · citations"])

    CTX --> N1 --> N2 --> N3 --> N4 --> BUILD --> OUT
```

Los *flags* del nodo ① son vinculantes y la decisión final aplica el límite más restrictivo:

| *Flag* | Cuándo se activa (resumen) | Límite |
| :--- | :--- | :--- |
| `SEVERE_BIOMETRIC_ANOMALY` | VFC en estado crítico y, además, FC en reposo ≥ +12 lpm o < 4 h de sueño con la peor valoración de la sesión anterior | Descanso |
| `VETO_Z4_Z5` | < 5 h de sueño, FC en reposo ≥ +10 lpm o última sesión con RPE ≥ 9, entre otras señales de mala recuperación | Z1, RPE ≤ 3 |
| `OVERLOAD_SPIKE` | ACWR > 1,5 con RPE ≥ 9 o monotonía semanal > 2 | Z2, RPE ≤ 6, −20 % volumen |
| `MODULATE_TO_Z2` | VFC moderadamente suprimida o deriva cardíaca, sin vetos más graves | Z2, RPE ≤ 6, −20 % volumen |
| `COLD_START_SAFE` | Menos de 7 días de historial o VFC calibrando | Z3, RPE ≤ 7 |
| `HYBRID_SPACING` | Interferencia alta entre carrera y fuerza | Sin ejercicios de pierna |
| `REDS_FLOOR` | Disponibilidad energética baja | Suelo calórico en nutrición |

Umbrales exactos en [`safety_guardrails.py`](../../apps/api/app/domain/safety_guardrails.py) y [`docs/core/02-DOMAIN_MATH_ENGINE.md`](02-DOMAIN_MATH_ENGINE.md).

## 3. Recuperación híbrida (RAG)

El corpus propio ([`knowledge/`](../../knowledge)) son 24 documentos científicos resumidos, troceados en 63 fragmentos. En tiempo de petición **no se calcula ningún *embedding***: las consultas salen de plantillas cuyo vector se calculó offline.

```mermaid
flowchart LR
    subgraph OFFLINE["Offline · scripts/ingest_knowledge.py"]
        direction TB
        MD["knowledge/*.md"] --> E5["multilingual-e5-small<br/>384 dimensiones"]
        QT["query_templates.json"] --> E5
    end

    E5 --> KC[("knowledge_chunks<br/>embedding · search_tsv")]
    E5 --> QTE[("query_template_embeddings")]

    subgraph SQL["PostgreSQL · match_knowledge_chunks_by_template(key, 5)"]
        direction TB
        KEY["template_key"] --> VEC["Vectorial<br/>coseno con índice HNSW<br/>top 30"]
        KEY --> LEX["Léxica<br/>websearch_to_tsquery('spanish')<br/>ts_rank_cd · top 30"]
        VEC --> RRF["Reciprocal Rank Fusion<br/>Σ 1 / (60 + rango)"]
        LEX --> RRF
        RRF --> TOP["top 5 por plantilla"]
    end

    QTE --> KEY
    KC --> VEC
    KC --> LEX
    TOP --> MERGE["retrieve_evidence<br/>intercala plantillas, sin duplicados<br/>máx. 8 fragmentos"]
```

- **HNSW** (`vector_cosine_ops`, `ef_search = 100`, `iterative_scan = relaxed_order`); IVFFlat está descartado por diseño.
- **RRF con k = 60** combina rangos, no puntuaciones, así que no hace falta normalizar el coseno frente a `ts_rank_cd`. Empates resueltos por `chunk_id` para que el resultado sea reproducible.
- Detalle y evaluación: [`docs/backend/08-RAG_ARCHITECTURE_EVAL.md`](../backend/08-RAG_ARCHITECTURE_EVAL.md).

## 4. Modelo de datos y aislamiento (RLS)

17 migraciones SQL versionadas en [`apps/api/db/migrations`](../../apps/api/db/migrations). Todas las tablas de usuario cuelgan de `users` y llevan políticas RLS.

```mermaid
erDiagram
    users ||--o{ daily_biometrics : registra
    users ||--o{ workouts : realiza
    workouts ||--o{ strength_sets : contiene
    users ||--o{ daily_nutrition_logs : registra
    users ||--o{ daily_prescriptions : recibe
    users ||--o{ training_plans : sigue
    users ||--o{ weight_logs : registra
    users ||--o{ gym_routines : guarda

    users {
        text user_id PK
        boolean is_demo
        text runner_level
        text strength_level
    }
    daily_prescriptions {
        text user_id FK
        date prescription_date
        jsonb safety_flags
        jsonb citations
        boolean from_fallback
    }
    knowledge_chunks {
        text chunk_id PK
        vector_384 embedding "HNSW"
        tsvector search_tsv "GIN"
        knowledge_domain domain
    }
    query_template_embeddings {
        text template_key PK
        vector_384 embedding
        text lexical_query
    }
```

```mermaid
flowchart LR
    REQ["Petición<br/>user_id"] --> TX["Transacción con rol<br/><b>dailyfitness_app</b><br/>sin BYPASSRLS"]
    TX --> CFG["set_config<br/>app.current_user_id<br/>app.allow_personal_profile<br/>(local a la transacción)"]
    CFG --> POL{"Políticas RLS"}
    POL -- "SELECT" --> R["can_read_user_row<br/>solo filas de ese usuario"]
    POL -- "INSERT · UPDATE · DELETE" --> W["can_write_personal_row<br/>solo perfil personal habilitado<br/>is_demo = false"]
    W -. "perfil Demo" .-> DENY(["rechazado por PostgreSQL"])
```

El esquema completo, los roles y las funciones de búsqueda están en [`docs/backend/03-DATABASE_SCHEMA_RLS.md`](../backend/03-DATABASE_SCHEMA_RLS.md).

## 5. Canal de calidad y entrega

Ningún cambio llega a `main` sin pasar las cinco comprobaciones obligatorias, y ninguno llega a producción sin una aprobación manual. `ci.yml` tiene seis *jobs*: los cinco obligatorios y `docs` (enlaces de la documentación, informativo). En un PR que solo cambia documentación, `api`, `web` y `compose` se ejecutan pero se saltan sus pasos pesados ([doc 07 §4](../infra/07-TESTING_AND_CI.md)).

```mermaid
flowchart LR
    BR["Rama corta<br/>Conventional Commits"] --> PR["Pull request<br/>con plantilla"]

    subgraph CI["ci.yml · checks obligatorios del ruleset de main"]
        direction TB
        C1["api<br/>Ruff · Pytest · dominio ≥ 90 %"]
        C2["web<br/>Biome · tsc · Vitest · build · size"]
        C3["contracts<br/>OpenAPI ↔ cliente TS"]
        C4["compose<br/>stack completo + Playwright E2E"]
        C5["privacy<br/>guarda de datos y secretos"]
        C1 ~~~ C2 ~~~ C3 ~~~ C4 ~~~ C5
    end

    PR --> CI
    PR --> CQ["CodeQL"]
    CI --> AM["Auto-merge<br/>squash"]
    AM --> MAIN[("main")]
    MAIN --> TAG["Etiqueta vX.Y.Z"]
    TAG --> REL["release.yml<br/>GitHub Release<br/>desde CHANGELOG"]
    TAG --> DEP

    subgraph DEP["deploy.yml · manual, entorno production con aprobación"]
        direction TB
        D1["Migraciones Neon<br/>+ seed Demo"] --> D2["Deploy API<br/>Vercel"] --> D3["Deploy Web<br/>Vercel"] --> D4["Smoke checks<br/>de producción"]
    end
```

Qué garantiza cada comprobación y cómo se despliega: [README, «Calidad, CI y entrega»](../../README.md#calidad-ci-y-entrega).

## 6. Evaluación RAG (`eval-rag`) y sus límites

Cinco ejecuciones sobre 10 y luego 14 perfiles sintéticos (los 4 últimos, uno por objetivo de carrera), todas con los cuatro criterios superados (seguridad, esquema JSON, citas existentes y *Hit Rate@5*):

| Ejecución | Seguridad | Esquema | Citas | *Hit Rate@5* | Latencia por prescripción |
| :--- | ---: | ---: | ---: | ---: | :--- |
| LLM falso (CI, 2026-12-07) | 10/10 | 10/10 | 10/10 | 10/10 | — |
| `qwen3.5-9b-coach` local con *embeddings* reales (2026-12-13) | 10/10 | 10/10 | 10/10 | 10/10 | mediana 4,3 s, máx. 10,6 s |
| LLM falso, 14 perfiles con objetivos de carrera, *embeddings* reales (2026-12-13) | 14/14 | 14/14 | 14/14 | 14/14 (13/14 con los de prueba) | — |
| `qwen3.5-9b-coach` local, 14 perfiles, *embeddings* reales (2026-12-13) | 14/14 | 14/14 | 14/14 | 14/14 | mediana 5,3 s, máx. 11,0 s |
| `qwen3.5-9b-coach` local, 14 perfiles, *embeddings* reales, nueva ejecución (2026-12-13, `1e90e2b`) | 14/14 | 14/14 | 14/14 | 14/14 | mediana 5,3 s, máx. 11,0 s |

Con el modelo real y 10 perfiles, 7 borradores se aceptaron a la primera, 3 tras una reparación y ninguno se sustituyó por la sesión determinista; con 14 perfiles, 9, 5 y ninguno, también en la nueva ejecución (reparados `EVAL-05`, `EVAL-06`, `EVAL-07`, `EVAL-08` y `EVAL-14`; el respaldo de las citas coincide: 6 de 13 casos, 21 de 33 términos). El modelo no es determinista: otra ejecución del mismo día dio 4 reparaciones con 10 perfiles. Detalle en [`docs/backend/08-RAG_ARCHITECTURE_EVAL.md`](../backend/08-RAG_ARCHITECTURE_EVAL.md) (respaldo de las citas en §7.5). Lo que estos números no demuestran:

- Con el LLM falso, 6 de los 10 borradores se rechazaron y se sirvió la sesión determinista: la seguridad mide en buena parte los *guardrails*.
- Las citas existen, pero no siempre respaldan el texto. Una comprobación léxica sin umbral (cifras, zonas y tipos de sesión de la explicación frente al texto de los fragmentos citados) daba con el modelo real 5-6 de 13 casos respaldados, casi siempre porque la explicación describía la sesión con zonas que el fragmento no nombra. Tras pedir al modelo que no repita la sesión y comprobar sus cifras (doc 08 §7.9) da 10 de 13 en dos ejecuciones; siguen fallando `EVAL-05`, `EVAL-08` y `EVAL-11`. No entiende negaciones ni frases sin cifras.
- *Hit Rate@5* discrimina poco: con *embeddings* sin significado también pasa.
- Con 63 filas (47 antes de los objetivos de carrera), PostgreSQL recorre la tabla sin usar HNSW. Con vectores sintéticos de 384 dimensiones (el peor caso) el *recall@10* con `ef_search` 100 fue 1,000 con 47 filas, 0,998 con 1 000, 0,589 con 10 000 y 0,237 con 50 000; el índice solo se usa a partir de unas 10 000 filas. Con el corpus real y el hardware de Neon no está medido ([§7.6](../backend/08-RAG_ARCHITECTURE_EVAL.md)).

Ninguna de estas ejecuciones usó un proveedor en la nube. Con Groq (`openai/gpt-oss-20b`, 2026-12-16 a 2026-12-18) se midieron 11 de 14 perfiles: 11/11 en seguridad, citas del corpus y *Hit Rate@5*, p95 de 2,2 s, pero **solo 2/11 con las citas respaldadas por el texto**, medido antes de #400. Como referencia local, con la misma convención (casos respaldados sobre casos con términos clave): 10/13 con `qwen3.5-9b-coach` tras §7.9 (mismo *prompt* que Groq) y 9/10 y 9/9 con `qwen4-swift` tras el control de zonas y tipos de sesión de #400 (9 de los 14 perfiles, [doc 08 §7.11](../backend/08-RAG_ARCHITECTURE_EVAL.md)); tabla y convención en [doc 08 §7.10](../backend/08-RAG_ARCHITECTURE_EVAL.md).

## 7. Arranque local: comprobaciones y opciones

El arranque básico (`docker compose up --build`, puertos y variables) está en el [README](../../README.md#arranque-local). Lo siguiente lo completa.

Comprueba que responde (en PowerShell usa `curl.exe`):

```bash
curl http://localhost:8000/api/v1/users
curl -X POST http://localhost:8000/api/v1/coach/prescribe-demo -H "content-type: application/json" -d '{"user_id":"demo-optimo"}'
```

La primera lista los cuatro perfiles Demo; la segunda devuelve el *snapshot* precalculado de la sesión del día. En la web, el selector de escenarios (ventana ancha) cambia entre ellos.

Para parar y borrar contenedores, volumen de datos e imágenes construidas: `docker compose down -v --rmi local`.

En local, Compose activa además el **Modo Live**. Para verlo como la demo pública, arranca con `ENABLE_LIVE_COACH=false`.

### Modo Live (opcional)

1. Carga el corpus y las plantillas. Necesita [uv](https://docs.astral.sh/uv/) y descarga el modelo de *embeddings*:

   ```bash
   cd apps/api
   DATABASE_OWNER_URL=postgresql://dailyfitness_owner:local_owner_only@localhost:5432/dailyfitness \
     uv run --group ingest python scripts/ingest_knowledge.py
   ```

   La contraseña es el valor local desechable de `compose.yaml`.

2. La web ya no tiene selector Live: el modo BYOK local se prueba con `curl` contra `POST /api/v1/coach/prescribe` y las cabeceras `X-LLM-Provider`/`X-LLM-API-Key` (solo `APP_ENV=local`).
   - **Local:** por defecto se usa Ollama en el equipo anfitrión. Indica en `COMPOSE_LLM_LOCAL_MODEL` un modelo que tengas instalado.
   - **Gemini u OpenAI:** tu propia clave va solo en la cabecera de esa petición; no se guarda.

### Perfil personal con Garmin (opcional, solo local)

Define `ENABLE_PERSONAL_PROFILE=true` y `GARMIN_PERSONAL_API_TOKEN` en `.env`. Contrato y limitaciones: [`docs/backend/05-HEALTH_SYNC_CONTRACTS.md`](../backend/05-HEALTH_SYNC_CONTRACTS.md).

## 8. Todas las pruebas

Fuera de Docker hacen falta Node `>= 22.18`, `pnpm` (versión fijada en `package.json`) y `uv`. Instala primero las dependencias web con `pnpm install` en la raíz.

```bash
# API (en apps/api)
uv run ruff check . && uv run pytest --cov=app/domain --cov-fail-under=90

# Web (en apps/web)
pnpm biome check . && pnpm tsc --noEmit && pnpm vitest run && pnpm build

# Extremo a extremo, con el stack arrancado con ENABLE_LIVE_COACH=false (en apps/web)
pnpm exec playwright install chromium   # solo la primera vez
pnpm test:e2e

# Contrato OpenAPI (desde la raíz)
(cd apps/api && uv run python scripts/export_openapi.py)
pnpm --filter web generate:api
git diff --exit-code

# Guarda de privacidad (desde la raíz)
bash tools/privacy-guard.sh
```

Las pruebas de base de datos y `eval-rag` necesitan `DATABASE_OWNER_URL` apuntando a una base **desechable** y migrada; sin la variable se omiten en local. Más detalle en [`docs/infra/07-TESTING_AND_CI.md`](../infra/07-TESTING_AND_CI.md).
