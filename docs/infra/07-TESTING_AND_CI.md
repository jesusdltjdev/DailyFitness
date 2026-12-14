# 07 — Estrategia de Testing y CI

- **Estado:** Vigente
- **Versión:** 1.1
- **Última revisión:** 2026-12-08
- **Responsable:** `jesusdltjdev`

## 1. Entorno local

```bash
docker compose up --build          # PostgreSQL 17 + pgvector 0.8.7, API (:8000) y web (:5173)
```

* Las migraciones `001`–`003` solo se aplican con el volumen vacío; para reaplicarlas: `docker compose down -v` (borra los datos locales). Desde la `004` son idempotentes: el servicio `migrate` (`apps/api/db/local/migrate.sh`) las vuelve a aplicar en cada arranque, junto con los *snapshots* Demo, antes de levantar la API.
* Si el puerto `5432` está ocupado (p. ej. por un PostgreSQL nativo), definir `DB_PORT=15432` en `.env` y usar ese puerto en `DATABASE_URL` y `DATABASE_OWNER_URL`.
* Fuera de Docker se requiere Node `>= 22.18` y `pnpm` en la versión fijada en `package.json`.

## 2. Cómo prueba un *worker* (PostgreSQL compartido)

Los *workers* no levantan su propio *stack* de `compose`: varios a la vez agotan la memoria de Docker Desktop. Comparten **un** contenedor PostgreSQL (proyecto `dfshared`, `127.0.0.1:15600`, volumen propio) y ejecutan la API y la web de forma nativa. El *stack* completo queda para las tareas que cambien un `Dockerfile` o `compose.yaml`.

```bash
sh scripts/dev/worker-db.sh create <nombre>      # PowerShell: .\scripts\dev\worker-db.ps1 create <nombre>
```

`create` arranca el contenedor si hace falta, copia la plantilla `df_template` en `df_<nombre>` (solo `a-z`, `0-9` y `_`) e imprime sus dos URL, con contraseñas locales desechables.

| Qué | Directorio | Variables | Comando |
| :--- | :--- | :--- | :--- |
| Pruebas de API | `apps/api` | Solo `DATABASE_OWNER_URL` (con `DATABASE_URL` definida falla una prueba unitaria que espera no tener base de datos) | `uv run pytest` |
| API | `apps/api` | `APP_ENV=local`, `DATABASE_URL`, `CORS_ALLOWED_ORIGINS=http://localhost:<web>` | `uv run uvicorn app.main:app --port <api>` |
| Web | `apps/web` | `VITE_API_BASE_URL=http://localhost:<api>` | `pnpm dev --port <web> --strictPort` |
| E2E | `apps/web` | `E2E_BASE_URL=http://localhost:<web>`; API con `ENABLE_LIVE_COACH=false` y web con `VITE_ENABLE_LIVE_COACH=false` | `pnpm test:e2e` |

| Subcomando | Efecto |
| :--- | :--- |
| `up` | Arranca el contenedor y construye `df_template` igual que `compose`: todas las migraciones, *login* local de la aplicación, `seed_base.sql` y *snapshots* Demo. No aplica `personal_profile.local.sql` |
| `create <nombre>` | Copia nueva de la plantilla |
| `drop <nombre>` · `list` | Borra una copia · las lista. Cada *worker* borra la suya al terminar |
| `down` | Detiene el contenedor para **todos** los *workers* (el volumen se conserva) |

* La plantilla se reconstruye cuando cambian las migraciones, las semillas o el propio *script* respecto a los del *worktree* que llama (el *hash* se guarda como comentario de la base). Las copias ya creadas no cambian: para recibir una migración nueva, `drop` y `create`.
* Los roles son comunes a todo el contenedor; RLS y `SET LOCAL` se comportan como en `compose`.

## 3. Verificación (Definition of Done)

