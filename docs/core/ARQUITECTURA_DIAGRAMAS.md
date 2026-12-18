# Diagramas de arquitectura (Mermaid)

Seis diagramas de DailyFitness, cada uno con las rutas del código de las que sale. Se leen directamente en GitHub (Mermaid). Para una lectura guiada, véase el [recorrido de 10 minutos](00-RECORRIDO-DE-ARQUITECTURA.md); las decisiones están en el [índice de ADR](adr/README.md).

**Criterio de verificación.** Cada diagrama se contrastó con el código de este repositorio (revisión de `main` del 2026-12-15). Lo que no se pudo comprobar en el código se marca con **[sin verificar]**: son datos de configuración fuera del repositorio (variables de Vercel, ajustes de Neon). Los diagramas no aportan cifras de rendimiento ni de calidad; esas están en el [README](../../README.md) y en el [doc 08](../backend/08-RAG_ARCHITECTURE_EVAL.md).

## 1. Topología de despliegue

```mermaid
flowchart LR
  User["Navegador / iPhone simulado"] -->|HTTPS| Web["Vercel: web estática<br/>dailyfitness-sigma.vercel.app"]
  Web -->|"connect-src (CSP)"| API["Vercel: API FastAPI<br/>dailyfitness-api.vercel.app<br/>región fra1"]
  API -->|"SQL, rol dailyfitness_app + RLS"| Neon[("Neon Postgres 17<br/>pgvector")]
  API -.->|"solo si ENABLE_LIVE_DEMO,<br/>cifras inventadas"| Groq["Groq (EE. UU.)<br/>demo en vivo"]
  Gha["GitHub Actions<br/>synthetic-monitoring.yml<br/>cada 6 h"] -->|"tools/smoke-prod.sh:<br/>health, users, prescribe-demo"| API
  Gha -->|"GET /"| Web
  Dep["GitHub Actions<br/>deploy.yml (manual, entorno production)"] -->|"migraciones + seed<br/>scripts/setup_database.py"| Neon
  Dep -->|"vercel deploy --prod"| Web
  Dep -->|"vercel deploy --prod"| API
```

Fuentes:

- Web y API son dos proyectos de Vercel: la CSP de `apps/web/vercel.json` permite `connect-src 'self' https://dailyfitness-api.vercel.app`; `apps/api/vercel.json` fija `regions: ["fra1"]`.
- URLs de producción: `API_URL` y `WEB_URL` por defecto en `tools/smoke-prod.sh` (líneas 8-9).
- Monitorización: `.github/workflows/synthetic-monitoring.yml` (`cron: "17 */6 * * *"`, también `workflow_dispatch`); `tools/smoke-prod.sh` llama a `/health`, `/api/v1/users` y `/api/v1/coach/prescribe-demo` (una sola petición de prescripción por ejecución). El *script* también hace `GET $WEB_URL/` (paso `web`, línea 52).
- Despliegue: `.github/workflows/deploy.yml` (entorno `production`, ejecuta `scripts/setup_database.py` con la URL de propietario de Neon). Los pasos «Deploy API to Vercel» y «Deploy Web to Vercel» (`vercel deploy --prod`) y unos *smoke checks* finales están en el mismo archivo; guía de publicación en el [doc 12](../infra/12-DEPLOYMENT_SECURITY_AUDIT.md).
- Groq: `LIVE_PROVIDER` admite `groq` o `mistral` (`apps/api/app/config.py`); la URL base `https://api.groq.com/openai/v1` está en `apps/api/app/agent/llm.py`. Que producción tenga hoy `LIVE_PROVIDER=groq` y `ENABLE_LIVE_DEMO=true` es lo que afirma el README: **[sin verificar]** en Vercel (no se leyeron las variables).
- Versión de PostgreSQL y extensión: ADR-004 y `AGENTS.md`; no se consultó la consola de Neon.

## 2. Secuencia de `prescribe-demo`: snapshot frente a modo en vivo

