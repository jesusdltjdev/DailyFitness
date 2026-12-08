# GLOBAL LOG — DailyFitness

> **Área:** Transversal / Arquitectura / Release Management  
> **Regla de mantenimiento:** Registrar toda decisión que impacte a más de un área, hitos completados, cambios de estructura del repositorio, ADRs y lanzamientos. Mantener orden cronológico inverso (lo más reciente arriba).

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

---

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

## [2026-11-29] — Arquitectura UX/UI Avanzada iOS 26 Light Mode (`41` Boards en Penpot) y Recalibración WCAG Fuerza
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo | `02_Core_Tabs` sube a `24` boards y `00_Assets` a `8` boards (`41` boards totales en Penpot).
- **Cambios:** Ejecutada `docs/design/Arquitectura UX_UI de DailyFitness.md`: recalibrado token fuerza `#F97316/#C2410C` → `#E06500/#B54708` (WCAG 2.1 AA PASS) en las 3 páginas Penpot y `dailyfitness.light-apple.tokens.json`; actualizadas 6 pantallas (`DB_05c`, `Detail_Calendario_Constancia` con `Días activos`, `Tab_01_Home` y `Tab_03_Plan` con `LastActivityCard`, `Tab_04_Nutricion` con `Progreso de etapa 67%`, `Tab_03b_LiveGym` con superseries y tipos `W/1/F/D`); creadas 13 pantallas/modales nuevos (`History_Actividades_Unificado`, `Summary_Gimnasio_PostSesion`, `Modal_Config_Meta_Nutricional`, `Modal_Registrar_Peso`, `Detail_Peso_Composicion`, `Detail_Combustible_Entreno`, `Detail_VHR_Extenso`, `Detail_FC_Reposo`, `Detail_Entreno_Running_Previo`, `Modal_Grafica_Expandida`, `Hub_Rutinas_y_Catalogo`, `Builder_Sesion_Running`, `Builder_Rutina_Gimnasio`) y lámina `Assets_08_UX_Architecture_Components`.
- **Por qué:** Cerrar el 100% de la arquitectura UX/UI de DailyFitness (actividad unificada, fuerza, planificación a 2 velocidades, nutrición predictiva/BIA y scrubbing 60/120 fps) con contratos claros antes de Hito 1 (Expo).
- **Archivos afectados:** `docs/design/Arquitectura UX_UI de DailyFitness.md`, `assets/design-tokens/dailyfitness.light-apple.tokens.json`, `docs/MASTER_INDEX.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Revisión del usuario, capturas selectivas a Drive si las solicita, y merge a `main` → Hito 1.

## [2026-11-29] — Constancia Semanal Cero Culpa (`8 semanas`), Análisis de Carrera (`390×2076`) y `Detail_Mapa_GPS_Fullscreen`
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo | `02_Core_Tabs` sube a `11` boards y `00_Assets` a `7` boards (`27` boards totales en Penpot).
- **Cambios:** Ejecutada `docs/design/SeccionEntreno.md`: eliminados rojo/`Omitido` y `×` en `DB_01`, `Tab_01_Home`, `Detail_Calendario_Constancia` (`8 semanas` + `Mejor: 14 sem`) y `Assets_04`; rediseñada `Detail_Sesion_Running_Rapida` (`390×2076`) con mapa limpio + botón Maximizar, `Calorías 684 kcal`, `Parciales` (5 km + `Ver los 11 parciales ›`) y 5 gráficas idénticas `RunMetricChartCard` (`FC`, `Ritmo`, `Cadencia`, `Desnivel`, `Potencia`); creados `Detail_Mapa_GPS_Fullscreen` (`390×844`, fondo limpio 3B + controles Liquid Glass top) y `Assets_07_Running_Map_Components`. Verificados los 7 boards vía PNG.
- **Por qué:** Unificar la mecánica de constancia sin culpa estilo Strava y completar el análisis de carrera y exploración GPS antes de pasar a Hito 1.
- **Archivos afectados:** `docs/design/SeccionEntreno.md`, `docs/MASTER_INDEX.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Revisión del usuario o merge a `main` → Hito 1.

