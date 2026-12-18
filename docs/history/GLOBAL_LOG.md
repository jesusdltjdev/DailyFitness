# GLOBAL LOG — DailyFitness

> **Área:** Transversal / Arquitectura / Release Management  
> **Regla de mantenimiento:** Registrar toda decisión que impacte a más de un área, hitos completados, cambios de estructura del repositorio, ADRs y lanzamientos. Mantener orden cronológico inverso (lo más reciente arriba).

---

## [2026-12-18] — Versión `v0.6.4`: el razonamiento del Coach se ciñe a sus citas
- **Qué se cambió:** el *guardrail* nuevo `UNGROUNDED_TERM` devuelve a reparación un `coach_rationale` que nombra una zona (`Z1`–`Z5`) o un tipo de sesión que ningún fragmento citado respalda; si la corrección solo falla por eso o por una cifra sin respaldo, se recortan esas frases (`outcome = "trimmed"`) en lugar de servir el *fallback* genérico (#400). Con `qwen4-swift` en local, las citas respaldadas pasan de 3 y 5 a 9 y 9 de 14, con seguridad, citas del corpus y *Hit Rate@5* en 14/14.
- **Por qué se decidió así:** la evaluación con Groq mostró que solo 2 de 11 casos tenían citas respaldadas por el texto; el control léxico ataca el fallo más frecuente sin cambiar de modelo.
- **Archivos afectados:** `apps/api/app/agent/`, sus pruebas, `CHANGELOG.md`, `README.md` y doc 08 §7.11.
- **Pendiente:** la comprobación sigue siendo léxica; el juez semántico de citas en `eval-rag` es la puerta de `v1.0.0` (#403).

## [2026-12-18] — Versión `v0.6.3`: recorrido guiado de la demo y datos demo coherentes
- **Qué se cambió:** recorrido de 60 s y bloque «Acerca del proyecto» en la vitrina de la demo (el cierre se recuerda solo en `sessionStorage`); primera pantalla del README en inglés con GIF de 21 s y «Del diseño a la app»; «Fitness Score» pasa a «Estado físico» en toda la app; los cuatro perfiles demo (Carlos, Sofía, Marcos y Elena) cuentan lo mismo que su plan guardado y la instantánea del Coach (Sofía: descanso obligatorio por veto), con la prueba `copyAndPlanConsistency.test.ts`.
- **Por qué se decidió así:** una revisión de usabilidad de la demo encontró que la maqueta y el Coach contaban sesiones distintas para el mismo día.
- **Archivos afectados:** `apps/web/src/mobile/` (vitrina, recorrido, escenarios), `README.md`, `CHANGELOG.md`.

## [2026-12-18] — Versión `v0.6.2`: primeros resultados de `eval-rag` en la nube y *firewall* reforzado
- **Qué se cambió:** primera evaluación `eval-rag` con Groq (`openai/gpt-oss-20b`, 11 de 14 perfiles: 11/11 superan los *guardrails*, p95 de 2,2 s, solo 2/11 con citas respaldadas; #303); el límite de frecuencia del *firewall* cubre todas las rutas de la API; `semver` fijado en 7.8.6 (#387); el `400 json_validate_failed` de Groq se reintenta una vez; el regulador de *tokens* por minuto ya no se bloquea tras una ejecución grande; el pie del perfil lee la versión real (#389).
- **Por qué se decidió así:** medir el *pipeline* con un proveedor real antes de seguir mejorando el Coach y cerrar los hallazgos de la auditoría de seguridad.
- **Archivos afectados:** `apps/api/app/agent/`, `apps/api/app/services/`, `apps/api/tests/evals/`, `apps/api/firewall/api-rate-limit.json`, `package.json`, doc 08 §7.10, doc 12 §4, `README.md`, `CHANGELOG.md`.

## [2026-12-18] — Versión `v0.6.1`: arreglos de auditoría, barrido de *tokens* y paginador de sesiones
- **Qué se cambió:** el paginador de sesiones vuelve a la tarjeta «Entrenamiento» del Resumen y Entreno recupera sus dos tarjetas; 583 colores literales de la maqueta pasan a *tokens* (de 1074 a 491, con `designTokenLeaks.test.ts`); el plan generado en vivo respeta los días disponibles (`UNAVAILABLE_DAY`); objetivos táctiles de 44×44 px, frontera de errores en la raíz y pruebas e2e sin fecha de caducidad; arreglos de las auditorías de dominio, seguridad y lógica web (presupuesto en vivo que falla cerrado, IPv6 agrupada por /64, cabeceras en los `500`, `NaN` rechazado en el dominio).
- **Por qué se decidió así:** cerrar una ronda completa de auditorías y pruebas manuales antes de seguir con funciones nuevas.
- **Archivos afectados:** `apps/web/src/mobile/`, `apps/api/app/`, `compose.yaml`, `.github/workflows/deploy.yml`, `tools/privacy-guard.sh`, docs 02, 10 y 12, `README.md`, `CHANGELOG.md`.

## [2026-12-15] — Registro de cambios 0.6.0 al día y README sin frases que caducan al etiquetar
- **Qué se cambió:** `CHANGELOG.md` [0.6.0] recoge las PR #301-#335 que faltaban; el README deja de decir que la etiqueta `v0.6.0` aún no existe. Solo documentación.

## [2026-12-15] — Licencias de terceros en NOTICE y `pip-audit` con lista de aceptación
- **Qué se cambió:** sección «Licencias de terceros» en `NOTICE` generada con `tools/gen-third-party-notices.mjs` (psycopg LGPL-3.0; garmin-fit-sdk propietaria, redistribución sin verificar); el *job* `pip-audit` de `security.yml` falla ante avisos con corrección y tolera los cuatro de `orjson` hasta 2027-03-15; nota en `SECURITY.md`.
- **Archivos afectados:** `NOTICE`, `SECURITY.md`, `.github/workflows/security.yml`, `tools/gen-third-party-notices.mjs`.
- **Pendiente:** leer los términos de Garmin FIT; actualizar dependencias en otro lote.

## [2026-12-15] — ADR-014 a ADR-018: decisiones recientes sin registro
- **Qué se cambió:** cinco ADR nuevos (presupuesto compartido de la demo, gobernador TPM, paginador de Entreno, versión única, monitorización sintética) e índice. Sin cambios de código.
- **Pendiente:** ADR-017 queda como propuesta hasta que exista un *check* automático de versiones.

## [2026-12-14] — Arranque local verificado desde un clon limpio y comprobación de salud de la API en Compose
- **Qué se cambió:** `compose.yaml` con `healthcheck` en `api` (`/health`); `API_PORT` y `WEB_PORT` en `.env.example`; sección «Arranque local» del README con puertos, comprobación con `curl` y limpieza.
- **Archivos afectados:** `compose.yaml`, `.env.example`, `README.md`.
## [2026-12-14] — Correos de autor `noreply`, versión única `0.5.1` y pasos del propietario en GitHub

- **Qué se cambió:** `gh pr merge` lleva `--author-email` con la dirección `noreply` en `AGENTS.md`, la regla de gobernanza y ADR-009; `tools/check-commit-emails.sh` en el *job* `privacy` (solo en *push* a `main`); versión `0.5.1` en API, web, `uv.lock`, `openapi.json` y README (igual que el CHANGELOG, sin crear etiqueta); pasos del propietario en doc 12.

## [2026-12-14] — Auditoría final de honestidad: cifras de pruebas, proveedor en vivo (Groq en la demo, solo UE en la versión oficial), ADR-008 sustituido y enlaces comprobados

- **Qué se cambió:** cifras de pruebas al día (1 308 API, 373 omitidas, 180 web), diagrama y texto de la demo con Groq opcional, doc 09 con Mistral como candidato (no decidido), ADR-008 sustituido, doc 02 con 14 perfiles `eval-rag`, enlaces del CHANGELOG. Detalle en el informe de la auditoría (fuera del repositorio).

## [2026-12-10] — Versión v0.3.1: portada del repositorio y vista previa al compartir
- **Chat / Contexto origen:** Main Chat (Claude Code), petición del propietario antes de enviar el CV.
- **Qué se cambió:** README con acceso destacado a la demo, capturas nuevas y distinción entre prototipo móvil y versión con API (`#146`); balance calórico con el viernes como hoy, etiquetas Open Graph y `og.png`; borradas 26 ramas remotas ya fusionadas.
- **Por qué se decidió así:** El repositorio y la demo se enseñan a empresas; la portada debe ser clara y no prometer lo que el prototipo no hace.

## [2026-12-10] — Hito: maqueta móvil iPhone completa en web y preparación de lanzamiento `v0.3.0`
- **Chat / Contexto origen:** Chat principal (Gemini 4 Neon), coordinando *workers* secuenciales Gemini (Antigravity) y Claude (Claude Code).
- **Qué se cambió:** Diseño Penpot completado (Fase A + Fase B + `05_Showcase_Mock`) y construcción completa de la maqueta móvil interactiva en `apps/web/src/mobile/` mediante 9 PRs secuenciales fusionados en `main` (`#135`–`#143`): carcasa Showcase `390×844` como ruta por defecto `/` (vista escritorio previa en `/?legacy=1`), Onboarding de 8 pasos + `State_01_Calibracion_Dia1`, Daily Briefing inmersivo 1:1 (`DB_01`–`DB_06b` + swipe + progreso animado), las 4 pestañas principales con todas sus pantallas de detalle (calendario de constancia, vista previa de intervalos de carrera, rutinas, historial, resumen post-gimnasio) y `Perfil y ajustes` con pantallas de detalle dedicadas. Suite web con 154 pruebas Vitest y E2E Playwright en verde.
- **Por qué se decidió así:** Metodología *Frontend-first*: validar toda la experiencia móvil interactiva contra Penpot antes de extraer los casos de uso atómicos (`CU-06+`) y construir los cambios de backend en `apps/api/`.
- **Archivos afectados:** `apps/web/src/mobile/**`, `apps/web/src/App.tsx`, `apps/web/e2e/**`, `CHANGELOG.md`, `docs/history/FRONTEND_LOG.md`, `docs/history/GLOBAL_LOG.md`.
- **Ideas / Pendientes para futuros chats:** Verificar despliegue en Vercel (`v0.3.0`), recoger últimos ajustes visuales del propietario, extraer y aprobar `CU-06+` y ADRs desde el frontend, e implementar backend (`apps/api`, migraciones `016+`, `plan_rules.py`, corpus RAG y conexión real).

## [2026-12-08] — Hito: lanzamiento y publicación de `v0.2.0` (niveles, intervalos/GAP, rutinas y portafolio)
- **Chat / Contexto origen:** Chat principal (Gemini 4 Neon High), coordinando *workers* Gemini.
- **Qué se cambió:** Etiquetas y *GitHub Releases* `v0.1.0` (backfill en `#93`) y `v0.2.0` (`70b3ab9`); despliegue a producción ejecutado mediante `.github/workflows/deploy.yml` (ejecución `48128503083` con aprobación manual en entorno `production`); verificados en producción `/health`, los 3 perfiles Demo, `/routines`, `404` en `personal-garmin`/`/docs`/`/openapi.json`/`/api/v1/garmin/sync`, caché CDN `HIT`, CORS estricto y recorrido Playwright por los 3 perfiles Demo con `0` errores de consola. Captura `docs/assets/screenshots/calendario.webp` actualizada desde la demo `v0.2.0` (plan regenerado sin doble día exigente en descarga y nombres visibles sin IDs internos). Hito `v0.2.0` cerrado en GitHub.
- **Archivos afectados:** `docs/assets/screenshots/calendario.webp`, `README.md`, `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md`, `docs/history/GLOBAL_LOG.md`.

## [2026-12-08] — Publicación y lanzamientos SemVer: `CHANGELOG.md` (`v0.1.0` y `v0.2.0`), script stdlib `scripts/release/changelog.py`, `.github/workflows/release.yml` (en etiquetas `v*.*.*`), `.github/workflows/deploy.yml` (`workflow_dispatch` con entorno `production`, migraciones Neon, Vercel CLI fijado y *smoke checks* `curl`) y sección «Publicación» con *rollback* y política de migraciones en `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md` (rama `jesusdltjdev/df-release-deploy`)

## [2026-12-08] — Higiene documental y *backfill* de ADRs: normalización ASCII en `docs/design/` y subcarpeta `docs/design/ai-prompts/`, bloque de control de 4 líneas en documentos activos, nota de privacidad Q55 en `doc 09`, `ADR-004`–`ADR-010` y actualización de `docs/MASTER_INDEX.md` (numeración `01`/`02a`/`02b` e índice de ADRs; rama `jesusdltjdev/df-docs-adrs`)

## [2026-12-08] — Gobernanza de repositorio y presentación de portafolio: licencia Apache-2.0 (`LICENSE`, `NOTICE`, SPDX), `SECURITY.md`, `CONTRIBUTING.md`, `.github/` (`dependabot.yml`, `codeql.yml`, `CODEOWNERS`, plantillas de *issues*, cobertura de dominio en `$GITHUB_STEP_SUMMARY`), portada `README.md` (insignias, resumen en inglés, pie de mapa y «Cómo se construyó») y retirada de `neon.ts` sin uso (rama `jesusdltjdev/df-repo-gov`)

## [2026-12-08] — Economía de tokens para agentes: `CODEBASE_MAP.md` opcional, lectura parcial de docs y logs, lista «Para agentes» en `MASTER_INDEX.md`, entradas anteriores al 2026-12-01 en `docs/history/archive/`, *plugins* de Neon y Vercel desactivados en worktrees y *auto-merge* de PRs (rama `jesusdltjdev/df-tokens`)

## [2026-12-08] — Hito: segunda publicación de la demo
- **Chat / Contexto origen:** Chat principal (Claude Code), con tareas en chats separados.
- **Qué se cambió:** PR #67–#92 integrados y publicados (commit `724b299`). Entre lo último: series detectadas en las carreras sincronizadas de Garmin (#88), datos Demo coherentes (#89), pruebas sin dependencia del reloj (#90), caché de 5 min y `/docs` oculto en producción (#91) y parches de dependencias (#92).
- **Operación:** Neon resembrado y regla de *firewall* en `dailyfitness-api` (120 peticiones por minuto e IP en `/api/*`). El MCP de Vercel no tiene permiso para el *firewall*; se aplicó con `vercel api`.
- **Archivos afectados:** `README.md`, `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md`.
- **Ideas / Pendientes:** niveles de corredor (doc 11), análisis de carrera (doc 13) y preguntas abiertas al responsable.

## [2026-12-07] — Hito: demo pública desplegada
- **Chat / Contexto origen:** Chat principal (Claude Code).
- **Qué se cambió:** PR #41–#66 integrados (plan y calendario, progresión, `Daily Briefing`, nivel como corredor, guardas de privacidad, atletas Demo con cifras inventadas). Demo publicada: web en https://dailyfitness-sigma.vercel.app y API en https://dailyfitness-api.vercel.app (`fra1`), con Neon solo con datos Demo.
- **Por qué se decidió así:** Google Cloud exigía un prepago, así que `apps/api` pasa de Cloud Run a Vercel Functions (enmienda de `ADR-002`).
- **Operación:** desde el 2026-12-08 Vercel está desconectado de GitHub; un merge no publica nada y el chat principal publica por tandas con `vercel deploy --prod` desde un clon limpio de `main` (antes se agotó el límite diario de despliegues). Las migraciones y los *seeds* **no**: hay que ejecutar `scripts/setup_database.py`. Si `APP_DATABASE_URL` ya está definida, conserva la contraseña del rol de ejecución; solo cuando falta crea una nueva, y entonces hay que actualizar `APP_DATABASE_URL` en Vercel y redesplegar la API.
- **Archivos afectados:** `apps/api/vercel.json`, `docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md`, `apps/api/db/seed_*.sql`.
- **Ideas / Pendientes:** README (describe todavía la fase móvil), fallos del generador de planes, investigación de niveles de corredor.

## [2026-12-07] — Hito: plan estructurado y pantallas del Web MVP en `main`
- **Chat / Contexto origen:** Chat principal (Claude Code), con tareas en chats separados.
- **Integrado (PR #30–#40):** demo sin claves, Salud (`PC_02`/`PC_08`), métricas de sueño y salud de Garmin, Nutrición (`PC_05`), historial (`PC_11`), `Pa:Hr` y recorrido (`PC_07`), perfil y estados (`PC_12`/`PC_13`), gimnasio (`PC_10`), importación de series del reloj y back-end del plan estructurado (`RF-14`).
- **Pendientes:** pantallas de plan y calendario (`PC_03`/`PC_15`), progresión (`PC_04`), precarga del gimnasio desde el plan, `Daily Briefing` (`PC_06`), `PC_14`, revisión de que ningún dato personal llegue a la demo, README y despliegue.
- **A revisar:** los planes Demo de `demo-optimo` y `demo-doble` salieron del *fallback* determinista, no del modelo.

## [2026-12-07] — Chat principal: conciliación, `RF-14` y orden de trabajo
- **Chat / Contexto origen:** Chat principal (Claude Code) — rama `docs/main-chat-reconciliation`.
- **Integrado desde el hito anterior (PR #14–#28):** *snapshots* Demo con modelo local, sincronización Garmin y carreras con GPS, `from_fallback`, registro de gimnasio (`RF-13`), Resumen como `PC_01`, privacidad de la app final y `ADR-003`.
- **Decisiones del usuario:**
  - Primero el front-end y todo en local; el despliegue es el último paso. La web MVP y la app final conviven.
  - La demo pública no pide claves ni ofrece Modo Live.
  - Los datos propios de Garmin se usan en las pruebas locales; nunca en el repositorio ni en la demo desplegada.
  - El Coach entrega un plan estructurado y ejecutable (`RF-14`, `docs/core/10-STRUCTURED_TRAINING_PLAN.md`).
  - Mistral solo si hubiera una prueba gratuita ilimitada: su documentación oficial indica que el modo gratuito no incluye uso de API, así que la web no cambia de proveedor.
- **Orden del repositorio:** recuperadas de un *stash* las entradas de diseño de `03_Web_MVP_Desktop`; borradas ramas y *worktrees* ya integrados.

## [2026-12-07] — Hito: Web MVP integrado en `main`
- **Chat / Contexto origen:** Claude (relevo desde el Frontend Lead) — integración y smoke test full-stack.
- **Qué se cambió:** UI Web MVP (PR #11) y corrección de la prescripción que persistía al cambiar de perfil (PR #12).
- **Verificado en local** (compose + base de datos vacía + ingesta): dashboard y nutrición de `demo-optimo`, `demo-fatiga` y `demo-doble`; descanso prescrito por guardrail en fatiga; Evidence Drawer (CU-04); Posponer/Restaurar (CU-05); contrato Live BYOK (cabeceras, CORS, clave no persistida en el navegador).
- **Límites de la verificación:** el modo Live se probó con un LLM simulado que fuerza la respuesta de respaldo; no se ha probado con Gemini ni OpenAI reales.
- **Pendientes:**
  - Generar los snapshots demo (requiere elegir proveedor y clave): sin ellos el modo Demo no muestra prescripción, evidencia ni Posponer.
  - Tests e2e Playwright de CU-05.
  - El aviso «Guardrail» aparece también con plan mantenido (`demo-doble`, flag `HYBRID_SPACING`) y repite la justificación del coach.

## [2026-12-07] — Hito: andamiaje del Web MVP en `main`
- Monorepo (`apps/api`, `apps/web`, `compose.yaml`, CI) y migración inicial integrados (PR #1).
- La revisión cruzada entre agentes queda suspendida por ahora: cada agente asignado integra su PR con la CI en verde.

## [2026-12-06] — Cierre Documental Fase 0 Web MVP, Gobernanza `AGENTS.md` y Protocolo `.ai-bus/`
- **Chat / Contexto origen:** Arquitectura / Gobernanza (rama `docs/phase-0-web-mvp-governance`).
- **Qué se cambió:** Congelada la base SSOT de **Fase 0 Web MVP**: incorporados y reubicados en rutas canónicas `docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md`, `docs/core/02-REQUIREMENTS_AND_USE_CASES.md` (v1.1.1), `docs/core/02-DOMAIN_MATH_ENGINE.md` y `docs/backend/03-DATABASE_SCHEMA_RLS.md`; archivado `docs/core/legacy/01-ARCHITECTURE_MOBILE.md` con banner de alcance junto a `docs/frontend/04-UI_UX_GUIDELINES.md`; eliminado `docs/core/00-CONCEPT_VISION_LEGACY.md`; creados/actualizados `AGENTS.md`, `docs/MASTER_INDEX.md`, `.agents/rules/00-project-governance.md`, `.gitignore`, `.worktreeinclude`, `.env.example`, `docs/infra/.gitkeep` y nota de alcance Web MVP en `README.md`; aplicados los Parches A–F de coherencia entre documentos y preparado el canal efímero fuera de Git `.ai-bus/`.
- **Por qué se decidió así:** Adoptar la arquitectura desacoplada Web MVP (`ADR-002`: React 19 + Vite 8 + FastAPI + LangGraph + Neon Free UE `pgvector` HNSW) coexistiendo por fases con `ADR-001` (Fase Móvil Futura), habilitando colaboración multi-agente en Orca con economía de tokens (`AGENTS.md` + `MASTER_INDEX.md` + `.ai-bus/CODEBASE_MAP.md`) y cero incongruencias previas al scaffolding de Semana 1.
- **Archivos afectados:** `AGENTS.md`, `docs/MASTER_INDEX.md`, `.agents/rules/00-project-governance.md`, `.gitignore`, `.worktreeinclude`, `.env.example`, `README.md`, `docs/core/02-REQUIREMENTS_AND_USE_CASES.md`, `docs/core/02-DOMAIN_MATH_ENGINE.md`, `docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md`, `docs/core/legacy/01-ARCHITECTURE_MOBILE.md`, `docs/core/00-CONCEPT_VISION_LEGACY.md` (eliminado), `docs/backend/03-DATABASE_SCHEMA_RLS.md`, `docs/frontend/04-UI_UX_GUIDELINES.md`, `docs/infra/.gitkeep`, `docs/history/GLOBAL_LOG.md`.
- **Ideas / Pendientes para futuros chats:** Integrar Fase 0 en `main` y arrancar **Semana 1** (scaffolding monorepo `apps/api` + `apps/web`, `compose.yaml`, `.github/workflows/ci.yml`, `.github/PULL_REQUEST_TEMPLATE.md`, `docs/infra/07-TESTING_AND_CI.md` y migración `001_initial_schema.sql`).

## [2026-12-02] — Cierre Definitivo Fase de Diseño: **Gate de Diseño (Checklist 6.1) = PASS**, Prototipo `F1`–`F6` y SSOT W3C DTCG (`tokens/dailyfitness.tokens.json`)
- **Chat / Contexto origen:** `design/hito-0-penpot-assets` | Monohilo secuencial Penpot 2.15 MCP.
- **Qué se cambió:** Cerrada la Fase de Diseño previa a código Expo: (1) Enlazados los **6 macro-flujos interactivos (`F1`–`F6`)** en Penpot con `NavigateTo`/`OpenOverlay`/`CloseOverlay` y `Push`/`Slide` (`124` interacciones intra-página; documentados los 2 saltos *cross-page* `DB_06a → Tab_01_Home` y `Tab_01_Home CL → Hub_Perfil_Ajustes` por restricción de Penpot 2.15); (2) Superada la **auditoría binaria global del Gate `6.1`** en los `73` tableros de `00_Assets`, `01_DailyBriefing`, `02_Core_Tabs` y `04_Onboarding_y_Sistema` (`0` `AI_FEEDBACK`, `0` `#F97316`, `0` textos `#8E8E93` tras corregir 3 etiquetas residuales en `Tab_03c_Entrenamiento_Progresion` validadas vía PNG @2x, `overflow: []` y cero PII); (3) Consolidada la única fuente de verdad de tokens W3C DTCG en `tokens/dailyfitness.tokens.json` (`32` tokens `DailyFitness_iOS26_Light` con `color.macro.fatInk` `#9A6700` y `uiOnly: true` en `#8E8E93`/`#CA8A04`), eliminando el borrador exploratorio `assets/design-tokens/dailyfitness.light-apple.tokens.json` y actualizando `docs/MASTER_INDEX.md` y `docs/design/PENPOT_MCP_PLAYBOOK.md`.
- **Por qué se decidió así:** Garantizar calidad WCAG 2.1 AA, prototipo usable sin hotspots guiados (`Don't show`) para pruebas con 5 usuarios y un único contrato W3C DTCG sin duplicados antes de iniciar Hito 0 de Expo.
- **Archivos afectados:** `tokens/dailyfitness.tokens.json`, `assets/design-tokens/dailyfitness.light-apple.tokens.json` (eliminado), `docs/MASTER_INDEX.md`, `docs/design/PENPOT_MCP_PLAYBOOK.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`01_DailyBriefing`, `02_Core_Tabs`, `04_Onboarding_y_Sistema`).
- **Ideas / Pendientes para futuros chats:** Ejecutar test moderado con 5 usuarios (Penpot View Mode, hotspots `Don't show`), aprobar merge de `design/hito-0-penpot-assets` a `main` y arrancar **Hito 0 de Expo** (W3C DTCG → Style Dictionary v4 → NativeWind + `src/theme/tokens.ts`, Expo Dev Build, Supabase Auth/RLS).

## [2026-12-02] — Hito Fase 2 Diseño: 100 % Completado (`P0 + P1 + P2` · Cierre Bloque P2 `P2-01`..`P2-04b`)
- **Chat / Contexto origen:** `design/hito-0-penpot-assets` | Monohilo secuencial Penpot 2.15 MCP (`1 execute_code` por board + QA PNG @2x `export_shape` tras cada uno).
- **Qué se cambió:** Completado el Bloque `P2` (`5` boards) cerrando al **100 % todas las pantallas nuevas de Fase 2 (`P0 + P1 + P2`)** definidas en `docs/design/Especificación AI-First Comprimida (Lossless).md` sobre tokens nativos `DailyFitness_iOS26_Light` (WCAG 2.1 AA, cero `#F97316`, cero `#8E8E93` en texto, `tabular-nums`, copy `es-ES` con tildes y cero datos personales reales). Boards cerrados y verificados vía QA PNG @2x: `Modal_Agenda_Dia` (`P2-01`), `Detail_Progresion_Grupo` (`P2-02`), `Modal_Parciales_Completos` (`P2-03`) y `Modal_Compartir_Actividad` (`P2-04a`) en `02_Core_Tabs` (`39` boards totales en página), más `Detail_Resumen_Semanal` (`P2-04b`) en `04_Onboarding_y_Sistema` (`14` boards totales en página).
- **Por qué se decidió así:** Cerrar de extremo a extremo la cobertura visual de todos los flujos primarios, de configuración/cumplimiento y secundarios de DailyFitness antes de abrir la fase de ingeniería móvil (Hito 1: Expo + TypeScript estricto + NativeWind + MMKV + Supabase RLS).
- **Archivos afectados:** `docs/design/PENPOT_MCP_PLAYBOOK.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`02_Core_Tabs`, `04_Onboarding_y_Sistema`).
- **Ideas / Pendientes para futuros chats:** Revisión final del Director de Diseño, merge a `main` cuando el usuario lo apruebe y arranque de Hito 1 (setup Expo Dev Builds, motor matemático determinista `src/domain/`, esquema Supabase + RLS y caché MMKV).

## [2026-12-02] — Hito Fase 2 Diseño: Bloque P1 Completado al 100 % (`8` tableros + `2` plantillas gráfica expandida + variante Builder Edición · `P1-01`..`P1-08`)
- **Chat / Contexto origen:** `design/hito-0-penpot-assets` | Monohilo secuencial Penpot 2.15 MCP (`1 execute_code` por board + QA PNG @2x `export_shape` tras cada uno).
- **Qué se cambió:** Completado al **100 % el Bloque P1 de Diseño (`8` tableros + `2` plantillas base de gráfica expandida + variante `Builder_Rutina_Gimnasio_Edicion`)** de `docs/design/Especificación AI-First Comprimida (Lossless).md` sobre tokens nativos `DailyFitness_iOS26_Light` (WCAG 2.1 AA, cero `#F97316`, cero `#8E8E93` en texto, `tabular-nums`, copy `es-ES` con tildes y cero datos personales reales). En el cierre de esta ronda se construyeron y verificaron en `04_Onboarding_y_Sistema` (`13` boards) `Detail_Unidades_Notificaciones` (`P1-07`, `390×920`, `br: 44`, `DF/Settings_Grouped_Row` toggles `#24A148`, segmented de unidades y calendario) y `Modal_Auth_Acceso` (`P1-08`, SHEET `390×540`, `br: 32`, SIN `iOS_HomeIndicator`, `DF/Modal_Sheet_Header`, Apple Sign-In obligatorio por Guideline 4.8 + Google + correo), sumándose a `Detail_Rutina_Gimnasio` (`P1-01a`), `Builder_Rutina_Gimnasio_Edicion` (`P1-01b`), `Modal_Selector_Carpeta_Rutina` (`P1-02`), `Detail_Config_Entrenamiento` (`P1-03`), `Modal_Editar_Actividad` (`P1-04`), `Modal_Selectores_Peso_Avanzado` (`P1-05`) y las plantillas `Modal_Grafica_Expandida_Ritmo` (`P1-06a`) + `Modal_Grafica_Expandida_VHR` (`P1-06b`).
- **Por qué se decidió así:** Completar todos los flujos de configuración avanzada, edición de rutinas/actividades, selectores de peso, plantillas maestras de exploración gráfica, preferencias del sistema y autenticación conforme a App Store Guideline 4.8 antes de pasar a cierre P2 o arranque de código (Hito 1 Expo + MMKV + Supabase).
- **Archivos afectados:** `docs/design/PENPOT_MCP_PLAYBOOK.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`02_Core_Tabs`, `04_Onboarding_y_Sistema`).
- **Ideas / Pendientes para futuros chats:** Construir cierres secundarios Bloque `P2` (`P2-01..04`) o validar puerta de salida de diseño hacia Hito 1 (Expo + MMKV + Supabase).

## [2026-12-02] — Hito Fase 2 Diseño: Bloque P0 Completado al 100 % (`12` tableros · `P0-01`..`P0-09`)
- **Chat / Contexto origen:** `design/hito-0-penpot-assets` | Monohilo secuencial Penpot 2.15 MCP (`1 execute_code` por board + QA PNG @2x `export_shape` tras cada uno).
- **Qué se cambió:** Completado al **100 % el Bloque P0 de Diseño (12 tableros)** de `docs/design/Especificación AI-First Comprimida (Lossless).md` sobre tokens nativos `DailyFitness_iOS26_Light` (`32` tokens WCAG 2.1 AA, cero `#F97316`, cero `#8E8E93` en texto) y los `10` componentes maestros Fase 2 (`Assets_10` / `Assets_11`). Se cerraron en esta ronda `Detail_Privacidad_Export_Borrar` (`P0-08a`), `Modal_Confirmar_Borrado` (`P0-08b`), `State_01_Calibracion_Dia1` (`P0-09a`) y `System_Estados_Core` (`P0-09b`: `State_02_Carga_Skeleton`, `State_03_Error_Permiso` con `DF/System_State_Card`, `State_04_Offline_Banner`) dentro de `04_Onboarding_y_Sistema`, sumándose a `Onboarding_01..04` (`P0-01`), flujo completo de ejercicios (`P0-02..04`), Action Sheets Live Gym (`P0-05`), `Hub_Perfil_Ajustes` (`P0-06`) y `Detail_Conexiones_Salud` (`P0-07`).
- **Por qué se decidió así:** Cubrir antes de escribir código todos los flujos críticos de primera apertura, entrenamiento en vivo, ajustes/conexiones, cumplimiento normativo (Apple 5.1.1(v)/5.1.3, Google Play Account Deletion, GDPR Art. 17/20) y resiliencia Día 1/offline/permisos con QA visual PNG @2x verificado.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `02_Core_Tabs`, `04_Onboarding_y_Sistema`).
- **Ideas / Pendientes para futuros chats:** Continuar con Bloque `P1` (`P1-01..08`) en Penpot o validar puerta de salida de diseño hacia Hito 1 (Expo + MMKV + Supabase).

> Las entradas anteriores al 2026-12-01 (fase Expo/Supabase y diseño oscuro) se eliminaron el 2026-12-18 junto con el material heredado.

---

## Plantilla de Entrada

```markdown
## [YYYY-MM-DD] — Título breve del cambio o decisión
- **Chat / Contexto origen:** (ej. Arquitectura / PM, Chat efímero: Setup CI)
- **Qué se cambió:** Resumen conciso y verificable.
- **Por qué se decidió así:** Razonamiento técnico o de producto.
- **Archivos afectados:** Lista de rutas relativas.
- **Ideas / Pendientes para futuros chats:** Próximos pasos concretos.
```
