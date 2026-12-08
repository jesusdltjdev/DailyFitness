# Índice Maestro de Documentación — DailyFitness

## Para agentes

Basta con esta lista (`ruta — qué es — cuándo leerlo`); el resto del índice es para personas. Leer solo las secciones necesarias.

- `AGENTS.md` — reglas de agentes (`CLAUDE.md` apunta aquí) — siempre (se carga solo)
- `.agents/rules/00-project-governance.md` — regla `always_on` de Antigravity — al cambiar políticas globales
- `README.md` — portada pública y arranque local — al cambiar demo, stack, alcance, comandos o métricas
- `LICENSE` y `NOTICE` — licencia Apache-2.0 y atribución — referencia legal y metadatos SPDX
- `SECURITY.md` — política de seguridad y reporte privado — al cambiar controles de seguridad o divulgación
- `CONTRIBUTING.md` — guía breve de ramas, *commits*, DoD y PRs — al cambiar el flujo de contribución
- `.github/` — CI (`ci.yml`), `codeql.yml`, `dependabot.yml`, `CODEOWNERS`, plantilla de PR e `ISSUE_TEMPLATE/` — al tocar automatización o gobernanza de GitHub
- `docs/core/02-REQUIREMENTS_AND_USE_CASES.md` — requisitos y casos de uso — antes de endpoints, UI, aceptación o `eval-rag`
- `docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md` — arquitectura del Web MVP — decisiones de arquitectura, infra, CORS/BYOK o RAG
- `docs/core/02-DOMAIN_MATH_ENGINE.md` — motor matemático y nivel del atleta — al tocar `app/domain/` o sus tests
- `docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md` — privacidad y cumplimiento UE (borrador) — antes de añadir datos, proveedores, cuentas o lanzar
- `docs/core/10-STRUCTURED_TRAINING_PLAN.md` — sesión del día y plan de 4 semanas — Coach, plan, Entreno, calendario o Gimnasio en vivo
- `docs/core/11-ATHLETE_LEVELS_RESEARCH.md` — niveles del atleta — al tocar niveles o adaptar sesiones por nivel
- `docs/core/13-RUN_ANALYSIS_RESEARCH.md` — intervalos y GAP (propuesta) — antes de GAP, `is_interval` o vueltas FIT
- `docs/core/adr/ADR-003-mobile-react-native-final-app.md` — app móvil final (sin implementar) — trabajo móvil, cuentas o proveedor de IA
- `docs/backend/03-DATABASE_SCHEMA_RLS.md` — esquema, RLS y búsqueda vectorial — antes de migraciones, repositorios o *retriever*
- `docs/backend/05-HEALTH_SYNC_CONTRACTS.md` — contrato de sincronización Garmin — al tocar `app/garmin/`
- `docs/backend/08-RAG_ARCHITECTURE_EVAL.md` — RAG, LangGraph y evaluación — ingesta, `app/agent/`, trazas o métricas
- `docs/frontend/06-COMPONENT_SPECS.md` — tokens en Tailwind v4 y vistas — al maquetar en `apps/web`
- `docs/infra/07-TESTING_AND_CI.md` — entorno local, DoD y CI; un *worker* prueba con `scripts/dev/worker-db.*` (§2) — antes de probar como *worker*, o al tocar CI, compose o E2E
- `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md` — auditoría de la demo pública — antes de `vercel.json`, CORS, middleware o rutas nuevas
- `.env.example` — plantilla de variables — al añadir variables de entorno
- `.worktreeinclude` — archivos locales copiados a worktrees — al añadir configuración local
- `tokens/dailyfitness.tokens.json` — SSOT de 32 tokens — al mapear tokens o auditar contraste
- `.agents/rules/penpot-ai-feedback.md` — flujo `AI_FEEDBACK` — al trabajar con Penpot MCP
- `.agents/workflows/review-penpot-feedback.md` — `/review-penpot-feedback` — revisiones visuales en Penpot
- `docs/design/PENPOT_MCP_PLAYBOOK.md` — playbook Penpot MCP — antes de editar en Penpot
- `docs/design/PENPOT_MCP_ANTIGRAVITY_SETUP.md` — conexión Penpot MCP — al configurar o diagnosticar el puente
- `docs/design/Especificación AI-First Comprimida (Lossless).md` — SSOT de diseño móvil — por secciones al adaptar vistas
- `docs/design/00_ASSETS_BLUEPRINT.md` — blueprint de `00_Assets` — antes de auditar o extender `00_Assets`
- `docs/design/EXTERNAL_AI_APPLE_DESIGN_SPEC..md` — spec visual iOS 26 — referencia visual (saltar líneas 453/455)
- `docs/design/SeccionEntreno.md` — constancia, carrera y mapa GPS — métricas de carrera o entreno
- `docs/design/Arquitectura UX_UI de DailyFitness.md` — arquitectura UX/UI — tarjetas de actividad y nutrición
- `assets/icons/solar/` y `assets/icons/garmin/` — iconos SVG — al integrar iconos
- `docs/history/BACKEND_LOG.md` — historial de `apps/api` — primeras ~40 líneas al abrir/cerrar rama
- `docs/history/FRONTEND_LOG.md` — historial de `apps/web` — primeras ~40 líneas al abrir/cerrar rama
- `docs/history/GLOBAL_LOG.md` — hitos transversales — tareas cross-area o hitos
- `docs/history/DESIGN_LOG.md` — historial de Penpot — sesiones de Penpot
- `docs/history/archive/` — entradas anteriores al 2026-12-01 — solo consulta histórica (con grep)