## [2026-11-28] — Daily Briefing Dinámico (9 Boards / 2 Filas), Nutrición Automatizada y `Assets_06`
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo | `01_DailyBriefing` pasa a `9` boards en 2 filas y `00_Assets` a `6` boards (`25` boards totales en Penpot).
- **Cambios:** Eliminados `DB_06_Trends_VO2_Readiness` y `DB_07_Closing_FitnessScore`; rediseñados `DB_01` (Fitness Score Hero + Constancia minimal) y `DB_04` (Predisposición Hero + Productivo + Foco carga); creadas `DB_05c_Dia_Descanso (5/5)`, `DB_06a_Nutricion_Running_Larga (6/6, Intra activo)` y `DB_06b_Nutricion_Gimnasio (6/6)`; actualizada `Tab_04_Nutricion` con `Definición · -300` y tarjeta `Combustible de entreno`; creada `Assets_06_Daily_Nutrition_Components`. Verificadas puertas `G01`–`G10` vía PNG.
- **Por qué:** Unificar la lógica de stepper dinámico y nutrición deportiva automatizada (`Base + Entreno + Banco` + timing `Pre/Intra/Post`).
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Siguientes pantallas Sprint D2b/D3 o merge a `main` → Hito 1.

## [2026-11-28] — Rediseño `Tab_03c_Progresion`, `DB_06_Trends` y `Assets_05_VO2_Dial_Variants`
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo | `00_Assets` sube a `5` boards (`23` boards totales en Penpot).
- **Cambios:** Ejecutada íntegramente la spec de rediseño de Progresión y `DB_06`: nuevo instrumento `VO2MaxDial315` con 3 variantes comparativas (`V1/V2/V3`) en `Assets_05_VO2_Dial_Variants`, reconstrucción completa de `Tab_03c_Entrenamiento_Progresion` (`VO2 Max Hero + Tendencia 12 sem` → `Volumen Running con fechas humanas` → `Progresión de fuerza relativa 2×2` → `Carga y fatiga watchOS Vitals`) y actualización de `DB_06_Trends_VO2_Readiness` sin `Edad Fitness`. Verificadas puertas `P01`–`P09` vía PNG y actualizadas las capturas en Drive.
- **Por qué:** Alinear Progresión y `DB_06` con métricas fisiológicas reales (fuerza relativa por grupo anatómico, espectro VO2 315° y carriles watchOS Vitals) sin ruido ni contradicciones.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Confirmación de variante de dial (`V1/V2/V3`) o siguientes pantallas Sprint D2b/D3.

## [2026-11-28] — Calendario Dual de Plan (`Tab_03` Puntos + Nuevo `Tab_03d_Plan_Mensual`) y Fix `DB_03_HRV`
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo | `02_Core_Tabs` sube a `10` boards (`22` boards totales en Penpot).
- **Cambios:** Eliminadas 3 tarjetas fantasma en `DB_03_HRV`, restaurada la tira semanal minimalista con puntos semánticos (`•` / `••`) en `Tab_03_Entrenamiento_Plan` y creado el nuevo artboard `Tab_03d_Plan_Mensual` (`390×920`, estado desplegado con calendario mensual `Noviembre 2026`, etiquetas en español `Rodaje/Tempo/Series/Largo/Torso/Pierna/Full` y tarjetas compactas del día seleccionado). Verificado vía PNG.
- **Por qué:** Dar máxima claridad tanto al flujo diario rápido (colapsado) como a la planificación táctica mensual (desplegado).
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Siguientes pantallas Sprint D2b/D3 o merge a `main` → Hito 1.

## [2026-11-28] — Pulido UX: Fitia Minimalista, Semana Rápida `Tab_03`, Orden `03→03c→03b` y Carriles Sólidos `DB_04`
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo.
- **Cambios:** Limpiadas las etiquetas de zona en `Nut_BudgetBar` (solo umbrales `2.650`/`2.950`), actualizada la tira semanal de `Tab_03_Entrenamiento_Plan` con píldoras visibles (`Run`/`Gym`/`Largo`/`Desc.`) y tirador Apple Calendar, reordenadas las pestañas (`03 → 03c → 03b → 04`) y reemplazadas las transparencias de `DB_04_TrainingStatus` por carriles 100% sólidos y opacos. Sincronizado en `00_Assets` y verificado vía PNG.
- **Por qué:** Lectura instantánea de la semana de entrenamiento, menor ruido visual en Nutrición y cohesión total sin transparencias lavadas en `DB_04`.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Siguientes pantallas Sprint D2b/D3 o merge a `main` → Hito 1.

