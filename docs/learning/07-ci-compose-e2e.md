# 07. CI, `compose.yaml` y E2E

Archivos: `.github/workflows/ci.yml`, `compose.yaml`, `apps/web/e2e/`, `apps/web/playwright.config.ts`, `tools/privacy-guard.sh`, `scripts/dev/worker-db.*`. Guía operativa: [doc 07](../infra/07-TESTING_AND_CI.md). Decisión: [ADR-009](../core/adr/ADR-009-auto-merge-and-shared-worker-postgres.md).

## Qué hace

`ci.yml` corre en cada PR y en cada *push* a `main`, con cinco *jobs*. Un *ruleset* de `main` exige los cinco antes de fusionar, así que el *auto-merge* (`gh pr merge --auto --squash`) espera a que pasen.

| *Job* | Qué comprueba |
| :--- | :--- |
| `privacy` | `bash tools/privacy-guard.sh`: ningún archivo prohibido (`.fit`, `.env`, volcados, claves) ni formato de credencial en los archivos versionados |
| `api` | `ruff check`, `ruff format --check`, aplica todas las migraciones con `psql` sobre un servicio `pgvector/pgvector:0.8.7-pg17`, y `pytest --cov=app/domain --cov-fail-under=90` (unitarios, integración y `eval-rag` con LLM falso) |
| `web` | `biome check`, `tsc --noEmit`, `vitest run`, `build` |
| `contracts` | Reexporta `openapi.json`, regenera el cliente y falla si hay diferencias (*contract drift*) |
| `compose` | `docker compose build` y `up`, espera a la API y a la web, y corre Playwright (`pnpm --filter web test:e2e`) contra la pila real |

`compose.yaml` levanta `db` (las migraciones y *seeds* se montan en `docker-entrypoint-initdb.d`), `migrate` (aplica migraciones a volúmenes antiguos), `api` y `web`. En CI, el *job* `compose` fija `ENABLE_LIVE_COACH: "false"`.

Además, fuera de los cinco obligatorios: `codeql.yml` (análisis estático), `release.yml` y `deploy.yml` (ver [08](08-despliegue.md)).

## Por qué así

- **Los cinco *checks* sustituyen la revisión cruzada** entre agentes, hoy suspendida (`AGENTS.md` §3). Si un *check* falla dos veces, el agente se detiene.
- **Las pruebas de RLS necesitan un Postgres real**: un *mock* no aplicaría las políticas ni el *trigger*. Por eso el *job* `api` arranca un servicio de base de datos.
- **E2E sobre la pila completa** detecta lo que los unitarios no ven: CORS, URL base, migraciones, *seeds*.
- **Postgres compartido para *workers***: un contenedor y una base por tarea (`scripts/dev/worker-db.sh create <nombre>`), en lugar de una pila completa por agente ([ADR-009](../core/adr/ADR-009-auto-merge-and-shared-worker-postgres.md)).

## Qué se rompe si lo quitas

- Sin `contracts`, el cliente TypeScript podría quedar desfasado de la API y romper en producción sin un error de compilación.
- Sin `privacy`, un `.fit` o un `.env` podría publicarse en un repositorio público ([ejercicio 10](ejercicios.md)).
- Sin el umbral de cobertura, el dominio podría crecer sin tests.

## Cómo probarlo en local

```bash
bash tools/privacy-guard.sh
cd apps/api && uv run ruff check . && uv run pytest --cov=app/domain --cov-fail-under=90
cd apps/web && pnpm biome check . && pnpm tsc --noEmit && pnpm vitest run && pnpm build
docker compose up -d && pnpm --filter web test:e2e   # desde la raíz, con Docker
```