| Área | Directorio | Comando |
| :--- | :--- | :--- |
| API | `apps/api` | `uv run ruff check . && uv run pytest --cov=app/domain --cov-fail-under=90` |
| Web | `apps/web` | `pnpm biome check . && pnpm tsc --noEmit && pnpm vitest run && pnpm build` |
| E2E (demo) | `apps/web`, con `ENABLE_LIVE_COACH=false docker compose up` | `pnpm exec playwright install chromium` (una vez) · `pnpm test:e2e` |
| Contratos | `apps/api` y raíz | `uv run python scripts/export_openapi.py` · `pnpm --filter web generate:api` · `git diff --exit-code` |
| Privacidad | raíz | `bash tools/privacy-guard.sh` |

Las pruebas `DB-01..DB-08` (`apps/api/tests/integration/`) necesitan `DATABASE_OWNER_URL` apuntando a una base de datos migrada y desechable. Sin la variable se omiten en local; en CI su ausencia es un error.

## 4. Pipeline (`.github/workflows/ci.yml`)

Se ejecuta en `pull_request` y `push` a `main`.

| Job | Contenido |
| :--- | :--- |
| `privacy` | `tools/privacy-guard.sh`: falla si se versionan exportaciones de salud (FIT/GPX/TCX), volcados de BD, `.env`, `.ai-bus`, sesiones de Garmin o valores con forma de credencial, o si los `.dockerignore`/`.gcloudignore` dejan de ser listas de permitidos |
| `api` | `ruff` (lint y formato), migración sobre `pgvector/pgvector:0.8.7-pg17`, `pytest` con cobertura de `app/domain` |
| `web` | `biome`, `tsc --noEmit`, `vitest`, `vite build` |
| `contracts` | Regenera `openapi.json` y el SDK; falla si hay divergencia |
| `compose` | `docker compose config` y `build`; levanta el *stack* en modo demo (`ENABLE_LIVE_COACH=false`) y ejecuta la suite E2E con Playwright (Chromium) |

## 5. Notas

* `tools/codegen` es un paquete aislado con TypeScript 6: `@hey-api/openapi-ts` necesita la API JavaScript del compilador, que TypeScript 7.0 no incluye. `apps/web` compila con TypeScript 7.
* En `DB-01`, `INSERT` sobre un perfil Demo falla con `42501`; `UPDATE` y `DELETE` afectan a `0` filas porque RLS las filtra antes de que actúe el *trigger*.
* La suite E2E (`apps/web/e2e/*.spec.ts`) usa las prescripciones y planes Demo que `compose` siembra desde `seed_demo_prescriptions.sql`: no descarga el modelo de *embeddings*, no llama a modelos ni necesita claves LLM. `@playwright/test` está fijado a una versión exacta, que determina la de Chromium. Con `ENABLE_LIVE_COACH=false` valida además que la demo pública no muestra selector Live ni entrada de claves BYOK.
* `E2E_BASE_URL` (por defecto `http://localhost:5173`) permite apuntar a otro puerto. Para no colisionar con un *stack* ya activo, usar otro proyecto (`docker compose -p web-e2e`) y un fichero *override* sin versionar que reemplace los puertos (`ports: !override`) y ajuste `CORS_ALLOWED_ORIGINS` y `VITE_API_BASE_URL`.

## 6. Pruebas de propiedades del dominio

`apps/api/tests/unit/domain/test_properties_*.py` usa Hypothesis (grupo `dev`) para comprobar invariantes del dominio puro con entradas generadas: objetivo, fecha de carrera, días disponibles, nivel, foco y volumen. Cubren la periodización (descarga cada 4.ª semana contando desde la carrera, *taper* de 1 o 2 semanas que termina en la semana de la carrera, ninguna semana sube más de +10 %, plazo corto como aviso y no como error), el plan de arranque (principiante sin días duros seguidos, solo días disponibles, sin texto libre, determinismo), la recolocación (solo a un día libre, disponible y sin veto, respetando el espaciado de días duros) y la decisión diaria (peor disposición nunca propone una sesión más dura).

El perfil `domain` (`conftest.py`) fija `derandomize=True`, `max_examples=200` y `deadline=None`: mismas entradas en cada ejecución, sin fallos por tiempo. Si una propiedad falla, se minimiza el contraejemplo, se corrige el dominio solo si es un error claro y se añade como ejemplo fijo (`@example`).
