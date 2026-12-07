---
trigger: always_on
---

# DailyFitness — Gobernanza Persistente (Antigravity / OpenSpec Lite)

1. **Fuente Única de Reglas de Ingeniería:** Todas las reglas de arquitectura Web MVP, división flexible de dominio entre **Claude (Claude Code)** y **Gemini (Antigravity)**, Clean Code, idiomas, delegación *fire-and-forget* a los 2 workers locales (Bonsai 2.5), bus `.ai-bus/` (`inbox/`, `working/`, `done/`, `alerts/`, `SCRATCHPAD.md`, `pulse.jsonl`), *Session Relay* (`.ai-bus/next-prompt.md`), mapa AST de código (`.ai-bus/CODEBASE_MAP.md`), *Cross-Review* autónomo de PRs y comandos *Definition of Done* se rigen estrictamente por `AGENTS.md` en la raíz del repositorio. No dupliques ni contradigas `AGENTS.md`.
2. **Lazy Context Loading:** Al iniciar cualquier tarea, lee primero `AGENTS.md`, `docs/MASTER_INDEX.md` y `.ai-bus/CODEBASE_MAP.md` (si existe), y abre únicamente los documentos exactos de tu bloque junto con el log de tu área (`FRONTEND_LOG.md`, `BACKEND_LOG.md` o `DESIGN_LOG.md`). Actualiza `GLOBAL_LOG.md` únicamente al cerrar un hito en `main`.
3. **Diseño y Penpot MCP:** Para cualquier tarea visual o sobre `03_Web_MVP_Desktop`, respeta `tokens/dailyfitness.tokens.json` (32 tokens W3C DTCG Light Mode iOS 26), `docs/design/PENPOT_MCP_PLAYBOOK.md` y el flujo de `.agents/rules/penpot-ai-feedback.md`.
4. **Privacidad y Seguridad (RGPD + BYOK + Art. 50 EU AI Act):** Prohibido persistir claves BYOK, subir `.env` o `.ai-bus/` a Git, introducir campos de texto libre (`RF-05`) o exponer `personal-garmin` en producción.
