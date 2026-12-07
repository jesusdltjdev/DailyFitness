# 07 — Estrategia de Testing y CI

## 1. Entorno local

```bash
docker compose up --build          # PostgreSQL 17 + pgvector 0.8.7, API (:8000) y web (:5173)
```

* La migración `001_initial_schema.sql` solo se aplica con el volumen vacío; para reaplicarla: `docker compose down -v` (borra los datos locales).
* Si el puerto `5432` está ocupado (p. ej. por un PostgreSQL nativo), definir `DB_PORT=15432` en `.env` y usar ese puerto en `DATABASE_URL` y `DATABASE_OWNER_URL`.
* Fuera de Docker se requiere Node `>= 22.18` y `pnpm` en la versión fijada en `package.json`.

## 2. Verificación (Definition of Done)

| Área | Directorio | Comando |
| :--- | :--- | :--- |
| API | `apps/api` | `uv run ruff check . && uv run pytest --cov=app/domain --cov-fail-under=90` |
| Web | `apps/web` | `pnpm biome check . && pnpm tsc --noEmit && pnpm vitest run && pnpm build` |
| Contratos | `apps/api` y raíz | `uv run python scripts/export_openapi.py` · `pnpm --filter web generate:api` · `git diff --exit-code` |

Las pruebas `DB-01..DB-08` (`apps/api/tests/integration/`) necesitan `DATABASE_OWNER_URL` apuntando a una base de datos migrada y desechable. Sin la variable se omiten en local; en CI su ausencia es un error.

## 3. Pipeline (`.github/workflows/ci.yml`)

Se ejecuta en `pull_request` y `push` a `main`.

| Job | Contenido |
| :--- | :--- |
| `api` | `ruff` (lint y formato), migración sobre `pgvector/pgvector:0.8.7-pg17`, `pytest` con cobertura de `app/domain` |
| `web` | `biome`, `tsc --noEmit`, `vitest`, `vite build` |
| `contracts` | Regenera `openapi.json` y el SDK; falla si hay divergencia |
| `compose` | `docker compose config` y `build` |

## 4. Notas

* `tools/codegen` es un paquete aislado con TypeScript 6: `@hey-api/openapi-ts` necesita la API JavaScript del compilador, que TypeScript 7.0 no incluye. `apps/web` compila con TypeScript 7.
* En `DB-01`, `INSERT` sobre un perfil Demo falla con `42501`; `UPDATE` y `DELETE` afectan a `0` filas porque RLS las filtra antes de que actúe el *trigger*.
* Pendiente: *smoke test* E2E con Playwright (`CU-05`), cuando exista el flujo.