```mermaid
sequenceDiagram
  autonumber
  participant W as Web (maqueta)
  participant A as API: prescribe_demo
  participant DB as Neon (RLS, solo lectura)
  participant B as DailyBudget (live_budget_usage)
  participant G as TpmGovernor
  participant L as Groq (grafo LangGraph)
  participant C as SnapshotCache (TTL 300 s)

  W->>A: POST /api/v1/coach/prescribe-demo (user_id, plan_variant)
  A->>DB: fetch_history (rls_transaction)
  DB-->>A: historial o nada
  alt no es perfil Demo o sin biometría
    A-->>W: 404 PROFILE_NOT_FOUND
  end
  alt live_demo_enabled = false
    Note over A: log live_fallback reason=disabled
  else modo en vivo activado
    A->>B: reserve(ip, LIVE_MAX_CALLS = 4)
    alt presupuesto agotado
      B-->>A: budget_global, budget_ip o budget_store_down (almacén caído o lento: falla cerrado)
      Note over A: log live_fallback reason=...
    else reservado
      A->>G: reserve()
      alt ventana de tokens llena o bloqueo por 429 previo
        G-->>A: None
        A->>B: refund(4)
        Note over A: log live_fallback reason=tpm_wait
      else ticket concedido
        A->>L: prescribe(context, source_mode=live_server)
        alt respuesta válida (accepted / repaired / fallback determinista del grafo)
          L-->>A: DailyPrescription
          A->>G: settle(tokens reales)
          A->>B: refund(4 - llamadas hechas)
          A-->>W: 200 prescripción en vivo
        else LLMError 429
          L--xA: error
          A->>G: settle y rate_limited(retry-after)
          Note over A: log live_fallback reason=provider_429
        else otro error del proveedor o del grafo
          L--xA: error
          Note over A: log live_fallback reason=provider_error
        end
      end
    end
  end
  A->>C: get((user_id, plan_variant))
  alt acierto de caché
    C-->>A: snapshot
    A-->>W: 200 snapshot (precalculated)
  else fallo de caché
    A->>DB: fetch_latest_prescription
    alt no existe snapshot
      A-->>W: 404 PRESCRIPTION_NOT_FOUND
    else existe
      A->>C: put(clave, snapshot)
      A-->>W: 200 snapshot (precalculated)
    end
  end
```

Fuentes:

- Flujo, códigos de motivo (`disabled`, `tpm_wait`, `provider_429`, `provider_error`) y errores 404: `prescribe_demo`, `run_server_live` y `log_fallback` en `apps/api/app/api/coach.py`.
- Motivos de presupuesto `budget_ip` / `budget_global` y `budget_store_down`: `DailyBudget.reserve` en `apps/api/app/services/live_budget.py`; los contadores persistentes están en la tabla `live_budget_usage` (migración `017_live_budget_usage.sql`) y, si la base de datos falla o tarda más de 300 ms, la ejecución se rechaza con `budget_store_down` y se sirve el *snapshot*, sin 5xx (falla cerrado desde la auditoría de seguridad del 2026-12-18).
- `LIVE_MAX_CALLS = 4` (2 intentos de borrador × (1 llamada + 1 reintento)): `apps/api/app/agent/llm.py`.
- `TpmGovernor`: ventana deslizante de 60 s (`TPM_WINDOW_S`), estimación igual al uso real de la ejecución anterior, bloqueo hasta el `retry-after` tras un 429; con `limit = 0` queda desactivado (`live_tpm_limit` por defecto 0, `apps/api/app/config.py`). Es por instancia, no compartido.
- Caché de *snapshots*: TTL 300 s y 16 entradas máximo, solo *snapshots* guardados (`apps/api/app/services/snapshot_cache.py`).
- Una ejecución en vivo cuyo borrador falla las guardas cae en el borrador determinista **dentro del grafo** (`outcome == "fallback"`, `from_fallback = true`); no equivale al *snapshot* guardado. Véase el diagrama 3.
- Valores de producción (90 llamadas al día, 12 por IP, `LIVE_TPM_LIMIT=8000`): los cita el README; **[sin verificar]** en Vercel. Los valores por defecto del código son 200 y 20 para presupuesto (`config.py`).

## 3. Grafo LangGraph lineal y sus *guardrails*

