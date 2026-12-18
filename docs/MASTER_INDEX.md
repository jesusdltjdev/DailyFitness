# Índice Maestro de Documentación — DailyFitness

## Para agentes

Basta con esta lista (`ruta — qué es — cuándo leerlo`); el resto del índice es para personas. Leer solo las secciones necesarias.

- `AGENTS.md` — reglas de agentes (`CLAUDE.md` apunta aquí) — siempre (se carga solo)
- `.agents/rules/00-project-governance.md` — regla `always_on` de Antigravity — al cambiar políticas globales
- `README.md` — portada pública y arranque local — al cambiar demo, stack, alcance, comandos o métricas
- `LICENSE` y `NOTICE` — licencia propietaria (todos los derechos reservados) y atribución — referencia legal y metadatos SPDX
- `SECURITY.md` — política de seguridad y reporte privado — al cambiar controles de seguridad o divulgación
- `CONTRIBUTING.md` — guía breve de ramas, *commits*, DoD y PRs — al cambiar el flujo de contribución
- `.github/` — CI (`ci.yml`), `codeql.yml`, `security.yml`, `release.yml`, `deploy.yml`, `dependency-review.yml`, `synthetic-monitoring.yml`, `dependabot.yml`, `CODEOWNERS`, plantilla de PR e `ISSUE_TEMPLATE/` — al tocar automatización, lanzamientos o gobernanza de GitHub
- `CHANGELOG.md` y `scripts/release/changelog.py` — historial SemVer (`v0.1.0` a `v0.6.1`; a 2026-12-18 la última etiqueta publicada es `v0.6.1`) y script stdlib de notas — al preparar una *release* o consultar versiones
- `docs/core/02-REQUIREMENTS_AND_USE_CASES.md` — requisitos y casos de uso — antes de endpoints, UI, aceptación o `eval-rag`
- `docs/core/00-RECORRIDO-DE-ARQUITECTURA.md` — recorrido de 10 minutos: diagrama, *guardrails* con su prueba, flujo, verificación y lo no construido — para orientarse antes de tocar nada
- `docs/core/ARQUITECTURA_DIAGRAMAS.md` — seis diagramas Mermaid (despliegue, `prescribe-demo`, grafo, RAG, modelo de datos, maqueta móvil) con sus fuentes en el código — para entender el sistema de un vistazo
- `docs/core/14-DETALLE-TECNICO.md` — ampliación del README: flujo de una petición, grafo y *flags*, RAG, datos y RLS, canal de CI, tablas de `eval-rag`, arranque local y pruebas completos — al cambiar algo de eso o al recortar el README
- `docs/learning/00-mapa.md` — guía de estudio del propietario: mapa y ciclo de una petición, una guía por capa, 40 preguntas de entrevista, glosario y 10 ejercicios — para aprender o defender el proyecto (no para agentes)
- `docs/core/adr/README.md` — índice de los ADR 001-018 con estado y decisión en una línea — al buscar o añadir un ADR
- `docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md` — arquitectura del Web MVP — decisiones de arquitectura, infra, CORS/BYOK o RAG
- `docs/core/adr/ADR-004..012` — decisiones posteriores del Web MVP (alojamiento Vercel/Neon, *snapshots* Demo, protección API, niveles, mapas OSM (ADR-008, sustituido), *auto-merge*/Postgres compartido, intervalos y GAP, maqueta móvil conectada, objetivo y cadencia del plan) — antes de cambiar despliegue, seguridad, niveles, mapas, CI, análisis de carrera, la maqueta o el plan
- `docs/core/02-DOMAIN_MATH_ENGINE.md` — motor matemático y nivel del atleta — al tocar `app/domain/` o sus tests
- `docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md` — privacidad y cumplimiento UE (borrador) — antes de añadir datos, proveedores, cuentas o lanzar
- `docs/core/10-STRUCTURED_TRAINING_PLAN.md` — sesión del día y plan de 4 semanas — Coach, plan, Entreno, calendario o Gimnasio en vivo
- `docs/core/11-ATHLETE_LEVELS_RESEARCH.md` — niveles del atleta — al tocar niveles o adaptar sesiones por nivel
- `docs/core/13-RUN_ANALYSIS_RESEARCH.md` — intervalos y GAP (propuesta) — antes de GAP, `is_interval` o vueltas FIT
- `docs/core/adr/ADR-003-mobile-react-native-final-app.md` — app móvil final (sin implementar) — trabajo móvil, cuentas o proveedor de IA
- `docs/core/adr/ADR-013-proveedor-ue-version-oficial.md` — política aceptada (2026-12-16): Groq solo en la demo con datos inventados, proveedor UE antes del uso real, elección diferida; comparativa con fuentes y *checklist* — antes de elegir o cambiar el proveedor en vivo
- `docs/backend/03-DATABASE_SCHEMA_RLS.md` — esquema, RLS y búsqueda vectorial — antes de migraciones, repositorios o *retriever*
- `docs/backend/05-HEALTH_SYNC_CONTRACTS.md` — contrato de sincronización Garmin — al tocar `app/garmin/`
- `docs/backend/08-RAG_ARCHITECTURE_EVAL.md` — RAG, LangGraph y evaluación — ingesta, `app/agent/`, trazas o métricas
- `docs/backend/09-FUZZING_API.md` — fuzzing con Schemathesis — al cambiar contratos o errores de la API
- `docs/frontend/06-COMPONENT_SPECS.md` — tokens en Tailwind v4 y vistas — al maquetar en `apps/web`
- `docs/infra/07-TESTING_AND_CI.md` — entorno local, DoD y CI; un *worker* prueba con `scripts/dev/worker-db.*` (§2) — antes de probar como *worker*, o al tocar CI, compose o E2E
- `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md` — auditoría de la demo pública y guía de publicación/*rollback* — antes de `vercel.json`, CORS, middleware, rutas nuevas o desplegar una *release*
- `.env.example` — plantilla de variables — al añadir variables de entorno
- `.worktreeinclude` — archivos locales copiados a worktrees — al añadir configuración local
- `tokens/dailyfitness.tokens.json` — SSOT de 32 tokens — al mapear tokens o auditar contraste
- `.agents/rules/penpot-ai-feedback.md` — flujo `AI_FEEDBACK` — al trabajar con Penpot MCP
- `.agents/workflows/review-penpot-feedback.md` — `/review-penpot-feedback` — revisiones visuales en Penpot
- `docs/design/PENPOT_MCP_PLAYBOOK.md` — playbook Penpot MCP — antes de editar en Penpot
- `docs/design/AI_FIRST_SPEC_COMPRESSED.md` — SSOT de diseño móvil — por secciones al adaptar vistas
- `docs/design/00_ASSETS_BLUEPRINT.md` — blueprint de `00_Assets` — antes de auditar o extender `00_Assets`
- `docs/design/TRAINING_SECTION.md` — constancia, carrera y mapa GPS — métricas de carrera o entreno
- `docs/design/UX_UI_ARCHITECTURE.md` — arquitectura UX/UI — tarjetas de actividad y nutrición
- `docs/design/ai-prompts/README.md` — *prompts* y setup históricos de diseño asistido por IA (`PENPOT_MCP_ANTIGRAVITY_SETUP.md`, `EXTERNAL_AI_APPLE_DESIGN_SPEC.md`, etc.) — solo consulta histórica (saltar líneas base64 453/455 de `EXTERNAL_AI_APPLE_DESIGN_SPEC.md`)
- `assets/icons/solar/` y `assets/icons/garmin/` — iconos SVG — al integrar iconos
- `docs/history/BACKEND_LOG.md` — historial de `apps/api` — primeras ~40 líneas al abrir/cerrar rama
- `docs/history/FRONTEND_LOG.md` — historial de `apps/web` — primeras ~40 líneas al abrir/cerrar rama
- `docs/history/GLOBAL_LOG.md` — hitos transversales — tareas cross-area o hitos
- `docs/history/DESIGN_LOG.md` — historial de Penpot — sesiones de Penpot
- `docs/history/archive/` — entradas anteriores al 2026-12-01 — solo consulta histórica (con grep)

No cargar: `docs/design/backups/`, `docs/design/ai-prompts/` (salvo consulta puntual). El código se busca con grep/glob.

---

**Última actualización:** 2026-12-15  
**Alcance activo:** Web MVP (`React 19 + Vite 8 + TS 7` · `Python 3.14 + FastAPI + LangGraph` · `Neon Free UE pgvector HNSW`)  
**Alcance móvil futuro:** `ADR-003` (Expo / React Native sobre el back-end FastAPI), diseñado y sin implementar.

---

## Protocolo Obligatorio de *Lazy Context Loading* y Economía de Tokens

Para preservar precisión y cuota en todos los agentes (**Gemini / Antigravity**, **Claude / Claude Code** y los **2 workers locales Bonsai 2.5**):

1. **Primer paso obligatorio:** Leer únicamente `AGENTS.md` y la lista «Para agentes» de este índice. El código se busca con grep/glob; el mapa AST `.ai-bus/CODEBASE_MAP.md` es opcional, solo para orientación amplia.
2. **Carga selectiva:** Abrir exclusivamente los 2–4 documentos de la fila correspondiente a la tarea actual y las primeras ~40 líneas del log de su área (`FRONTEND_LOG.md`, `BACKEND_LOG.md` o `DESIGN_LOG.md`), además de los 2–3 archivos fuente exactos a modificar.
3. **Prohibido cargar en contexto completo:**
   * `docs/design/backups/dark-mode-v1/penpot_dark_snapshot.json` (`4.5 MB`).
   * Borradores locales no rastreados en Git ignorados por `.gitignore`.
   * Líneas base64 (`453`/`455`) de `docs/design/ai-prompts/EXTERNAL_AI_APPLE_DESIGN_SPEC.md`.
   * Borradores externos o archivos de trabajo efímeros fuera de este índice.
4. **Canal efímero fuera de Git (`.ai-bus/`):** La delegación *fire-and-forget* hacia workers locales (`inbox/`, `working/`, `done/`, `alerts/`), la pizarra rápida (`SCRATCHPAD.md`), eventos (`pulse.jsonl`), relevo de sesión (`next-prompt.md`) y mapa AST comprimido (`CODEBASE_MAP.md`) viven en `.ai-bus/` (ignorado por Git).

---

## 1. Documentos Activos (Gobernanza, Web MVP Fase 0, Diseño e Historial)

### 1.1 Gobernanza, Arquitectura y Especificaciones Core (Web MVP)

> **Nota de numeración:** los nombres de fichero conservan su prefijo original para no romper referencias cruzadas. El prefijo `01` corresponde a la arquitectura móvil heredada (`docs/core/legacy/01-ARCHITECTURE_MOBILE.md`). Los dos documentos con prefijo `02` se distinguen únicamente en esta tabla como **`02a`** (requisitos y casos de uso) y **`02b`** (motor matemático de dominio), sin renombrar los archivos.

| Ruta | Área | Propósito | Estado | Última actualización | Cuándo leerlo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `AGENTS.md` | Infra/Agentes | Reglas compartidas (en inglés, ≤45 líneas) para **Claude (Claude Code)**, **Gemini (Antigravity)** y 2 workers locales (Bonsai 2.5): división flexible de dominio, Orca, `.ai-bus/`, *Session Relay*, *auto-merge* de PRs, economía de tokens, mapa AST opcional, arquitectura bloqueada y DoD. | Activo | 2026-12-08 | **Siempre**, inyectado automáticamente al abrir cualquier sesión de código. |
| `CLAUDE.md` | Infra/Agentes | Puntero mínimo (`@AGENTS.md`) para cargar automáticamente las reglas de gobernanza en Claude Code. | Activo | 2026-12-07 | Cargado automáticamente por Claude Code al abrir el repositorio. |
| `docs/MASTER_INDEX.md` | Core | Índice maestro de documentación, mapa de dependencias y reglas de *Lazy Context Loading*. | Activo | 2026-12-08 | **Siempre**, como primer paso de cualquier chat o tarea. |
| `.agents/rules/00-project-governance.md` | Infra/Git | Regla persistente (`always_on`) de Antigravity sincronizada con `AGENTS.md`, OpenSpec Lite y trazabilidad de historial. | Activo | 2026-12-08 | Inyectada automáticamente en Antigravity; editar solo al cambiar políticas globales. |
| `.claude/settings.json` | Infra/Agentes | Ajustes de Claude Code versionados: desactiva los *plugins* de Neon y Vercel en las sesiones de worktrees. | Activo | 2026-12-08 | Al cambiar qué *plugins* cargan los agentes. |
| `README.md` | Core | Portada pública del repositorio: insignias, resumen en inglés, demo, pantallas, casos de uso, arquitectura, «Cómo se construyó», estado real, arranque local, pruebas y privacidad. | Activo | 2026-12-08 | Al cambiar la demo, el stack, el alcance implementado, los comandos o al publicar métricas. |
| `LICENSE` y `NOTICE` | Core / Legal | **Todos los derechos reservados** (hasta `v0.3.0`: Apache-2.0) y aviso de autoría (`Copyright 2026 jesusdltjdev`), reflejada vía SPDX en `package.json` y `apps/api/pyproject.toml`. | Activo | 2026-12-08 | Al publicar paquetes, incluir dependencias o revisar atribución legal. |
| `SECURITY.md` | Infra/Seguridad | Política de seguridad: versiones soportadas, canal privado de reporte en GitHub, política de cero secretos y enlace a la auditoría (`doc 12`). | Activo | 2026-12-08 | Al actualizar el proceso de reporte o controles de seguridad del despliegue. |
| `CONTRIBUTING.md` | Infra/Git | Guía breve de contribución (ramas, Conventional Commits, DoD y plantilla de PR) alineada con `AGENTS.md`. | Activo | 2026-12-08 | Como entrada rápida para contribuciones externas o cambios en el flujo de PR. |
| `CHANGELOG.md` y `scripts/release/changelog.py` | Infra/Release | Historial Keep a Changelog por versión (`v0.1.0` a `v0.6.1`) y script Python stdlib para actualizar `[Unreleased]` desde Conventional Commits y extraer notas de lanzamiento. | Activo | 2026-12-08 | Al preparar una etiqueta SemVer (`vX.Y.Z`) o revisar qué entró en cada versión. |
| `.github/` | Infra/CI | Automatización nativa de GitHub: `workflows/ci.yml` (con resumen de cobertura en `$GITHUB_STEP_SUMMARY`), `workflows/codeql.yml`, `workflows/release.yml` (etiquetas `v*.*.*`), `workflows/deploy.yml` (despliegue manual con aprobación en `production`), `workflows/security.yml`, `workflows/dependency-review.yml` y `workflows/synthetic-monitoring.yml` (humo de la demo cada 6 h), `dependabot.yml`, `CODEOWNERS`, `PULL_REQUEST_TEMPLATE.md` e `ISSUE_TEMPLATE/` (`bug.yml`, `feature.yml`, `config.yml`). | Activo | 2026-12-08 | Al modificar CI, análisis estático, lanzamientos, despliegue o plantillas de GitHub. |
| `docs/core/02-REQUIREMENTS_AND_USE_CASES.md` *(02a)* | Core / QA | **02a — SSOT de Requisitos y Casos de Uso Web MVP:** `RF-01..RF-16`, `RNF-01..RNF-11` (RGPD, BYOK, Art. 50 EU AI Act, `RF-05` cero texto libre), 4 usuarios `seed.sql`, `CU-01..CU-11` (`CU-06..CU-11`: maqueta móvil, aprobados e implementados; `CU-11` de solo lectura en la demo) y 10 perfiles `eval-rag`. | Vigente (v1.4) | 2026-12-14 | **Obligatorio** antes de implementar endpoints, UI, tests de aceptación o `eval-rag`. |
| `docs/core/02-DOMAIN_MATH_ENGINE.md` *(02b)* | Core / Dominio | **02b — SSOT del Motor Matemático Determinista (`apps/api/app/domain/`):** Karvonen Z1–Z5, `EF`/`Pa:Hr`, `Edwards TRIMP` + `Foster sRPE` + `EWMA ACWR`, `LnRMSSD`/`SWC1-2`, `Epley e1RM`, récords personales y nombres de sesión (§2.8), `Mifflin-St Jeor` + Banco Semanal + `RED-S` + Jeukendrup, *Fitness Score* 30/30/40, Guardrails (`post_session_rating` + `SEVERE_BIOMETRIC_ANOMALY`) y matriz `TC-01..TC-21` (nivel como corredor, umbrales sobre valores redondeados, rango de proteína, baja confianza de VHR y reposición post-entreno), más el nivel del atleta por disciplina (`athlete_level.py`). | Vigente (v1.3) | 2026-12-08 | **Obligatorio** al implementar `apps/api/app/domain/` o delegar `pytest` (`>= 90 %`). |
| `docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md` | Core / Legal | Requisitos de la **app final** en la UE: datos enviados a la IA (incl. nota Q55 de descanso elegido), RGPD, Reglamento de IA, MDR, tiendas de apps y decisiones pendientes. | Vigente (borrador, v1.1) | 2026-12-08 | Antes de añadir datos, proveedores, cuentas o sincronización de salud, y antes de lanzar. |
| `docs/core/10-STRUCTURED_TRAINING_PLAN.md` | Core / Coach | `RF-14`: contrato de la sesión del día y del plan de 4 semanas como datos ejecutables, reglas por nivel del atleta, reparto modelo/código y casos de aceptación. | Vigente (v1.2) | 2026-12-08 | Antes de tocar el Coach, el plan, la vista Entreno, el calendario o Gimnasio en vivo. |
| `docs/core/11-ATHLETE_LEVELS_RESEARCH.md` | Core / Coach | Niveles (principiante, intermedio, con experiencia) por disciplina: investigación con fuentes, decisiones del usuario del 2026-12-08 y cifras propuestas **[P]** implementadas. | Vigente (v1.1) | 2026-12-08 | Antes de tocar el nivel del atleta o de adaptar sesiones y plan según el nivel. |
| `docs/core/13-RUN_ANALYSIS_RESEARCH.md` | Core / Dominio | Detección de intervalos y ritmo ajustado por pendiente (GAP): métodos publicados, datos que ya se guardan, definición determinista con casos de prueba, límites y decisiones del propietario. | Vigente (v1.1) | 2026-12-08 | Antes de tocar el GAP, `is_interval` o las vueltas del FIT. |
| `docs/frontend/06-COMPONENT_SPECS.md` | Front-End | Mapeo de los 32 tokens a Tailwind v4 (`@theme inline`) y arquitectura de vistas. | Vigente (v1.0) | 2026-12-07 | Al maquetar o ampliar pantallas en `apps/web`. |
| `docs/backend/03-DATABASE_SCHEMA_RLS.md` | Back-End / BD | **SSOT de Persistencia y Búsqueda Vectorial:** DDL PostgreSQL 17 (Neon UE), `pgvector 0.8.7` HNSW (`384d`), `query_template_embeddings`, `match_knowledge_chunks` RRF, RLS `SET LOCAL` compatible con PgBouncer, inmutabilidad Demo y `seed.sql`. | Vigente (v1.2) | 2026-12-08 | **Obligatorio** antes de escribir migraciones SQL, repositorios Psycopg o el *Hybrid Retriever*. |
| `docs/backend/05-HEALTH_SYNC_CONTRACTS.md` | Back-End | Contrato de `POST /api/v1/garmin/sync` contra la **Garmin Personal API** (`personal-garmin`): correspondencia de campos, errores, limitaciones y verificación en vivo pendiente. | Vigente (v1.1) | 2026-12-08 | Antes de tocar `app/garmin/` o la sincronización. |
| `docs/backend/08-RAG_ARCHITECTURE_EVAL.md` | GenAI / RAG | Corpus y *chunking* de `knowledge/`, grafo `LangGraph` de 4 nodos, recuperación híbrida, *guardrails*, trazas Langfuse EU y resultados `EVAL-01..EVAL-14` (con LLM falso y con el modelo local; proveedor en la nube pendiente). | Vigente (v1.1) | 2026-12-08 | Antes de tocar la ingesta, `app/agent/` u observabilidad, y al publicar métricas en `README.md`. |
| `docs/infra/07-TESTING_AND_CI.md` | Infra/QA | Entorno local con `compose.yaml`, PostgreSQL compartido de los *workers*, comandos de Definition of Done y jobs de CI (incluidos `DB-01..DB-08` y *drift gate* OpenAPI). | Vigente (v1.1) | 2026-12-08 | Antes de probar como *worker*, o al configurar o ampliar `.github/workflows/ci.yml` y suites E2E. |
| `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md` | Infra/Seguridad | Auditoría de seguridad y privacidad de la demo pública (web y API en Vercel) y guía de publicación (`tag → release → deploy` con aprobación manual, *smoke checks*, *rollback* y política de migraciones). | Vigente (v1.2) | 2026-12-08 | Antes de cambiar `vercel.json`, CORS, middleware, abrir rutas nuevas o publicar una versión. |
| `.env.example` | Infra/Git | Plantilla segura con variables vacías Web MVP (Neon runtime/owner, `ENABLE_PERSONAL_PROFILE=false`, CORS, Langfuse EU, `LLM_LOCAL_BASE_URL`, `VITE_API_BASE_URL`). | Activo | 2026-12-06 | Al configurar entorno local, `.worktreeinclude` o añadir nuevas variables de entorno. |
| `.worktreeinclude` | Infra/Orca | Lista de archivos locales no rastreados (`.env`) que Orca copia automáticamente al crear cada Git worktree. | Activo | 2026-12-06 | Al añadir archivos de configuración local necesarios en todos los worktrees. |

### 1.2 Registro de Decisiones de Arquitectura (ADRs — `docs/core/adr/`)

| ADR | Ruta | Decisión | Estado | Fecha | Referencias |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ADR-001` | `docs/core/adr/ADR-001-mobile-native-expo-supabase.md` | App móvil inicial con Expo + MMKV + Supabase. | Sustituido por `ADR-003` | 2026-11-25 | `docs/core/legacy/01-ARCHITECTURE_MOBILE.md` |
| `ADR-002` | `docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md` | Arquitectura Web MVP desacoplada: React 19 + FastAPI + LangGraph (4 nodos) + Neon Free UE (`pgvector` HNSW `384d` + `query_template_embeddings`) + BYOK + Langfuse EU. | Aceptado (enmendado por `ADR-004` y `ADR-005`) | 2026-12-05 | `docs/core/02-REQUIREMENTS_AND_USE_CASES.md`, `docs/backend/03-DATABASE_SCHEMA_RLS.md` |
| `ADR-003` | `docs/core/adr/ADR-003-mobile-react-native-final-app.md` | App móvil final en React Native (Expo) sobre el back-end FastAPI actual y un proveedor de IA solo de la UE (candidato: Mistral UE; elección diferida, `ADR-013`). | Aceptado (sin implementar) | 2026-12-07 | PR #26, `docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md` |
| `ADR-004` | `docs/core/adr/ADR-004-vercel-hobby-neon-free-hosting.md` | Alojamiento de web y API en Vercel Hobby (`fra1`) + Neon Free UE (descarte de Google Cloud Run). | Aceptado | 2026-12-07 | PR #65, `ADR-002`, `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md` |
| `ADR-005` | `docs/core/adr/ADR-005-demo-precomputed-local-llm-snapshots.md` | Demo servida desde *snapshots* precalculados con modelo local (`qwen3.5-9b-coach`), sin LLM en tiempo de petición. | Aceptado | 2026-12-07 | PR #14, PR #30, PR #51, PR #66, PR #108, `docs/backend/08-RAG_ARCHITECTURE_EVAL.md` |
| `ADR-006` | `docs/core/adr/ADR-006-public-api-traffic-protection.md` | Protección de la API pública: caché CDN de 5 min, límite de frecuencia en *firewall* (120 req/min/IP), tope 64 KiB y `/docs` oculto en producción. | Aceptado | 2026-12-08 | PR #79, PR #91, PR #93, `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md` |
| `ADR-007` | `docs/core/adr/ADR-007-athlete-levels-per-discipline.md` | Niveles de atleta por disciplina (`beginner`/`intermediate`/`experienced`) con cambios automáticos por constancia y deshacer. | Aceptado | 2026-12-08 | PR #100, PR #101, `docs/core/11-ATHLETE_LEVELS_RESEARCH.md` |
| `ADR-008` | `docs/core/adr/ADR-008-osm-tiles-demo-routes-only.md` | Teselas de OpenStreetMap únicamente en rutas Demo; trazado SVG local en el perfil personal por privacidad GPS. | Sustituido por `ADR-011` (retirado en `v0.5.0`) | 2026-12-08 | PR #99, `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md` |
| `ADR-009` | `docs/core/adr/ADR-009-auto-merge-and-shared-worker-postgres.md` | *Auto-merge* protegido por 5 *checks* obligatorios en `main` y un único contenedor PostgreSQL compartido para *workers*. | Aceptado | 2026-12-08 | PR #102, PR #103, `AGENTS.md`, `docs/infra/07-TESTING_AND_CI.md` |
| `ADR-010` | `docs/core/adr/ADR-010-run-interval-detection-and-display-gap.md` | Detección de intervalos en dos niveles (vueltas FIT + velocidad) con marca manual reversible y GAP estrictamente informativo. | Aceptado | 2026-12-08 | PR #88, PR #104, PR #106, `docs/core/13-RUN_ANALYSIS_RESEARCH.md` |
| `ADR-011` | `docs/core/adr/ADR-011-maqueta-movil-conectada.md` | La web es la maqueta del iPhone, conectada a la API; *endpoints* de la demo *stateless* y solo el perfil personal local persiste. Resuelve `ADR-003` §4. | Aceptado | 2026-12-13 | `ADR-003`, `ADR-005`, `ADR-006`, `CU-05` |
| `ADR-012` | `docs/core/adr/ADR-012-objetivo-fecha-y-cadencia-del-plan.md` | Objetivo cerrado, fecha de carrera opcional, bloques 3+1 hacia atrás, puesta a punto, plazos mínimos (convenciones) y cadencia del plan. | Aceptado | 2026-12-13 | `ADR-007`, `ADR-011`, `doc 10` §4 y §10 |
| `ADR-013` | `docs/core/adr/ADR-013-proveedor-ue-version-oficial.md` | Política del proveedor de IA: Groq solo en la demo con datos inventados; proveedor UE antes del uso real; elección diferida (comparativa con fuentes como referencia). | Aceptada (política); elección diferida | 2026-12-16 | `ADR-003`, `ADR-005`, `docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md` |
| `ADR-014` | `docs/core/adr/ADR-014-presupuesto-diario-compartido-demo-en-vivo.md` | Presupuesto diario de la demo en vivo compartido en PostgreSQL (migración 017), por día y cliente con HMAC; nunca bloquea ni da 5xx. | Aceptado | 2026-12-15 | PR #289, PR #284 |
| `ADR-015` | `docs/core/adr/ADR-015-gobernador-tpm-y-respaldo-con-snapshot.md` | Gobernador de *tokens* por minuto (ventana de 60 s por instancia) con códigos de motivo; toda negativa cae al *snapshot*. | Aceptado | 2026-12-15 | PR #277, PR #261 |
| `ADR-016` | `docs/core/adr/ADR-016-entreno-sesiones-de-hoy-como-paginador.md` | Entreno: las sesiones de hoy como paginador (`SessionsPager`). Superado en la pestaña Entreno (vuelve a dos tarjetas); el paginador solo sigue en la tarjeta «Entrenamiento» del Resumen. | Sustituido en Entreno (2026-12-16) | 2026-12-15 | PR #299 |
| `ADR-017` | `docs/core/adr/ADR-017-version-unica-del-producto.md` | Versión única del producto en cinco archivos; falta un *check* automático. | Propuesta (parcialmente aplicada) | 2026-12-15 | PR #269, PR #291 |
| `ADR-018` | `docs/core/adr/ADR-018-monitorizacion-sintetica-de-la-demo.md` | Monitorización sintética de la demo pública: humo cada 6 h con una sola petición de IA e incidencia automática. | Aceptado | 2026-12-15 | PR #287 |

### 1.3 Referencias Legacy (Coexistencia)

| Ruta | Área | Propósito | Estado | Última actualización | Cuándo leerlo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `docs/core/legacy/01-ARCHITECTURE_MOBILE.md` *(01)* | Core / Móvil | **01 — Arquitectura móvil heredada:** capas de la fase móvil nativa (paridad Android + iOS, MMKV, sensores nativos). Archivada en `legacy/` para evitar confusión con `ADR-002`. | Histórico (v1.1) | 2026-12-06 | Solo para consultas de paridad futura; para Web MVP manda `ADR-002`. |

### 1.4 Sistema de Diseño, Tokens W3C DTCG y Penpot

| Ruta | Área | Propósito | Estado | Última actualización | Cuándo leerlo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `tokens/dailyfitness.tokens.json` | Diseño / Front-End | **SSOT único W3C DTCG (Light Mode iOS 26 · `DailyFitness_iOS26_Light`, 32 tokens):** fuente directa para Tailwind v4 (`apps/web`) y fase móvil. | Activo (SSOT v1.0) | 2026-12-02 | **Siempre** al mapear tokens a Tailwind v4 o auditar contraste WCAG 2.1 AA. |
| `.agents/rules/penpot-ai-feedback.md` | Diseño/Penpot | Regla `model_decision` para el flujo obligatorio de 5 pasos de `AI_FEEDBACK` en Penpot MCP. | Activo | 2026-11-25 | Activada automáticamente al trabajar con Penpot MCP. |
| `.agents/workflows/review-penpot-feedback.md` | Diseño/Penpot | Workflow `/review-penpot-feedback` bajo demanda para auditar, aplicar y archivar capas `AI_FEEDBACK`. | Activo | 2026-11-25 | Al ejecutar sesiones de revisión visual en Penpot. |
| `docs/frontend/04-UI_UX_GUIDELINES.md` | Front-End / Diseño | Guía UI/UX v2.5 heredada de fase móvil (referencia de flujos y coreografía; en Web MVP prevalecen Light Mode `tokens/dailyfitness.tokens.json` y `ADR-002`). | Histórico (v2.5) | 2026-12-06 | Como referencia de flujos y patrones visuales al diseñar `03_Web_MVP_Desktop`. |
| `docs/design/PENPOT_MCP_PLAYBOOK.md` | Diseño/Penpot | Playbook AI-First de Penpot 2.14/2.15 MCP (32 tokens, componentes maestros y protocolo bajo consumo). | Activo (v1.2) | 2026-12-02 | **Siempre** antes de editar o crear pantallas en Penpot MCP. |
| `docs/design/AI_FIRST_SPEC_COMPRESSED.md` | Diseño/Penpot | SSOT de Fase 2 Diseño móvil (tokens WCAG AA recalibrados, flujos y componentes `DF/*`). | Activo (SSOT Diseño) | 2026-12-02 | Leer selectivamente por sección al adaptar vistas al Web MVP. |
| `docs/design/00_ASSETS_BLUEPRINT.md` | Diseño/Penpot | Especificación de `00_Assets`, `01_DailyBriefing` y `02_Core_Tabs`. | Activo (v1.0) | 2026-11-26 | Antes de auditar o extender `00_Assets` en Penpot. |
| `docs/design/TRAINING_SECTION.md` | Diseño/Penpot | Spec de Constancia Semanal, Análisis de Carrera y Mapa GPS. | Activo (v1.0) | 2026-11-29 | Al diseñar o implementar métricas de carrera/entreno. |
| `docs/design/UX_UI_ARCHITECTURE.md` | Diseño/Penpot | Arquitectura UX/UI avanzada Light Mode y recalibración WCAG Fuerza (`#E06500`/`#B54708`). | Activo (v1.0) | 2026-11-29 | Referencia para tarjetas de actividad, nutrición y divulgación progresiva. |
| `docs/design/REDESIGN_PROGRESSION_DB06.md` | Diseño/Penpot | Spec de rediseño del dial VO2 Max, progresión relativa de fuerza y `DB_06`. | Referencia Diseño | 2026-12-02 | Solo al adaptar visualizaciones de progresión/fuerza a Web. |
| `docs/design/REDESIGN_DAILY_BRIEFING_NUTRITION.md` | Diseño/Penpot | Spec de rediseño de Daily Briefing y tarjeta de nutrición reactiva. | Referencia Diseño | 2026-12-02 | Solo al adaptar la tarjeta de nutrición dinámica (`CU-05`) a Web. |
| `docs/design/APPLE_LIGHT_MODE_RESEARCH.md` | Diseño/Penpot | Research visual compacto Apple Light Mode y Fitness Score Opción B. | Exploración (v1.0) | 2026-11-26 | Referencia de identidad visual Light Mode. |
| `docs/design/APPLE_LIGHT_MODE_EXPLORATION.md` | Diseño/Penpot | Especificación exploratoria Apple Light Mode. | Exploración (v1.0) | 2026-11-26 | Referencia de exploración Light Mode. |
| `docs/design/ai-prompts/README.md` | Diseño/IA | Índice de entradas históricas de diseño asistido por IA y configuración del puente Penpot MCP (`PENPOT_MCP_ANTIGRAVITY_SETUP.md`, `EXTERNAL_AI_APPLE_DESIGN_SPEC.md`, `EXTERNAL_AI_APPLE_DESIGN_AUDIT_PROMPT.md`, `GEMINI_MASTER_PROMPT_FASE_2.md`). | Histórico | 2026-12-08 | Solo consulta histórica (ignorar líneas `453`/`455` base64 de `EXTERNAL_AI_APPLE_DESIGN_SPEC.md`). |
| `exports/mobile-preview/` | Diseño | 38 capturas PNG de las pantallas móviles cerradas en Light Mode iOS 26. **Solo en el equipo local:** `exports/` está en `.gitignore` y no existe en un clon. | Referencia local (fuera de Git) | 2026-12-02 | Como referencia visual puntual al diseñar `03_Web_MVP_Desktop` o `apps/web`. |
| `assets/icons/solar/` & `assets/icons/garmin/` | Diseño / Front-End | Kit de SVGs **Solar Bold Duotone** + iconos firma Garmin. | Activo (v1.0) | 2026-11-26 | Al integrar iconos semánticos en `apps/web` o Penpot. |
| `assets/design-tokens/dailyfitness.tokens.json` | Diseño / Front-End | Tokens Modo Oscuro v1.0 (Dark Mode diferido fuera del MVP). | Legacy / Diferido | 2026-11-26 | No usar en Web MVP; reservado para futura v1.2. |
| `docs/design/backups/dark-mode-v1/` | Diseño/Penpot | Respaldo histórico del diseño oscuro v1 (`penpot_dark_snapshot.json` + PNGs). | Backup (v1.0) | 2026-11-26 | Solo restauración (**prohibido leer el JSON de `4.5 MB` en contexto**). |

### 1.5 Historial Modular (`docs/history/`)

| Ruta | Área | Propósito | Estado | Última actualización | Cuándo leerlo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `docs/history/GLOBAL_LOG.md` | Historial | Registro transversal de hitos y decisiones globales (se actualiza solo al integrar hitos en `main`). | Activo | 2026-12-08 | Al abrir una tarea cross-area o cerrar un hito en `main`. |
| `docs/history/FRONTEND_LOG.md` | Historial | Registro evolutivo de `apps/web` (React/Vite/TS/Tailwind/OpenAPI SDK) y diseño previo. | Activo | 2026-12-08 | Antes de abrir y al cerrar cualquier rama de Frontend. |
| `docs/history/BACKEND_LOG.md` | Historial | Registro evolutivo de `apps/api` (FastAPI, `domain/`, LangGraph, Neon `pgvector`, Garmin Personal API). | Activo | 2026-12-08 | Antes de abrir y al cerrar cualquier rama de Backend/BD/RAG. |
| `docs/history/DESIGN_LOG.md` | Historial | Registro evolutivo de Penpot, tableros `03_Web_MVP_Desktop` y rondas `AI_FEEDBACK`. | Activo | 2026-12-08 | Antes y después de sesiones en Penpot. |
| `docs/history/archive/` | Historial | Entradas anteriores al 2026-12-01 de los cuatro logs (`<NOMBRE>-2026-11.md`), copiadas sin cambios. | Archivo | 2026-12-08 | Solo consulta histórica, con grep. |

---

## 2. Documentos Previstos (Creación *Just-In-Time* por Sprint)

| Ruta prevista | Área | Propósito | Sprint objetivo | Cuándo leerlo |
| :--- | :--- | :--- | :--- | :--- |
| — | — | Sin documentos previstos pendientes. | — | — |