No cargar: `docs/design/backups/`, `docs/design/DontRead-*`. El código se busca con grep/glob.

---

**Última actualización:** 2026-12-08  
**Alcance activo:** Web MVP (`React 19 + Vite 8 + TS 7` · `Python 3.14 + FastAPI + LangGraph` · `Neon Free UE pgvector HNSW`)  
**Alcance móvil futuro:** `ADR-003` (Expo / React Native sobre el back-end FastAPI), diseñado y sin implementar.

---

## Protocolo Obligatorio de *Lazy Context Loading* y Economía de Tokens

Para preservar precisión y cuota en todos los agentes (**Gemini / Antigravity**, **Claude / Claude Code** y los **2 workers locales Bonsai 2.5**):

1. **Primer paso obligatorio:** Leer únicamente `AGENTS.md` y la lista «Para agentes» de este índice. El código se busca con grep/glob; el mapa AST `.ai-bus/CODEBASE_MAP.md` es opcional, solo para orientación amplia.
2. **Carga selectiva:** Abrir exclusivamente los 2–4 documentos de la fila correspondiente a la tarea actual y las primeras ~40 líneas del log de su área (`FRONTEND_LOG.md`, `BACKEND_LOG.md` o `DESIGN_LOG.md`), además de los 2–3 archivos fuente exactos a modificar.
3. **Prohibido cargar en contexto completo:**
   * `docs/design/backups/dark-mode-v1/penpot_dark_snapshot.json` (`4.5 MB`).
   * `docs/design/DontRead-Auditoría UI_UX DailyFitness iOS 26.md` (archivo de auditoría histórica explícitamente excluido).
   * Líneas base64 (`453`/`455`) de `docs/design/EXTERNAL_AI_APPLE_DESIGN_SPEC..md`.
   * Borradores externos o archivos de trabajo efímeros fuera de este índice.
4. **Canal efímero fuera de Git (`.ai-bus/`):** La delegación *fire-and-forget* hacia workers locales (`inbox/`, `working/`, `done/`, `alerts/`), la pizarra rápida (`SCRATCHPAD.md`), eventos (`pulse.jsonl`), relevo de sesión (`next-prompt.md`) y mapa AST comprimido (`CODEBASE_MAP.md`) viven en `.ai-bus/` (ignorado por Git).