```mermaid
flowchart TD
  S([START]) --> N1["1 evaluate_safety_guardrails<br/>app/domain/safety_guardrails.py<br/>vetos deterministas, antes de cualquier prompt"]
  N1 --> N2["2 synthesize_queries<br/>app/agent/query_synthesizer.py<br/>claves de plantilla, sin texto libre"]
  N2 --> N3["3 retrieve_evidence<br/>app/agent/retriever.py<br/>HNSW + tsvector + RRF (diagrama 4)"]
  N3 --> N4["4 coach_and_guardrail<br/>app/agent/coach.py: run_coach"]
  N4 --> E([END])

  subgraph N4G["Dentro del nodo 4 (máx. 2 intentos: borrador + reparación)"]
    direction TB
    P["Borrador JSON del LLM"] --> V1["ground_citations<br/>solo fragmentos recuperados"]
    V1 --> V2["check_draft<br/>coherencia con la sesión, vocabulario médico,<br/>límite de zona del veto"]
    V2 --> V3["figure_violations<br/>cifras ancladas al contexto o a la evidencia"]
    V3 --> V4["term_violations<br/>zonas y tipos citados (UNGROUNDED_TERM)"]
    V4 -->|sin violaciones| OK["accepted / repaired"]
    V4 -->|"con violaciones: reintento con lista de arreglos"| P
    V4 -->|"2.º intento, solo UNGROUNDED_*"| TR["trim_ungrounded<br/>outcome = trimmed"]
    V4 -->|"2.º intento, otro fallo o recorte vacío"| FB["fallback_draft determinista<br/>outcome = fallback"]
  end
  N4 -.-> P
  OK --> AS["assemble_prescription<br/>DailyPrescription (from_fallback)"]
  TR --> AS
  FB --> AS
```

Fuentes:

- Nodos y aristas lineales: `build_coach_graph` en `apps/api/app/agent/graph.py` (`add_node` ×4, `add_edge` de `START` a `END`); el *docstring* del módulo dice «Nodes 1-3 are deterministic; node 4 calls the LLM».
- Bucle de reparación y respaldo: `run_coach` en `apps/api/app/agent/coach.py` (`MAX_ATTEMPTS = 2`, `Outcome = accepted | repaired | trimmed | fallback`). Si el 2.º borrador solo falla por `UNGROUNDED_FIGURE` o `UNGROUNDED_TERM`, `trim_ungrounded` quita esas frases y, si lo que queda pasa todas las comprobaciones, se sirve con `outcome = trimmed`; un fallo de seguridad o de estructura siempre va al *fallback*. Los errores del proveedor **no** se absorben ahí: se propagan (comentario en el código) y los gestiona `run_server_live`.
- Comprobaciones de salida: `ground_citations`, `figure_violations`, `term_violations`, `trim_ungrounded` y la familia `check_draft` en `apps/api/app/agent/output_guardrails.py`, `apps/api/app/agent/figure_grounding.py` y `apps/api/app/agent/term_grounding.py` (nombres de las reglas internas de `check_draft` no desglosados: **[sin verificar]** el detalle fino de cada regla; consúltese el [doc 08](../backend/08-RAG_ARCHITECTURE_EVAL.md)).
- Otros *guardrails* del producto (sin texto libre, BYOK, filas Demo de solo lectura, solo HNSW, aviso Art. 50): tabla en el [recorrido §2](00-RECORRIDO-DE-ARQUITECTURA.md).

## 4. Recuperación RAG: HNSW + `tsvector` + RRF

```mermaid
flowchart TD
  K["template_keys (nodo 2)"] --> R["retrieve_evidence<br/>una consulta por clave"]
  R --> M["match_knowledge_chunks_by_template(clave, 5)"]
  M --> Q[("query_template_embeddings<br/>embedding 384d precalculado,<br/>lexical_query, target_domains")]
  Q --> F["match_knowledge_chunks(embedding, lexical_query,<br/>dominios, 5, rrf_k = 60, pool = 30)"]
  F --> V["vector_candidates<br/>distancia coseno sobre embedding<br/>índice HNSW (m=16, ef_construction=128)<br/>ef_search=100, iterative_scan relaxed_order"]
  F --> L["lexical_candidates<br/>ts_rank_cd sobre search_tsv (spanish, GIN)<br/>websearch_to_tsquery"]
  V --> U["fused: FULL OUTER JOIN por chunk_id<br/>rrf = 1/(60 + rango_vec) + 1/(60 + rango_lex)"]
  L --> U
  U --> O["ORDER BY rrf DESC, chunk_id ASC<br/>LIMIT 5 por plantilla"]
  O --> I["Intercalado entre plantillas (zip_longest)<br/>sin duplicados, máx. 8 fragmentos"]
  I --> E["evidence → nodo 4 y citas"]
```

Fuentes:

