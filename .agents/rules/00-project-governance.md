---
trigger: always_on
---

# DailyFitness — Persistent Governance (Antigravity / OpenSpec Lite)

1. **Single source of engineering rules:** The Web MVP architecture rules, the flexible domain split between **Claude (Claude Code)** and **Gemini (Antigravity)**, Clean Code, languages, *fire-and-forget* delegation to the 2 local workers (Qwen4 on Basalt, local), the `.ai-bus/` bus (`inbox/`, `working/`, `done/`, `alerts/`, `SCRATCHPAD.md`, `pulse.jsonl`), *Session Relay* (`.ai-bus/next-prompt.md`), PR auto-merge and the *Definition of Done* commands are strictly governed by `AGENTS.md` at the repository root. Do not duplicate or contradict `AGENTS.md`.
2. **Lazy context loading:** Read `AGENTS.md` and the "Para agentes" list at the top of `docs/MASTER_INDEX.md` first, then open only the exact documents of your block and the log of your area (`FRONTEND_LOG.md`, `BACKEND_LOG.md` or `DESIGN_LOG.md`). Search code with grep/glob; `.ai-bus/CODEBASE_MAP.md` is optional, for broad orientation only (refreshing it with the command in `AGENTS.md` is optional too). Update `GLOBAL_LOG.md` only when closing a milestone on `main`.
3. **Token economy:** Read only the doc sections a task needs (offset/limit). Logs are append-only: read the first ~40 lines, add the entry, never load the whole log. Run quiet commands (`pytest -q`, `vitest --reporter=dot`) and show only failures. Never paste large generated files (`openapi.json`, generated client) into context; use grep.
4. **Auto-merge:** Pass the DoD, open the PR, run `gh pr merge <n> --auto --squash --delete-branch` (never `--author-email`: GitHub then refuses auto-merge) and finish without watching CI: a `main` ruleset requires the five checks (`api`, `web`, `contracts`, `compose`, `privacy`). Safety brake: a check failing twice goes to `.ai-bus/alerts/`.
5. **Design and Penpot MCP:** For any visual task or work on the Penpot iPhone boards (`DailyFitness_iOS26_Light` token set), respect `tokens/dailyfitness.tokens.json` (32 W3C DTCG tokens, Light Mode iOS 26), `docs/design/PENPOT_MCP_PLAYBOOK.md` and the flow in `.agents/rules/penpot-ai-feedback.md`.
6. **Privacy and security (GDPR + BYOK + Art. 50 EU AI Act):** Never persist BYOK keys, push `.env` or `.ai-bus/` to Git, add free-text fields (`RF-05`) or expose `personal-garmin` in production.
