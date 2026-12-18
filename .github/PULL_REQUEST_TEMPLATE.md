## Summary

<!-- What changes and why. Link CU-/RF-/RNF- ids when relevant. -->

## Definition of Done

- [ ] API: `uv run ruff check . && uv run ruff format --check . && uv run pytest --cov=app/domain --cov-fail-under=90`
- [ ] Web: `pnpm biome check . && pnpm tsc --noEmit && pnpm vitest run && pnpm build`
- [ ] Contracts: `uv run python scripts/export_openapi.py && pnpm --filter web generate:api && git diff --exit-code`
- [ ] Branch log updated (`BACKEND_LOG.md` or `FRONTEND_LOG.md`)

## Guardrails

- [ ] No free-text inputs (`extra="forbid"`)
- [ ] No secrets or BYOK keys in code, DB, storage or logs
- [ ] Demo rows stay read-only; HNSW only
- [ ] No destructive SQL (otherwise stop and flag it in the PR description)

## Author

<!-- author (human or agent + model) --> · merges once CI is green.