- Funciones SQL, CTE `vector_candidates` / `lexical_candidates` / `fused`, constantes `p_rrf_k = 60`, `p_candidate_pool = 30`, `hnsw.ef_search = 100` e `iterative_scan = relaxed_order`: `apps/api/db/migrations/001_initial_schema.sql` (`match_knowledge_chunks`, `match_knowledge_chunks_by_template`).
- Índices: `idx_knowledge_chunks_embedding_hnsw` (`vector_cosine_ops`, `m = 16`, `ef_construction = 128`) e `idx_knowledge_chunks_search_tsv_gin` en la misma migración; `search_tsv` es una columna generada con pesos A/B/C (título, sección, contenido). IVFFlat está vetado (RNF-09, comentario en la migración).
- Cliente: `MATCH_COUNT = 5`, `MAX_CHUNKS = 8` e intercalado con `zip_longest` en `apps/api/app/agent/retriever.py`.
- Los *embeddings* de las consultas se calculan sin conexión (`query_template_embeddings`), de modo que en la petición no hay llamada a ningún modelo de *embeddings*; el modelo registrado por defecto es `intfloat/multilingual-e5-small` (columna `embedding_model`).
- Límite conocido: con el corpus actual PostgreSQL recorre la tabla sin usar HNSW; véase el README («Sin verificar») y el [doc 08 §7.6](../backend/08-RAG_ARCHITECTURE_EVAL.md). El diagrama describe el diseño de la consulta, no un plan de ejecución medido.

## 5. Modelo de datos (migraciones 001-017)

```mermaid
erDiagram
  users ||--o{ daily_biometrics : "user_id"
  users ||--o{ workouts : "user_id"
  users ||--o{ daily_nutrition_logs : "user_id"
  users ||--o{ daily_prescriptions : "user_id"
  users ||--o{ training_plans : "user_id (006)"
  users ||--o{ weight_logs : "user_id (012)"
  users ||--o{ gym_routines : "user_id (015)"
  workouts ||--o{ strength_sets : "workout_id + user_id"

  users {
    text user_id PK
    bool is_demo
    bool is_personal
    text runner_level "008, 011"
    text training_goal "016"
    date race_date "016"
  }
  daily_biometrics { text user_id FK }
  workouts { text user_id FK }
  strength_sets { text user_id FK }
  daily_nutrition_logs { text user_id FK }
  daily_prescriptions {
    text user_id FK
    text source_mode
    bool from_fallback "004"
  }
  training_plans { text user_id FK }
  weight_logs { text user_id FK }
  gym_routines { text user_id FK }
  knowledge_chunks {
    text chunk_id PK
    vector embedding "384d, HNSW"
    tsvector search_tsv "GIN"
  }
  query_template_embeddings {
    text template_key PK
    vector embedding "384d"
  }
  live_budget_usage {
    date day PK
    text scope PK "global o HMAC de IP"
    int calls
  }
```

Reglas de seguridad por fila (RLS), todas en la migración `001_initial_schema.sql` salvo indicación:

| Elemento | Qué hace |
| :--- | :--- |
| Tablas con RLS | `users`, `daily_biometrics`, `workouts`, `strength_sets`, `daily_nutrition_logs`, `daily_prescriptions`; después `training_plans` (006), `weight_logs` (012) y `gym_routines` (015), con las mismas políticas; `ENABLE` y `FORCE ROW LEVEL SECURITY` en las nueve |
| Lectura | `can_read_user_row(user_id)`: la fila es del usuario fijado en la transacción (`app_current_user_id()`) y es Demo, o personal con `app_allow_personal_profile()` (solo local) |
| Escritura | `can_write_personal_row(user_id)`: solo perfil personal, no Demo y en modo local |
| Demo de solo lectura | trigger `guard_demo_immutability()` (`trg_guard_demo_*`, también en las tablas de 006, 012 y 015) rechaza con `DEMO_IMMUTABLE` (`42501`) cualquier mutación de filas Demo con el rol `dailyfitness_app`; el propietario puede sembrar |
| Sin RLS | `knowledge_chunks` y `query_template_embeddings` (corpus público; no hay `ENABLE ROW LEVEL SECURITY` para ellas) y `live_budget_usage` (017: solo contadores, IP como HMAC) |

Notas de verificación:

- Las claves foráneas salen de `REFERENCES users(user_id) ON DELETE CASCADE` (001, 006, 012, 015) y de `FOREIGN KEY (workout_id, user_id) REFERENCES workouts(id, user_id)` (001). `daily_biometrics` tiene además una clave compuesta con `users(user_id, preferred_hrv_metric)` que el diagrama omite.
- Las migraciones 002-003, 005, 007-011, 013-014 y 016 solo añaden columnas o restricciones a tablas existentes (`ALTER TABLE … ADD COLUMN`); por eso no añaden tablas al diagrama y solo se muestran algunas columnas representativas, no el esquema completo (véase el [doc 03](../backend/03-DATABASE_SCHEMA_RLS.md)). A qué tabla pertenece cada columna de 002-005, 007, 010-011, 013-014 se infiere del nombre y de `daily_prescriptions`/`daily_biometrics`: **[sin verificar]** columna a columna.
- Las columnas `runner_level`, `training_goal` y `race_date` se atribuyen a `users` por el comentario de 016 (`ALTER TABLE users ADD COLUMN training_goal, race_date…`); `runner_level` se añade a `users` en `008_runner_level.sql`.
- Los tipos son resumidos (`source_mode` es un enumerado o texto con restricción, no se comprobó cuál).