## [2026-11-28] — Barra Calórica Fitia, VHR Basal Simétrico y Fix Tipográfico `Assets_01`
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo.
- **Cambios:** Implementada barra de rango calórico estilo Fitia (`Bajo | 2.650–2.950 Óptimo | Alto`) en `Tab_04_Nutricion` y `Assets_03`; eliminada la píldora negra `Hoy 68 ms` y `Meta 70` en VHR (`DB_03_HRV`, `Tab_02_Salud`, `Assets_03`) con eje simétrico `[48, 62, 76, 90]` que centra la banda basal `62–76 ms`; corregido el solapamiento de la escala tipográfica en `Assets_01_Tokens_Typography`. Verificado vía PNG.
- **Por qué:** Mayor claridad semántica en Nutrición (ventana objetivo) y VHR (rango basal simétrico sin metas de número único), más limpieza del catálogo de tokens.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Siguientes pantallas Sprint D2b/D3 o merge a `main` → Hito 1.

## [2026-11-28] — Balance Calórico Bidireccional (Bevel) y Carriles watchOS Vitals en `DB_04`
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo.
- **Cambios:** Implementada gráfica bidireccional `Balance calórico · 7 días` sin negro en `Tab_04_Nutricion` (`-100/-70/-50` verde bajo meta → `+220` azul en sábado), carriles normalizados estilo watchOS Vitals en `DB_04_TrainingStatus` (`Foco de carga · 4 semanas`), y actualizados ambos instrumentos + pulido final en `Assets_04_Components_Cards`, todo verificado vía PNG.
- **Por qué:** Cerrar las 2 últimas decisiones de visualización de datos con estética Apple/Bevel/watchOS de máxima legibilidad.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Siguientes pantallas Sprint D2b/D3 o merge a `main` → Hito 1.

## [2026-11-28] — Estados de Constancia (`×` Omitido + Doble Sesión Aro Exterior), Plantilla `DB_03` y Lámina Maestra `Assets_04`
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo | `00_Assets` pasa a 4 boards (`21` boards totales en Penpot).
- **Cambios:** Pulido el nodo de doble sesión en `Detail_Calendario_Constancia` (aro exterior naranja envolviendo el azul), añadido estado omitido (`×` rojo en Jueves, Hoy = Viernes) en `DB_01`, `Tab_01_Home` y calendario, limpiada `Agenda de hoy` sin ventana fija, unificadas las 3 losetas de `DB_03_HRV` con la plantilla oficial y creada la lámina `Assets_04_Components_Cards` en `00_Assets`.
- **Por qué:** Completar la documentación visual de todos los estados interactivos y mantener `00_Assets` sincronizado como SSOT.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Elegir visualización definitiva para `Balance calórico · 7 días` y `Foco de carga · 4 semanas`.

## [2026-11-28] — Dualidad Running (Azul) vs. Fuerza (Naranja), `Balance calórico · 7 días` MacroFactor y Ergonomía Live Gym
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo.
- **Cambios:** Separación semántica **Running = Azul Apple** vs. **Fuerza = Naranja Coral** en Daily Briefing, Core Tabs y `Detail_Calendario_Constancia`, nuevo icono gauge `VO2 Max`, `Tab_03b_Modo_Gimnasio_En_Vivo` con controles activos en azul + badge `FUERZA` naranja, y rediseño de `Balance calórico · 7 días` (`Reserva +220 kcal`) en `Tab_04_Nutricion` con estilo MacroFactor *adherence-neutral*; todo verificado por PNG.
- **Por qué:** Lograr máxima claridad semántica entre disciplinas, ergonomía óptima en entrenamiento en vivo y una visualización nutricional sobria y explicativa.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Siguientes pantallas Sprint D2b/D3 o merge a `main` → Hito 1.

## [2026-11-28] — Unificación Cromática de Actividad (Naranja Coral), Históricos Strava/MacroFactor y Calendario Mensual de Constancia
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo | Penpot (`02_Core_Tabs` sube a 9 pantallas).
- **Cambios:** Unificado todo el dominio Actividad/Entrenamiento (Running + Gimnasio + GPS + Live Gym + auroras `DB_05a`/`DB_05b`) en Naranja Coral `#F97316`, rediseñados `Volumen semanal de running` (Strava coral) y `Banco semanal de calorías` (MacroFactor verde + bono sábado), integrada `Constancia semanal` en `Tab_01_Home` y creada la nueva pantalla `Detail_Calendario_Constancia` (calendario mensual estilo Strava + racha + 4 KPIs), todo verificado vía PNG.
- **Por qué:** Garantizar coherencia cromática 100% entre el Fitness Score y cada sección de la app y reforzar la adherencia diaria desde Home hasta el calendario mensual.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Siguientes pantallas Sprint D2b/D3 o merge a `main` → Hito 1.

