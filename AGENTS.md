# AGENTS.md — DailyFitness Governance (Web MVP)
Read `docs/MASTER_INDEX.md` first (its top "Para agentes" list is enough). Search code with grep/glob; `.ai-bus/CODEBASE_MAP.md` is optional, for broad orientation only. Never load unrelated docs or full files you do not need to edit.

## 1. Agent Roles, Preferred Split & Orca Orchestration
- **Lead Peers (Equal, Full Read/Write, No Hierarchy):** **Claude (Claude Code)** & **Gemini (Antigravity)**. Both can be invoked by the user for any task and manage implementation, review, and Git/GitHub PRs end-to-end.
- **Preferred Domain Split (Soft Guideline — Not Rigid):**
  - **Claude (Claude Code)** *(Sonnet 5.5 default; Opus 5.5 only for hard bugs/guardrails)*: Default lead for `apps/api/` (FastAPI, Pydantic, `app/domain/`, Neon SQL/RLS, `pgvector` HNSW+RRF, LangGraph, OpenAPI export) and Infra (`compose.yaml`, GitHub Actions CI).
  - **Gemini (Antigravity)** *(Neon `high` default; Hydrogen for quick S-sized UI tweaks)*: Default lead for `apps/web/` (React 19, Vite 8, TS 7, Tailwind v4, 32 W3C tokens, Recharts, Evidence Drawer), Penpot MCP (`03_Web_MVP_Desktop`), and Spanish UX/spec alignment.
  - **Cross-Boundary Awareness:** Either peer may edit any area when requested by the user, knowing the opposite peer is its primary owner. Before crossing boundaries, check `.ai-bus/SCRATCHPAD.md`, respect locked contracts (`openapi.json`, `tokens/dailyfitness.tokens.json`), leave a 1-line note in `.ai-bus/SCRATCHPAD.md`, and follow the PR flow in §3.