## 6. Estado de la maqueta móvil: alta → *briefing* → sesión

```mermaid
stateDiagram-v2
  [*] --> Resumen: perfil elegido (ShowcaseShell)
  Resumen --> Alta: isColdStart y no onboardingCompleted
  state Alta {
    [*] --> Paso1
    Paso1 --> Paso2: foco
    Paso2 --> Paso3: correr o híbrido (pasos 1-8)
    Paso2 --> Paso4: otros focos (pasos 1,2,4,5,6,8)
    Paso3 --> Paso4
    Paso4 --> Paso5
    Paso5 --> Paso6
    Paso6 --> Paso7: solo foco con carrera
    Paso6 --> Paso8: otros focos
    Paso7 --> Paso8
    Paso8 --> [*]: completeOnboarding
  }
  Alta --> Resumen: START_ONBOARDING_PREVIEW, POST plans/preview, APPLY_ONBOARDING_PREVIEW
  Alta --> Alta: FAIL_ONBOARDING_PREVIEW (mensaje de error)
  Resumen --> Briefing: SET_OVERLAY briefing
  state Briefing {
    [*] --> db01
    db01 --> db02
    db02 --> db03
    db03 --> db04
    db04 --> db05: decisión del día (CU-09)
    db05 --> [*]: aceptar o mantener
  }
  Briefing --> Resumen: cerrar
  Briefing --> Entreno: iniciar sesión
  Entreno --> PreSesion: running_pre_session
  PreSesion --> SesionCarrera: run_session_detail
  Entreno --> GimnasioEnVivo: live_gym
  GimnasioEnVivo --> ResumenGimnasio: post_gym_summary
  SesionCarrera --> Entreno
  ResumenGimnasio --> Entreno
```

Fuentes:

- Condición de entrada al alta: `activeTab === "resumen" && profile.isColdStart && !profile.onboardingCompleted` en `apps/web/src/mobile/PhoneScreenContent.tsx`; pasos y orden: `OnboardingStep`, `RUNNING_FOCUS_STEPS = [1..8]` y `NON_RUNNING_FOCUS_STEPS = [1,2,4,5,6,8]` en `apps/web/src/mobile/onboarding/OnboardingFlow.tsx`.
- Envío del alta: `completeOnboarding` → acciones `START_ONBOARDING_PREVIEW`, `APPLY_ONBOARDING_PREVIEW` y `FAIL_ONBOARDING_PREVIEW` en `apps/web/src/mobile/MockStoreContext.tsx` y `types.ts`; el *reducer* deja `activeTab: "resumen"` y `activeOverlay: null` al aplicar la vista previa. Que esa llamada sea `POST /api/v1/plans/preview` sale del [recorrido §3](00-RECORRIDO-DE-ARQUITECTURA.md) y de `apiDataSource.ts`; la ruta exacta desde el código del *store* no se rastreó (**[sin verificar]**).
- *Briefing*: se abre con `setOverlay("briefing")` (`tabs/ResumenTab.tsx`) y lo pinta `briefing/BriefingFlow.tsx`; los identificadores de diapositiva (`db01`…`db06b`) están en ese archivo. El diagrama muestra solo la ruta principal; hay más (`db04b`, `db05b`, `db06a`, `db06b`, sesión no realizada, descanso reactivo) que **no** se dibujan (**[sin verificar]** el orden exacto entre ellas, que depende de `getBriefingSlides(profile)`).
- Vistas de detalle: `MobileDetailView` (`running_pre_session`, `run_session_detail`, `post_gym_summary`, `live_gym`) en `types.ts` y su selección en `PhoneScreenContent.tsx`. Las transiciones concretas entre ellas (quién abre cuál) **[sin verificar]**: se dibujaron según los nombres y el único `setDetail("post_gym_summary", …)` visto tras el gimnasio en vivo; la transición «Briefing → Entreno: iniciar sesión» procede de `startSessionTarget` en `briefing/` y no se revisó a fondo.
- La maqueta no guarda nada en el servidor: [ADR-011](adr/ADR-011-maqueta-movil-conectada.md).