## [2026-11-28] — Barra Apilada 100% Sueño, Nutrición Monocromática (MacroFactor) y Constancia Semanal en `DB_01`
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo.
- **Cambios:** Aplicadas las decisiones A1 (barra apilada 100% + tabla limpia en `Detail_Sueno_Extenso`), B1 (presupuesto calórico neutro Grafito/Gris en `Tab_04_Nutricion` y `Tab_01_Home` para que destaquen los 3 macros), C (tarjeta motivadora `Constancia semanal` con checkmarks L–D, racha y condiciones de ventana 18:30 en `DB_01_Greeting_Calendar`), además de subir `Basal 62–76 ms` sobre la banda en `DB_03_HRV`/`Tab_02_Salud` y fijar el estándar de mini-casillas `173×124`.
- **Por qué:** Consolidar la limpieza visual Apple-Native, eliminar saturación cromática en nutrición y potenciar la adherencia diaria desde la primera pantalla del Daily Briefing.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Abrir Sprint D2b/D3 o merge a `main` → Hito 1.

## [2026-11-28] — Cohesión Cromática (Fitness Score + Nutrición), Delimitadores Apple, Sueño 7D con Déficit, SpO₂ y Pasos Diarios
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo.
- **Cambios:** Tríada Fitness Score en Morado/Verde/Naranja Coral (`DB_07`, `Tab_01_Home`), delimitadores suaves estilo Apple sin líneas negras (`Detail_Sueno_Extenso` `Fases de sueño` + `DB_04`), barras 7D de sueño con déficit gris (`Detail_Sueno_Extenso` + `Tab_02_Salud`), sustitución global de `Temp. muñeca` por `Saturación O₂ (98%)`, tarjetas nocturnas con micro-sparklines, separación `FC reposo (49)` vs `Media nocturna (51)`, nueva tarjeta `Pasos diarios (9.420)` en `Tab_02_Salud`, nueva paleta Nutrición (Rojo/Verde/Amarillo + Grafito/Índigo/Azul) y botones unificados `Posponer` + `Aceptar sesión` en `DB_05a`/`DB_05b`.
- **Por qué:** Refinar la coherencia visual y biométrica del sistema Apple-Native iOS 26 antes de expandir nuevas pantallas.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Continuar definiendo pantallas (Sprint D2b/D3) o merge a `main` → Hito 1.

## [2026-11-28] — Pulido Biométrico Garmin-Calibrado en Penpot (Sleep Score Hero, VHR 4 Zonas, Readiness 5 Zonas y Fases de Sueño)
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo `/goal`.
- **Cambios:** Elevada la visibilidad del Sleep Score (`88×88` calibrado en `DB_02` y `Detail_Sueno_Extenso` + badge en `Tab_02_Salud`), rediseñada la barra VHR a 4 zonas Garmin (`Rojo | Naranja estrecho | Verde | Naranja`) y Training Readiness a 5 zonas (`Rojo | Naranja | Verde | Azul | Violeta`), y desahogado el bloque `Fases vs. rango ideal` de `Detail_Sueno_Extenso` (`390×1216`) con bandas de rango objetivo sombreadas; todo verificado por PNG.
- **Por qué:** Integrar precisión biométrica estilo Garmin dentro del sistema Apple-Native iOS 26 Light Mode aprobado por el Director de Diseño.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Nuevas pantallas (Sprint D2b/D3) o merge a `main` → Hito 1.