---

## 1. Documentos Activos (Gobernanza, Web MVP Fase 0, Diseño e Historial)

### 1.1 Gobernanza, Arquitectura y Especificaciones Core (Web MVP)

| Ruta | Área | Propósito | Estado | Última actualización | Cuándo leerlo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `AGENTS.md` | Infra/Agentes | Reglas compartidas (en inglés, ≤45 líneas) para **Claude (Claude Code)**, **Gemini (Antigravity)** y 2 workers locales (Bonsai 2.5): división flexible de dominio, Orca, `.ai-bus/`, *Session Relay*, *auto-merge* de PRs, economía de tokens, mapa AST opcional, arquitectura bloqueada y DoD. | Activo | 2026-12-08 | **Siempre**, inyectado automáticamente al abrir cualquier sesión de código. |
| `CLAUDE.md` | Infra/Agentes | Puntero mínimo (`@AGENTS.md`) para cargar automáticamente las reglas de gobernanza en Claude Code. | Activo | 2026-12-07 | Cargado automáticamente por Claude Code al abrir el repositorio. |
| `docs/MASTER_INDEX.md` | Core | Índice maestro de documentación, mapa de dependencias y reglas de *Lazy Context Loading*. | Activo | 2026-12-08 | **Siempre**, como primer paso de cualquier chat o tarea. |
| `.agents/rules/00-project-governance.md` | Infra/Git | Regla persistente (`always_on`) de Antigravity sincronizada con `AGENTS.md`, OpenSpec Lite y trazabilidad de historial. | Activo | 2026-12-08 | Inyectada automáticamente en Antigravity; editar solo al cambiar políticas globales. |
| `.claude/settings.json` | Infra/Agentes | Ajustes de Claude Code versionados: desactiva los *plugins* de Neon y Vercel en las sesiones de worktrees. | Activo | 2026-12-08 | Al cambiar qué *plugins* cargan los agentes. |
| `README.md` | Core | Portada pública del repositorio: insignias, resumen en inglés, demo, pantallas, casos de uso, arquitectura, «Cómo se construyó», estado real, arranque local, pruebas y privacidad. | Activo | 2026-12-08 | Al cambiar la demo, el stack, el alcance implementado, los comandos o al publicar métricas. |
| `LICENSE` y `NOTICE` | Core / Legal | Licencia pública **Apache-2.0** (texto íntegro) y aviso de atribución del proyecto (`Copyright 2026 jesusdltjdev`), reflejada vía SPDX en `package.json` y `apps/api/pyproject.toml`. | Activo | 2026-12-08 | Al publicar paquetes, incluir dependencias o revisar atribución legal. |
| `SECURITY.md` | Infra/Seguridad | Política de seguridad: versiones soportadas, canal privado de reporte en GitHub, política de cero secretos y enlace a la auditoría (`doc 12`). | Activo | 2026-12-08 | Al actualizar el proceso de reporte o controles de seguridad del despliegue. |
| `CONTRIBUTING.md` | Infra/Git | Guía breve de contribución (ramas, Conventional Commits, DoD y plantilla de PR) alineada con `AGENTS.md`. | Activo | 2026-12-08 | Como entrada rápida para contribuciones externas o cambios en el flujo de PR. |
| `.github/` | Infra/CI | Automatización nativa de GitHub: `workflows/ci.yml` (con resumen de cobertura en `$GITHUB_STEP_SUMMARY`), `workflows/codeql.yml`, `dependabot.yml`, `CODEOWNERS`, `PULL_REQUEST_TEMPLATE.md` e `ISSUE_TEMPLATE/` (`bug.yml`, `feature.yml`, `config.yml`). | Activo | 2026-12-08 | Al modificar CI, análisis estático, actualizaciones de dependencias o plantillas de GitHub. |
| `docs/core/02-REQUIREMENTS_AND_USE_CASES.md` | Core / QA | **SSOT de Requisitos y Casos de Uso Web MVP:** `RF-01..RF-16`, `RNF-01..RNF-11` (RGPD, BYOK, Art. 50 EU AI Act, `RF-05` cero texto libre), 4 usuarios `seed.sql`, `CU-01..CU-05` y 10 perfiles `eval-rag`. | Activo (v1.3) | 2026-12-08 | **Obligatorio** antes de implementar endpoints, UI, tests de aceptación o `eval-rag`. |
| `docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md` | Core / Arq | **ADR activo (Web MVP):** Monorepo React 19 + FastAPI + LangGraph (4 nodos) + Neon Free UE (`pgvector` HNSW `384d` + `query_template_embeddings`) + API en Vercel (`fra1`) + BYOK puro + Langfuse EU. | Aceptado (Activo — Web MVP) | 2026-12-08 | Antes de tomar decisiones de arquitectura, infraestructura, CORS/BYOK o RAG. |
| `docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md` | Core / Legal | Requisitos de la **app final** en la UE: datos enviados a la IA, RGPD, Reglamento de IA, MDR, tiendas de apps y decisiones pendientes. | Borrador | 2026-12-07 | Antes de añadir datos, proveedores, cuentas o sincronización de salud, y antes de lanzar. |
| `docs/core/10-STRUCTURED_TRAINING_PLAN.md` | Core / Coach | `RF-14`: contrato de la sesión del día y del plan de 4 semanas como datos ejecutables, reglas por nivel del atleta, reparto modelo/código y casos de aceptación. | Activo (implementado: sesión, plan y niveles) | 2026-12-08 | Antes de tocar el Coach, el plan, la vista Entreno, el calendario o Gimnasio en vivo. |
| `docs/core/11-ATHLETE_LEVELS_RESEARCH.md` | Core / Coach | Niveles (principiante, intermedio, con experiencia) por disciplina: investigación con fuentes, decisiones del usuario del 2026-12-08 y cifras propuestas **[P]** implementadas. | Activo (decidido e implementado) | 2026-12-08 | Antes de tocar el nivel del atleta o de adaptar sesiones y plan según el nivel. |
| `docs/core/13-RUN_ANALYSIS_RESEARCH.md` | Core / Dominio | Detección de intervalos y ritmo ajustado por pendiente (GAP): métodos publicados, datos que ya se guardan, definición determinista con casos de prueba, límites y decisiones del propietario. | Activo (API implementada) | 2026-12-08 | Antes de tocar el GAP, `is_interval` o las vueltas del FIT. |
| `docs/frontend/06-COMPONENT_SPECS.md` | Front-End | Mapeo de los 32 tokens a Tailwind v4 (`@theme inline`) y arquitectura de vistas. | Activo | 2026-12-07 | Al maquetar o ampliar pantallas en `apps/web`. |
| `docs/core/02-DOMAIN_MATH_ENGINE.md` | Core / Dominio | **SSOT del Motor Matemático Determinista (`apps/api/app/domain/`):** Karvonen Z1–Z5, `EF`/`Pa:Hr`, `Edwards TRIMP` + `Foster sRPE` + `EWMA ACWR`, `LnRMSSD`/`SWC1-2`, `Epley e1RM`, récords personales y nombres de sesión (§2.8), `Mifflin-St Jeor` + Banco Semanal + `RED-S` + Jeukendrup, *Fitness Score* 30/30/40, Guardrails (`post_session_rating` + `SEVERE_BIOMETRIC_ANOMALY`) y matriz `TC-01..TC-21` (nivel como corredor, umbrales sobre valores redondeados, rango de proteína, baja confianza de VHR y reposición post-entreno), más el nivel del atleta por disciplina (`athlete_level.py`). | Activo (Aprobado) | 2026-12-08 | **Obligatorio** al implementar `apps/api/app/domain/` o delegar `pytest` (`>= 90 %`). |
| `docs/backend/03-DATABASE_SCHEMA_RLS.md` | Back-End / BD | **SSOT de Persistencia y Búsqueda Vectorial:** DDL PostgreSQL 17 (Neon UE), `pgvector 0.8.7` HNSW (`384d`), `query_template_embeddings`, `match_knowledge_chunks` RRF, RLS `SET LOCAL` compatible con PgBouncer, inmutabilidad Demo y `seed.sql`. | Activo (Congelado) | 2026-12-08 | **Obligatorio** antes de escribir migraciones SQL, repositorios Psycopg o el *Hybrid Retriever*. |
| `docs/backend/05-HEALTH_SYNC_CONTRACTS.md` | Back-End | Contrato de `POST /api/v1/garmin/sync` contra la **Garmin Personal API** (`personal-garmin`): correspondencia de campos, errores, limitaciones y verificación en vivo pendiente. | Activo | 2026-12-08 | Antes de tocar `app/garmin/` o la sincronización. |
| `docs/backend/08-RAG_ARCHITECTURE_EVAL.md` | GenAI / RAG | Corpus y *chunking* de `knowledge/`, grafo `LangGraph` de 4 nodos, recuperación híbrida, *guardrails*, trazas Langfuse EU y resultados `EVAL-01..EVAL-10` (con LLM falso; proveedor real pendiente). | Activo | 2026-12-08 | Antes de tocar la ingesta, `app/agent/` u observabilidad, y al publicar métricas en `README.md`. |
| `docs/infra/07-TESTING_AND_CI.md` | Infra/QA | Entorno local con `compose.yaml`, PostgreSQL compartido de los *workers*, comandos de Definition of Done y jobs de CI (incluidos `DB-01..DB-08` y *drift gate* OpenAPI). | Activo | 2026-12-08 | Antes de probar como *worker*, o al configurar o ampliar `.github/workflows/ci.yml` y suites E2E. |
| `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md` | Infra/Seguridad | Auditoría de seguridad y privacidad de la demo pública (web y API en Vercel): solo lectura Demo, CORS, cabeceras, límite de tamaño, caché, errores y coste por abuso, con correcciones y recomendaciones abiertas. | Activo | 2026-12-08 | Antes de cambiar `vercel.json`, CORS, middleware de la API o abrir rutas nuevas en producción. |
| `.env.example` | Infra/Git | Plantilla segura con variables vacías Web MVP (Neon runtime/owner, `ENABLE_PERSONAL_PROFILE=false`, CORS, Langfuse EU, `LLM_LOCAL_BASE_URL`, `VITE_API_BASE_URL`). | Activo | 2026-12-06 | Al configurar entorno local, `.worktreeinclude` o añadir nuevas variables de entorno. |
| `.worktreeinclude` | Infra/Orca | Lista de archivos locales no rastreados (`.env`) que Orca copia automáticamente al crear cada Git worktree. | Activo | 2026-12-06 | Al añadir archivos de configuración local necesarios en todos los worktrees. |