- **Local Workers (2 parallel slots max — Bonsai 2.5 27B):** Restricted strictly to unit/UI tests, fixtures, `knowledge/` formatting, `docs/history/` logs, and refreshing `.ai-bus/CODEBASE_MAP.md`. Never alter architecture, SQL/RLS, or complex app logic.
- **Fire-and-Forget Delegation:** Leads commit code + write a ≤30-line spec (with `Case | Input | Expected` table) in `.ai-bus/inbox/` and open a local Orca tab without waiting. Max depth = 1 (workers never spawn agents). Workers claim tasks by moving `inbox/` -> `working/`, finish to `done/`, and stop to `alerts/` if a test exposes a source bug.
- **Delegation Modes (default = ramified child chats):** A lead hands work to a derived agent in one of three ways; pick by need, not habit.
  1. **Ramified child chat (default, owner's preferred):** `orca worktree create --name <task> --parent-worktree active --agent <claude|antigravity> --model <id> --prompt "<short brief pointing to a spec file>" --json`. An independent chat with its own worktree nested under the lead in Orca: the owner can open and talk to it, it survives the lead's session, and it works for Claude and Gemini. Collect results without polling loops: `orca agent list --json` or `orca worktree ps --json` for state, `orca agent read <orca_session_id> --json` for the last reply, `orca agent send <id> "<text>"` + `orca agent wait <request-id>` for follow-ups, and the worker's report file in `.ai-bus/done/`. Use `--no-parent` only for unrelated work.
  2. **Orca worker** (`orca orchestration worker-start --worktree new-child --agent <id> --spec-file <file>`): same nesting, but Orca wakes the lead with `worker_done`. Use for task DAGs or when the lead must react the moment a worker ends. Needs a worker that follows the dispatch preamble (not yet tried in this repo, neither with Claude nor with Gemini).
  3. **In-session subagent** (`Agent` tool): only for short read-only research or single-file checks whose summary returns into the lead's context. Not Gemini, invisible to the owner, no Orca worktree or chat to inspect, dies with the lead's session; no PR-producing tasks unless the owner asks.
  Rules for all modes: max 2 agents at once, one lane each; the brief is self-contained and names its report file; the worker opens the PR, runs `gh pr merge --auto --squash --delete-branch`, and stops; workers never spawn children.
- **Session Relay & Async Bus (`.ai-bus/`, gitignored):** On milestone or high context usage, write a ≤20-line English handoff to `.ai-bus/next-prompt.md` and spawn a fresh Orca session of the same lead model (halt to `alerts/` after 2 consecutive failures; keep Antigravity interactive/user-driven). Use `.ai-bus/SCRATCHPAD.md` (≤40 lines) and `pulse.jsonl` for lightweight async notes.
- **Token Economy:** Read only the doc sections a task needs (offset/limit). Logs are append-only: read the first ~40 lines, add the entry, never load the whole log. Run quiet commands (`pytest -q`, `vitest --reporter=dot`) and show only failures. Never paste large generated files (`openapi.json`, generated client) into context; use grep.
- **Plugins:** The checked-in `.claude/settings.json` disables the Neon and Vercel plugins so worktree sessions do not load them.
- **Codebase Map (optional):** It may be refreshed after merging structural PRs via `npx --yes repomix --compress --include "apps/api/app/**/*.py,apps/web/src/**/*.{ts,tsx}" --ignore "**/__tests__/**,**/*.test.*,**/generated/**" --output .ai-bus/CODEBASE_MAP.md`.

## 2. Locked Architecture & Clean Code
- **Stack:** `apps/web` (React 19 + Vite 8 + TS 7 strict + Tailwind v4 + Biome + Vitest) | `apps/api` (Python 3.14 + uv + FastAPI + Pydantic v2 + LangGraph + Ruff + Pytest) | Neon Free UE (`PostgreSQL 17` + `pgvector 0.8.7`).
- **Clean Code:** Small cohesive functions, strict typing (no `any`), explicit error handling, zero dead code. Never hand-type HTTP contracts in `apps/web` (generate via `@hey-api/openapi-ts` from `openapi.json`).
- **Pure Domain:** `apps/api/app/domain/` is 100% deterministic Python (zero FastAPI/SQL/HTTP/LLM imports; `pytest >= 90%`).
- **Hard Guardrails:** Zero free-text inputs (`RF-05`, Pydantic `extra="forbid"`); zero BYOK keys in DB/storage/logs; Demo rows (`is_demo=true`) strictly read-only (`SET LOCAL` RLS; `CU-05` stateless); `pgvector` HNSW only (IVFFlat forbidden) + offline `384d` embeddings (`query_template_embeddings`); Art. 50 EU AI Act notice & non-MDR boundary.
- **Languages:** Code, tests, branches, commits, prompts, chat responses, `AGENTS.md`, `.ai-bus/` in **English**. `docs/`, `README.md`, UI copy in **Spanish (es-ES)**.

## 3. Git, PRs & Auto-Merge
- **Branching & Commits:** Short vertical-slice branches (`feat/cu-02-domain-math`) + Conventional Commits (`feat(api):`, `fix(web):`, `test(cu-03):`, `docs(adr):`, `ci:`). Never push directly to `main`.
- **Auto-Merge (cross-review suspended for now):** The assigned agent passes DoD locally, runs `gh pr create` using `.github/PULL_REQUEST_TEMPLATE.md`, then `gh pr merge <n> --auto --squash --delete-branch`, and finishes without watching CI: a `main` ruleset requires the five checks (`api`, `web`, `contracts`, `compose`, `privacy`). No second-peer review is required.
- **Safety Brake:** Halt and write to `.ai-bus/alerts/` if a check fails twice or a PR touches secrets or destructive SQL drops.
- **Log Hygiene:** Edit only `FRONTEND_LOG.md` or `BACKEND_LOG.md` per branch; update `GLOBAL_LOG.md` only on milestone merges. Keep `.ai-bus/` gitignored.

## 4. Definition of Done (Mandatory Before PR / Merge)
- **Backend (`apps/api`):** `uv run ruff check . && uv run pytest --cov=app/domain --cov-fail-under=90`
- **Frontend (`apps/web`):** `pnpm biome check . && pnpm tsc --noEmit && pnpm vitest run && pnpm build`
- **Contracts (on FastAPI schema changes):** `uv run python scripts/export_openapi.py && pnpm --filter web generate:api && git diff --exit-code`
- **Workers test on the shared Postgres:** `scripts/dev/worker-db.{sh,ps1} up|create <name>`, then `uv run uvicorn` and `pnpm dev` on your own ports with the printed `DATABASE_URL` (pytest: only `DATABASE_OWNER_URL`); a full compose stack only when the task changes Dockerfiles or `compose.yaml`.