## [2026-11-28] — Rediseño Definitivo Apple-Native iOS 26 Light Mode (`EXTERNAL_AI_APPLE_DESIGN_SPEC..md`) en Penpot
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo `/goal` | 19 boards (`00_Assets` 3 + `01_DailyBriefing` 8 + `02_Core_Tabs` 8).
- **Cambios:** Ejecutada al píxel la especificación maestra externa (tokens WCAG 2.1 AA calibrados, Tri-Arco Calibrado 360° 30/30/40, WWDC22 SwiftUI Charts con eje Y derecho, lienzo clínico plano `#F2F2F7` en `02_Core_Tabs`, mapa Apple Maps 7 capas con 2 pistas Ritmo/FC apiladas, dataset coherente es-ES de Carlos y auditoría binaria 12/12 `G01–G12` sobre PNGs exportados).
- **Por qué:** Alcanzar calidad Apple Design Award verificable al límite técnico de Penpot MCP antes de arrancar Hito 1 (Expo + Skia + Reanimated + Supabase).
- **Archivos afectados:** `docs/design/EXTERNAL_AI_APPLE_DESIGN_SPEC..md`, `docs/MASTER_INDEX.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot.
- **Pendientes:** Visto bueno del usuario → merge a `main` → Hito 1.

## [2026-11-27] — Salto a Calidad Apple Keynote v3 (iOS 26 Editorial + SwiftUI Charts + Apple Vitals + Apple Maps Pro)
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo `/goal`.
- **Cambios:** Rediseño integral de layouts en `01_DailyBriefing` (8 pantallas editoriales abiertas sin cajas redundantes) y `02_Core_Tabs` (8 pantallas con gramática real Apple Health / Apple Fitness / watchOS Vitals: anillos concéntricos 3D `<path>`, hipnograma fluido con cortinas degradadas, lollipops VHR, tira Vitals 5/5, mini-anillos semanales, anatomía 3D sombreada y mapa Apple Maps Pro con `5K`/`8K`), verificado vía QA visual PNG.
- **Por qué:** Llevar la exploración Apple Light Mode al máximo techo visual posible en Penpot antes de congelar tokens e iniciar Hito 1 (Expo Android-first + iOS).
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Validación final del usuario → decisión de tema → merge a `main` → Hito 1.

## [2026-11-27] — Rediseño Exploratorio Apple-Native Light Mode (iOS 26 Flagship v2) en Penpot
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo `/goal` | Dark Mode v1 respaldado (`revn: 32` + `docs/design/backups/dark-mode-v1/`).
- **Cambios:** Reconstruidos en Apple Light Mode (iOS 26) `00_Assets` (4 frames), `01_DailyBriefing` (8 pantallas) y `02_Core_Tabs` (8 pantallas) con bisel uniforme `44px`, 0 capas `AI_FEEDBACK`, nuevo **Fitness Score Opción B** (arco `240°` con marcas radiales + 3 pilares ponderados con ticks `Meta`), mapa GPS claro en `Detail_Sesion_Running_Rapida` y QA visual PNG.
- **Por qué:** Evaluar una identidad nativa Apple Health iOS 26 de máxima calidad antes de congelar tokens y arrancar Hito 1 (Expo Android-first + iOS).
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Decisión de identidad final (Apple Light vs Dark OLED vs Dual Theme) → merge a `main` → Hito 1.

## [2026-11-26] — Paridad Android Primero + iOS, Reordenación Daily Briefing, Vista Rápida de Sesión y Gráficas Pro
- **Chat / Contexto origen:** Arquitectura / Diseño (rama `design/hito-0-penpot-assets`)
- **Qué se cambió:**
  - Formalizada en arquitectura y UI/UX (`01-ARCHITECTURE.md` v1.1, `ADR-001`, `04-UI_UX_GUIDELINES.md` v2.5, `README.md`) la estrategia **Android + iOS** con **Android como primera plataforma de validación física** (`react-native-health-connect`, gestos nativos y fallback GPU Liquid Glass).
  - Reordenada `01_DailyBriefing` (`Saludo → Sueño → VHR → Estado de Entreno → Entreno → Tendencias → Cierre`), resuelta la colisión en `DB_04_TrainingStatus`, creada `Detail_Sesion_Running_Rapida` (vista rápida Strava/Garmin en 1 sola cara) y actualizadas todas las gráficas de `02_Core_Tabs` a curvas Bezier suaves con degradado, ejes y callouts (todo verificado vía PNG).
- **Por qué se decidió así:**
  - Alinear el roadmap técnico con el dispositivo físico inicial del autor (Android) sin perder la excelencia estética multiplataforma y cerrar los ajustes visuales solicitados antes del siguiente sprint.
- **Archivos afectados:**
  - `docs/frontend/04-UI_UX_GUIDELINES.md`, `docs/core/01-ARCHITECTURE.md`, `docs/core/adr/ADR-001-mobile-native-expo-supabase.md`, `docs/MASTER_INDEX.md`, `README.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`
- **Ideas / Pendientes para futuros chats:**
  - Aplicar las decisiones del análisis "componentes duros vs. blandos" (WHOOP / Apple Health / Health Score) si el usuario aprueba la pasada de refinamiento 90/10, luego cerrar D2b/D3 y arrancar Hito 1.

## [2026-11-26] — Sprint D1.5 + D2a: Hipnograma Garmin, Mapa Muscular Hevy/Liftoff, Daily Gym, Progresión y Diagnóstico Apple-Native
- **Chat / Contexto origen:** Arquitectura / Diseño (rama `design/hito-0-penpot-assets`)
- **Qué se cambió:**
  - Mejorados los iconos (`nutrition-fork`, `productive-up`, `load-focus-solar`, `progression-chart`), creado mapa anatómico Frontal+Posterior estilo Hevy/Liftoff, convertidas todas las barras multicolor a unión continua cuadrada y sustituido el gráfico de sueño por un hipnograma cronológico Garmin de noche completa.
  - Añadidas 3 pantallas clave en Penpot (`DB_05b_Entreno_Gimnasio`, `Tab_03c_Entrenamiento_Progresion`, `Detail_Sueno_Extenso`) y el Board 5 (`05_Brecha_Mockup_vs_Apple_Native`) en `03_Propuestas_y_Planes`.
- **Por qué se decidió así:**
  - Responder a todas las observaciones de calidad del Director de Diseño y fijar un marco claro de cómo cerrar la brecha entre mockup y app nativa de Apple (factores 1–6 en Penpot, factor 7 en Expo/Reanimated/Blur/Haptics).
- **Archivos afectados:**
  - `assets/icons/solar/*.svg`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`
- **Ideas / Pendientes para futuros chats:**
  - Validar estas mejoras en Penpot y decidir si cerramos el resto de vistas extensas + Sprint D3 antes de pasar a Hito 1 (código).

## [2026-11-26] — Acuerdo de Diseño (`/grill-me`) y Entrega de Sprint D1 (Solar Bold Duotone + Daily Inmersivo 844px)
- **Chat / Contexto origen:** Arquitectura / Diseño (rama `design/hito-0-penpot-assets`)
- **Qué se cambió:**
  - Alineadas las 5 decisiones del árbol de diseño (`/grill-me`) y creada la página visual `03_Propuestas_y_Planes` en Penpot para propuestas y planes.
  - Adoptado **Solar Bold Duotone** + 3 SVGs firma Garmin (`assets/icons/solar/`) y ejecutado **Sprint D1** (7 pantallas de `01_DailyBriefing` 100 % inmersivas `844px` con verificación PNG).
- **Por qué se decidió así:**
  - Cerrar al 100 % la calidad visual por sprints cortos (D1 → D2 → D3) con visto bueno del usuario antes de abrir Hito 1 (código Expo + Supabase).
- **Archivos afectados:**
  - `assets/icons/solar/*.svg`, `docs/MASTER_INDEX.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`
- **Ideas / Pendientes para futuros chats:**
  - Pausa activa para revisión visual / `AI_FEEDBACK` de Sprint D1 → luego **Sprint D2**.

## [2026-11-26] — Cierre visual de Hito 0 en Penpot MCP (`00_Assets`, `DailyBriefing` y `Core Tabs`)
- **Chat / Contexto origen:** Arquitectura / Diseño (rama `design/hito-0-penpot-assets`)
- **Qué se cambió:**
  - Completado en Penpot el sistema de diseño `00_Assets`, los 7 screens del `01_DailyBriefing` y las 5 vistas principales de `02_Core_Tabs` con verificación visual PNG (`export_shape`) en cada bloque y capa superior `AI_FEEDBACK` lista en todas las pantallas.
  - Actualizado `README.md` reflejando el avance del Hito 0.
- **Por qué se decidió así:**
  - Validar toda la experiencia *Liquid Glass* + Garmin visualmente antes de comenzar el scaffolding de código en Hito 1.
- **Archivos afectados:**
  - `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`, `README.md`
- **Ideas / Pendientes para futuros chats:**
  - Aplicar eventuales rondas de `AI_FEEDBACK`, mergear `design/hito-0-penpot-assets` a `main` y arrancar **Hito 1**.

## [2026-11-26] — Merge Hito 0 Arquitectura a `main` y Fundación de Assets de Diseño (`design/hito-0-penpot-assets`)
- **Chat / Contexto origen:** Arquitectura / Release Management
- **Qué se cambió:**
  - Mergeado fast-forward `docs/hito-0-architecture-foundation` en `main` (`ceb9dc0`) y eliminada la rama temporal.
  - Abierta la rama `design/hito-0-penpot-assets` para cerrar la pata visual de Hito 0: generados `assets/design-tokens/dailyfitness.tokens.json` (W3C DTCG), 13 iconos SVG estilo Garmin (`assets/icons/garmin/`) y `docs/design/00_ASSETS_BLUEPRINT.md`.
  - Detectado que Penpot MCP todavía no está enlazado en Antigravity; se deja preparado el paso de activación del puente para construir `00_Assets` en vivo sobre Penpot.
- **Por qué se decidió así:**
  - Mantener `main` estable tras cerrar la arquitectura base y adelantar todos los activos reutilizables (que alimentan tanto a Penpot como a NativeWind/Expo en Hito 1) mientras se activa la conexión MCP de Penpot.
- **Archivos afectados:**
  - `assets/design-tokens/dailyfitness.tokens.json`
  - `assets/icons/garmin/*.svg` (13 archivos)
  - `docs/design/00_ASSETS_BLUEPRINT.md`
  - `docs/MASTER_INDEX.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`
- **Ideas / Pendientes para futuros chats:**
  - Conectar Penpot MCP y poblar `00_Assets` en Penpot; después mergear `design/hito-0-penpot-assets` en `main` para dar por cerrado al 100 % el Hito 0.

## [2026-11-25] — Hito 0 (Arquitectura): `01-ARCHITECTURE.md`, `ADR-001` y `.env.example`
- **Chat / Contexto origen:** Arquitectura / Release Management (rama `docs/hito-0-architecture-foundation`)
- **Qué se cambió:**
  - Creado `docs/core/01-ARCHITECTURE.md` definiendo la arquitectura en capas limpias (`app/`, `src/features/`, `src/components/`, `src/domain/` puro sin dependencias de framework, `src/services/`), estrategia *Local-First* con `react-native-mmkv` (`<300ms`), cola offline para Modo Gimnasio en Vivo, modo `MockDataProvider` para demos sin hardware y presupuestos de rendimiento/seguridad.
  - Creado `docs/core/adr/ADR-001-mobile-native-expo-supabase.md` documentando el salto desde la PWA conceptual v0.1 al stack nativo React Native (Expo Development Builds) + MMKV + Supabase PostgreSQL/JSONB/RLS.
  - Creado `.env.example` con variables cliente seguras (`EXPO_PUBLIC_*`) y `EXPO_PUBLIC_USE_MOCK_DATA=true` por defecto.
  - Actualizado `docs/MASTER_INDEX.md` promoviendo los 3 entregables de *Previstos* a *Activos*.
- **Por qué se decidió así:**
  - Cerrar los contratos técnicos y límites de módulos antes de escribir la primera línea de código Expo (Hito 1) o montar los boards de Penpot (`00_Assets`).
- **Archivos afectados:**
  - `docs/core/01-ARCHITECTURE.md` (creado)
  - `docs/core/adr/ADR-001-mobile-native-expo-supabase.md` (creado)
  - `.env.example` (creado)
  - `docs/MASTER_INDEX.md` (actualizado)
  - `docs/history/GLOBAL_LOG.md`, `docs/history/BACKEND_LOG.md` (actualizados)
- **Ideas / Pendientes para futuros chats:**
  - Mergear `docs/hito-0-architecture-foundation` en `main` tras validación.
  - Completar la pata de Diseño del Hito 0 (`design/hito-0-penpot-assets`: `00_Assets` en Penpot vía MCP) o arrancar Hito 1 (scaffolding Expo + `02-DOMAIN_MATH_ENGINE.md` + `03-DATABASE_SCHEMA_RLS.md`).

## [2026-11-25] — Reubicación canónica de docs, saneamiento de incoherencias y Commit #1
- **Chat / Contexto origen:** Arquitectura / Release Management (arranque validado)
- **Qué se cambió:**
  - Reubicados los 3 documentos iniciales de raíz a sus rutas canónicas sin espacios ni acentos: `docs/frontend/04-UI_UX_GUIDELINES.md`, `docs/design/PENPOT_MCP_ANTIGRAVITY_SETUP.md` y `docs/core/00-CONCEPT_VISION_LEGACY.md`.
  - Corregidas incoherencias detectadas antes del Commit #1:
    1. `04-UI_UX_GUIDELINES.md` (Fase 1): reemplazada referencia obsoleta a *Figma* por *Penpot (vía Penpot MCP)*.
    2. `PENPOT_MCP_ANTIGRAVITY_SETUP.md`: actualizadas rutas obsoletas `AntiGravityOpenspec/04-UI_UX_GUIDELINES.md` → `docs/frontend/04-UI_UX_GUIDELINES.md`.
    3. `00-CONCEPT_VISION_LEGACY.md`: añadido aviso explícito de documento histórico v0.1 indicando que el stack *Web-First PWA* fue reemplazado por React Native (Expo) + Supabase y que Nutrición v2.4 sincroniza comidas desde apps externas.
  - Materializados `.agents/rules/penpot-ai-feedback.md` y `.agents/workflows/review-penpot-feedback.md` enlazados a `docs/frontend/04-UI_UX_GUIDELINES.md` y `docs/history/DESIGN_LOG.md`.
  - Actualizado `docs/MASTER_INDEX.md` con rutas definitivas e inaugurado el repositorio Git en `main` con el **Commit #1**.
- **Por qué se decidió así:**
  - Nacer en Git con un árbol de archivos limpio, enlaces consistentes y cero contradicciones documentales entre UI/UX, Penpot MCP y Arquitectura.
- **Archivos afectados:**
  - `docs/frontend/04-UI_UX_GUIDELINES.md`
  - `docs/design/PENPOT_MCP_ANTIGRAVITY_SETUP.md`
  - `docs/core/00-CONCEPT_VISION_LEGACY.md`
  - `.agents/rules/penpot-ai-feedback.md`
  - `.agents/workflows/review-penpot-feedback.md`
  - `docs/MASTER_INDEX.md`
  - `docs/history/GLOBAL_LOG.md`, `docs/history/FRONTEND_LOG.md`, `docs/history/DESIGN_LOG.md`
- **Ideas / Pendientes para futuros chats:**
  - Ejecutar Hito 0 en rama `docs/hito-0-architecture-foundation` (`01-ARCHITECTURE.md`, `ADR-001`, `.env.example`).

## [2026-11-25] — Arranque controlado de gobernanza OpenSpec y auditoría inicial del workspace
- **Chat / Contexto origen:** Arquitectura / Release Management (arranque del proyecto)
- **Qué se cambió:**
  - Escaneo completo del workspace inicial: detectados 3 archivos `.md` en raíz (`arquitectura_y_concepto.md`, `Guía Maestra UI UX — DailyFitness (v2.4).md`, `Guía Completa Penpot MCP + Antigravity (DailyFitness).md`). Confirmado que aún no existe repositorio Git (`.git`) ni `.agents/rules/penpot-ai-feedback.md` materializado.
  - Creados el índice maestro `docs/MASTER_INDEX.md`, los 4 logs de historial (`GLOBAL_LOG.md`, `FRONTEND_LOG.md`, `BACKEND_LOG.md`, `DESIGN_LOG.md`), la regla persistente `.agents/rules/00-project-governance.md`, el `.gitignore` blindado y el borrador de `README.md` para portfolio.
  - Realizada auditoría inicial de privacidad sobre los 3 `.md` existentes: **limpios** (sin claves, sin correos, sin rutas locales del PC ni datos biométricos reales).
- **Por qué se decidió así:**
  - Establecer trazabilidad multichat (*Lazy Context Loading* + historial modular) y blindaje de seguridad/privacidad antes de inicializar Git o escribir código de aplicación.
  - No mover todavía los 3 `.md` preexistentes en raíz hasta que el usuario valide la estructura propuesta de carpetas.
  - Detectada discrepancia arquitectónica entre `arquitectura_y_concepto.md` (v0.1, propone *Web-First PWA*) y el stack definitivo aprobado (React Native + Expo + NativeWind + Reanimated + MMKV + Supabase); se documenta como *Legacy Concept* pendiente de formalizar en `ADR-001` y `01-ARCHITECTURE.md`.
- **Archivos afectados:**
  - `docs/MASTER_INDEX.md` (creado)
  - `docs/history/GLOBAL_LOG.md` (creado)
  - `docs/history/FRONTEND_LOG.md` (creado)
  - `docs/history/BACKEND_LOG.md` (creado)
  - `docs/history/DESIGN_LOG.md` (creado)
  - `.agents/rules/00-project-governance.md` (creado)
  - `.gitignore` (creado)
  - `README.md` (creado)
- **Ideas / Pendientes para futuros chats:**
  - Validar la estructura de carpetas propuesta y reubicar los 3 `.md` de la raíz a sus rutas canónicas (`docs/frontend/04-UI_UX_GUIDELINES.md`, `docs/design/PENPOT_MCP_ANTIGRAVITY_SETUP.md`, `docs/core/00-CONCEPT_VISION_LEGACY.md`).
  - Materializar `.agents/rules/penpot-ai-feedback.md` y `.agents/workflows/review-penpot-feedback.md` apuntando a la ruta canónica de `04-UI_UX_GUIDELINES.md`.
  - Confirmar ubicación física del repo local (evitar conflictos de `.git` dentro de carpetas sincronizadas en la nube si procede) e inaugurar Git con el Commit #1.
  - Ejecutar **Hito 0**: redactar `docs/core/01-ARCHITECTURE.md`, `docs/core/adr/ADR-001-mobile-native-expo-supabase.md` y `.env.example`.