### 1.2 Arquitectura Móvil Futura y Referencias Legacy (Coexistencia)

| Ruta | Área | Propósito | Estado | Última actualización | Cuándo leerlo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `docs/core/adr/ADR-003-mobile-react-native-final-app.md` | Core / Móvil | **Arquitectura de la app final:** React Native (Expo), HealthKit / Health Connect, back-end FastAPI actual, Mistral UE y fases. | Aceptado (sin implementar) | 2026-12-07 | Antes de cualquier trabajo móvil, cuentas, ingesta desde el teléfono o proveedor de IA. |
| `docs/core/adr/ADR-001-mobile-native-expo-supabase.md` | Core / Móvil | Decisión anterior (Supabase). | Sustituido por `ADR-003` | 2026-12-07 | Solo consulta histórica. |
| `docs/core/legacy/01-ARCHITECTURE_MOBILE.md` | Core / Móvil | Arquitectura de capas de la fase móvil nativa (paridad Android + iOS, MMKV, sensores nativos). Archivada fuera de `docs/core/` para evitar confusión con `ADR-002`. | Legacy / Referencia Móvil | 2026-12-06 | Solo para consultas de paridad futura; para Web MVP manda `ADR-002`. |

### 1.3 Sistema de Diseño, Tokens W3C DTCG y Penpot (Intactos)

