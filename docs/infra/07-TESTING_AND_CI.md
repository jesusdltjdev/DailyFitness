# 07 — Estrategia de Testing y CI

## 1. Entorno local

```bash
docker compose up --build          # PostgreSQL 17 + pgvector 0.8.7, API (:8000) y web (:5173)
```

* Las migraciones `001`–`003` solo se aplican con el volumen vacío; para reaplicarlas: `docker compose down -v` (borra los datos locales). Desde la `004` son idempotentes: el servicio `migrate` (`apps/api/db/local/migrate.sh`) las vuelve a aplicar en cada arranque, junto con los *snapshots* Demo, antes de levantar la API.
* Si el puerto `5432` está ocupado (p. ej. por un PostgreSQL nativo), definir `DB_PORT=15432` en `.env` y usar ese puerto en `DATABASE_URL` y `DATABASE_OWNER_URL`.
* Fuera de Docker se requiere Node `>= 22.18` y `pnpm` en la versión fijada en `package.json`.

## 2. Verificación (Definition of Done)

| Área | Directorio | Comando |
| :--- | :--- | :--- |
| API | `apps/api` | `uv run ruff check . && uv run pytest --cov=app/domain --cov-fail-under=90` |
| Web | `apps/web` | `pnpm biome check . && pnpm tsc --noEmit && pnpm vitest run && pnpm build` |
| E2E (demo) | `apps/web`, con `ENABLE_LIVE_COACH=false docker compose up` | `pnpm exec playwright install chromium` (una vez) · `pnpm test:e2e` |
| Contratos | `apps/api` y raíz | `uv run python scripts/export_openapi.py` · `pnpm --filter web generate:api` · `git diff --exit-code` |
| Privacidad | raíz | `bash tools/privacy-guard.sh` |

Las pruebas `DB-01..DB-08` (`apps/api/tests/integration/`) necesitan `DATABASE_OWNER_URL` apuntando a una base de datos migrada y desechable. Sin la variable se omiten en local; en CI su ausencia es un error.

## 3. Pipeline (`.github/workflows/ci.yml`)

Se ejecuta en `pull_request` y `push` a `main`.

| Job | Contenido |
| :--- | :--- |
| `privacy` | `tools/privacy-guard.sh`: falla si se versionan exportaciones de salud (FIT/GPX/TCX), volcados de BD, `.env`, `.ai-bus`, sesiones de Garmin o valores con forma de credencial, o si los `.dockerignore`/`.gcloudignore` dejan de ser listas de permitidos |
| `api` | `ruff` (lint y formato), migración sobre `pgvector/pgvector:0.8.7-pg17`, `pytest` con cobertura de `app/domain` |
| `web` | `biome`, `tsc --noEmit`, `vitest`, `vite build` |
| `contracts` | Regenera `openapi.json` y el SDK; falla si hay divergencia |
| `compose` | `docker compose config` y `build`; levanta el *stack* en modo demo (`ENABLE_LIVE_COACH=false`) y ejecuta la suite E2E con Playwright (Chromium) |

## 4. Notas

* `tools/codegen` es un paquete aislado con TypeScript 6: `@hey-api/openapi-ts` necesita la API JavaScript del compilador, que TypeScript 7.0 no incluye. `apps/web` compila con TypeScript 7.
* En `DB-01`, `INSERT` sobre un perfil Demo falla con `42501`; `UPDATE` y `DELETE` afectan a `0` filas porque RLS las filtra antes de que actúe el *trigger*.
* La suite E2E (`apps/web/e2e/*.spec.ts`) usa las prescripciones y planes Demo que `compose` siembra desde `seed_demo_prescriptions.sql`: no descarga el modelo de *embeddings*, no llama a modelos ni necesita claves LLM. `@playwright/test` está fijado a una versión exacta, que determina la de Chromium. Con `ENABLE_LIVE_COACH=false` valida además que la demo pública no muestra selector Live ni entrada de claves BYOK.
* `E2E_BASE_URL` (por defecto `http://localhost:5173`) permite apuntar a otro puerto. Para no colisionar con un *stack* ya activo, usar otro proyecto (`docker compose -p web-e2e`) y un fichero *override* sin versionar que reemplace los puertos (`ports: !override`) y ajuste `CORS_ALLOWED_ORIGINS` y `VITE_API_BASE_URL`.
