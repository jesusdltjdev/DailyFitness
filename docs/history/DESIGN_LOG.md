# DESIGN LOG — DailyFitness

> **Área:** Diseño Visual, Penpot MCP, Tokens W3C DTCG y Rondas `AI_FEEDBACK`  
> **Regla de mantenimiento:** Registrar cada avance en el archivo de Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`), cada ronda de `AI_FEEDBACK` aplicada y cualquier evolución de los tokens o pantallas de `04-UI_UX_GUIDELINES.md`.

---

## [2026-11-25] — Materialización de reglas Penpot MCP y alineación UI/UX v2.4
- **Chat / Contexto origen:** Arquitectura / Release Management (arranque validado)
- **Qué se cambió:**
  - Reubicada la guía de Penpot a `docs/design/PENPOT_MCP_ANTIGRAVITY_SETUP.md` y la guía UI/UX v2.4 a `docs/frontend/04-UI_UX_GUIDELINES.md`.
  - Corregida referencia residual a *Figma* en `04-UI_UX_GUIDELINES.md` (Sección 7.2 Fase 1 → Penpot vía Penpot MCP).
  - Creados `.agents/rules/penpot-ai-feedback.md` (`trigger: model_decision`) y `.agents/workflows/review-penpot-feedback.md` apuntando a `docs/frontend/04-UI_UX_GUIDELINES.md` e integrando actualización obligatoria de `DESIGN_LOG.md`.
- **Por qué se decidió así:**
  - Activar el flujo `AI_FEEDBACK` desde el Commit #1 sin rutas rotas ni referencias cruzadas a herramientas descartadas.
- **Archivos afectados:**
  - `docs/design/PENPOT_MCP_ANTIGRAVITY_SETUP.md`
  - `docs/frontend/04-UI_UX_GUIDELINES.md`
  - `.agents/rules/penpot-ai-feedback.md`
  - `.agents/workflows/review-penpot-feedback.md`
  - `docs/history/DESIGN_LOG.md`
- **Ideas / Pendientes para futuros chats:**
  - Verificar conexión activa a Penpot MCP y construir `00_Assets` en rama `design/hito-0-penpot-assets`.

## [2026-11-25] — Auditoría inicial de documentación de Diseño y Penpot MCP
- **Chat / Contexto origen:** Arquitectura / Release Management (arranque del proyecto)
- **Qué se cambió:**
  - Detectada e indexada `Guía Completa Penpot MCP + Antigravity (DailyFitness).md` (pendiente de reubicar a `docs/design/PENPOT_MCP_ANTIGRAVITY_SETUP.md`) y `Guía Maestra UI UX — DailyFitness (v2.4).md` (pendiente de reubicar a `docs/frontend/04-UI_UX_GUIDELINES.md`).
  - Identificado que la regla `.agents/rules/penpot-ai-feedback.md` y el workflow `.agents/workflows/review-penpot-feedback.md` todavía no están creados como archivos independientes (solo figuran como bloques plantilla dentro de la guía de Penpot, y referencian una ruta antigua `AntiGravityOpenspec/04-UI_UX_GUIDELINES.md`).
  - Añadido `.agents/mcp_config.json` al `.gitignore` para impedir que se suba accidentalmente el `userToken` de Penpot MCP a GitHub.
- **Por qué se decidió así:**
  - Garantizar que las reglas de Penpot apunten exactamente a la ruta definitiva de `04-UI_UX_GUIDELINES.md` una vez aprobada la estructura de carpetas, evitando referencias rotas y fugas de credenciales MCP.
- **Archivos afectados:**
  - `docs/MASTER_INDEX.md`
  - `docs/history/DESIGN_LOG.md`
  - `.gitignore`
- **Ideas / Pendientes para futuros chats:**
  - Tras validar la estructura de carpetas en Hito 0, materializar `.agents/rules/penpot-ai-feedback.md` y `.agents/workflows/review-penpot-feedback.md` con la ruta actualizada `docs/frontend/04-UI_UX_GUIDELINES.md`.
  - Verificar conexión activa con Penpot MCP y construir la página `00_Assets` (iconografía SVG Garmin + `GlassBentoCard` + `BottomTabBar`).
  - Diseñar en Penpot los 7 boards de `01_DailyBriefing` y los 5 boards de `02_Core_Tabs` (`Home`, `Salud`, `Entrenamiento`, `Nutricion`, `Modo_Gimnasio_En_Vivo`).