| Ruta | Área | Propósito | Estado | Última actualización | Cuándo leerlo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `tokens/dailyfitness.tokens.json` | Diseño / Front-End | **SSOT único W3C DTCG (Light Mode iOS 26 · `DailyFitness_iOS26_Light`, 32 tokens):** fuente directa para Tailwind v4 (`apps/web`) y fase móvil. | Activo (SSOT v1.0) | 2026-12-02 | **Siempre** al mapear tokens a Tailwind v4 o auditar contraste WCAG 2.1 AA. |
| `.agents/rules/penpot-ai-feedback.md` | Diseño/Penpot | Regla `model_decision` para el flujo obligatorio de 5 pasos de `AI_FEEDBACK` en Penpot MCP. | Activo | 2026-11-25 | Activada automáticamente al trabajar con Penpot MCP. |
| `.agents/workflows/review-penpot-feedback.md` | Diseño/Penpot | Workflow `/review-penpot-feedback` bajo demanda para auditar, aplicar y archivar capas `AI_FEEDBACK`. | Activo | 2026-11-25 | Al ejecutar sesiones de revisión visual en Penpot. |
| `docs/frontend/04-UI_UX_GUIDELINES.md` | Front-End / Diseño | Guía UI/UX v2.5 heredada de fase móvil (referencia de flujos y coreografía; en Web MVP prevalecen Light Mode `tokens/dailyfitness.tokens.json` y `ADR-002`). | Referencia (Fase Móvil + Patrones) | 2026-12-06 | Como referencia de flujos y patrones visuales al diseñar `03_Web_MVP_Desktop`. |
| `docs/design/PENPOT_MCP_PLAYBOOK.md` | Diseño/Penpot | Playbook AI-First de Penpot 2.14/2.15 MCP (32 tokens, componentes maestros y protocolo bajo consumo). | Activo (v1.2) | 2026-12-02 | **Siempre** antes de editar o crear pantallas en Penpot MCP. |
| `docs/design/PENPOT_MCP_ANTIGRAVITY_SETUP.md` | Diseño/Penpot | Guía de conexión Penpot MCP, estructura de páginas y protocolo `AI_FEEDBACK` (`#FF00FF`). | Activo | 2026-11-25 | Al configurar o diagnosticar el puente Penpot MCP. |
| `docs/design/Especificación AI-First Comprimida (Lossless).md` | Diseño/Penpot | SSOT de Fase 2 Diseño móvil (tokens WCAG AA recalibrados, flujos y componentes `DF/*`). | Activo (SSOT Diseño) | 2026-12-02 | Leer selectivamente por sección al adaptar vistas al Web MVP. |
| `docs/design/00_ASSETS_BLUEPRINT.md` | Diseño/Penpot | Especificación de `00_Assets`, `01_DailyBriefing` y `02_Core_Tabs`. | Activo (v1.0) | 2026-11-26 | Antes de auditar o extender `00_Assets` en Penpot. |
| `docs/design/EXTERNAL_AI_APPLE_DESIGN_SPEC..md` | Diseño/Penpot | Especificación Apple-Native iOS 26 Light Mode / Liquid Glass y 12 puertas binarias PNG. | Activo (v1.0) | 2026-11-28 | Referencia visual iOS 26 (ignorar líneas `453`/`455` base64). |
| `docs/design/SeccionEntreno.md` | Diseño/Penpot | Spec de Constancia Semanal, Análisis de Carrera y Mapa GPS. | Activo (v1.0) | 2026-11-29 | Al diseñar o implementar métricas de carrera/entreno. |
| `docs/design/Arquitectura UX_UI de DailyFitness.md` | Diseño/Penpot | Arquitectura UX/UI avanzada Light Mode y recalibración WCAG Fuerza (`#E06500`/`#B54708`). | Activo (v1.0) | 2026-11-29 | Referencia para tarjetas de actividad, nutrición y divulgación progresiva. |
| `docs/design/Especificación de Rediseño — Progresión y DB_06 (Penpot MCP).md` | Diseño/Penpot | Spec de rediseño del dial VO2 Max, progresión relativa de fuerza y `DB_06`. | Referencia Diseño | 2026-12-02 | Solo al adaptar visualizaciones de progresión/fuerza a Web. |
| `docs/design/Especificación de Rediseño — Daily Briefing y Nutrición Automatizada (Penpot MCP).md` | Diseño/Penpot | Spec de rediseño de Daily Briefing y tarjeta de nutrición reactiva. | Referencia Diseño | 2026-12-02 | Solo al adaptar la tarjeta de nutrición dinámica (`CU-05`) a Web. |
| `docs/design/GEMINI_MASTER_PROMPT_FASE_2.md` | Diseño/Penpot | Prompt maestro de auditoría de navegación y pantallas Fase 2 Diseño. | Referencia (v1.0) | 2026-12-02 | Solo consulta histórica de decisiones de diseño. |
| `docs/design/EXTERNAL_AI_APPLE_DESIGN_AUDIT_PROMPT.md` | Diseño/Penpot | Prompt maestro de auditoría visual Apple. | Referencia (v1.0) | 2026-11-27 | Solo consulta histórica de auditoría visual. |
| `docs/design/APPLE_LIGHT_MODE_RESEARCH.md` | Diseño/Penpot | Research visual compacto Apple Light Mode y Fitness Score Opción B. | Exploración (v1.0) | 2026-11-26 | Referencia de identidad visual Light Mode. |
| `docs/design/APPLE_LIGHT_MODE_EXPLORATION.md` | Diseño/Penpot | Especificación exploratoria Apple Light Mode. | Exploración (v1.0) | 2026-11-26 | Referencia de exploración Light Mode. |
| `docs/design/DontRead-Auditoría UI_UX DailyFitness iOS 26.md` | Diseño/Penpot | Auditoría bruta histórica (marcada `DontRead`). | Archivo / No Leer | 2026-11-28 | **Prohibido cargar en contexto de agentes.** |
| `exports/mobile-preview/` | Diseño | 38 capturas PNG de las pantallas móviles cerradas en Light Mode iOS 26. **Solo en el equipo local:** `exports/` está en `.gitignore` y no existe en un clon. | Referencia local (fuera de Git) | 2026-12-02 | Como referencia visual puntual al diseñar `03_Web_MVP_Desktop` o `apps/web`. |
| `assets/icons/solar/` & `assets/icons/garmin/` | Diseño / Front-End | Kit de SVGs **Solar Bold Duotone** + iconos firma Garmin. | Activo (v1.0) | 2026-11-26 | Al integrar iconos semánticos en `apps/web` o Penpot. |
| `assets/design-tokens/dailyfitness.tokens.json` | Diseño / Front-End | Tokens Modo Oscuro v1.0 (Dark Mode diferido fuera del MVP). | Legacy / Diferido | 2026-11-26 | No usar en Web MVP; reservado para futura v1.2. |
| `docs/design/backups/dark-mode-v1/` | Diseño/Penpot | Respaldo histórico del diseño oscuro v1 (`penpot_dark_snapshot.json` + PNGs). | Backup (v1.0) | 2026-11-26 | Solo restauración (**prohibido leer el JSON de `4.5 MB` en contexto**). |

### 1.4 Historial Modular (`docs/history/`)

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
