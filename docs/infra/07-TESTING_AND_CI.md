# 07 — Estrategia de Testing y CI

- **Estado:** Vigente
- **Versión:** 1.2
- **Última revisión:** 2026-12-18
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
| E2E | `apps/web` | `E2E_BASE_URL=http://localhost:<web>`; API con `ENABLE_LIVE_COACH=false` | `pnpm test:e2e` |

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
| `privacy` | `tools/privacy-guard.sh`: falla si se versionan exportaciones de salud (FIT/GPX/TCX), volcados de BD, `.env`, `.ai-bus`, sesiones de Garmin o valores con forma de credencial, o si los `.dockerignore`/`.vercelignore` dejan de ser listas de permitidos |
| `docs` | `tools/check-doc-links.mjs` (ver §5.1): enlaces, *anchors* y rutas citadas en la documentación; informativo, no está en los checks requeridos |
| `api` | `ruff` (lint y formato), migración sobre `pgvector/pgvector:0.8.7-pg17`, `pytest` con cobertura de `app/domain` |
| `web` | `biome`, `tsc --noEmit`, `vitest`, `vite build` y `pnpm size` (tamaño del *bundle*) |
| `contracts` | Regenera `openapi.json` y el SDK; falla si hay divergencia |
| `compose` | `docker compose config` y `build`; levanta el *stack* en modo demo (`ENABLE_LIVE_COACH=false`) y ejecuta la suite E2E con Playwright (Chromium) |

En un PR que solo cambia documentación (`docs/**`, `knowledge/**` y `*.md`, filtro `dorny/paths-filter` de `ci.yml`), `api`, `web` y `compose` se ejecutan y dan éxito, pero se saltan sus pasos pesados; `privacy`, `contracts` y `docs` corren completos. En `main` siempre se ejecuta todo.

## 5. Notas

### 5.0 Presupuesto de la demo en vivo en las pruebas

El presupuesto de la demo en vivo cuenta **llamadas al proveedor**, no ejecuciones: cada ejecución reserva hasta `LIVE_MAX_CALLS` (4). Al configurar una prueba o un despliegue, `LIVE_DAILY_BUDGET_PER_IP` debe ser ≥ 4 (en producción 12, y 90 el global) o todas las ejecuciones caen al *snapshot* con `budget_ip`. Detalle y lecciones de despliegue en [`12-DEPLOYMENT_SECURITY_AUDIT.md`](12-DEPLOYMENT_SECURITY_AUDIT.md).

### 5.1 Integridad de la documentación (`tools/check-doc-links.mjs`)

Script de Node sin dependencias (`node tools/check-doc-links.mjs`, menos de 1 s) que recorre los `*.md` versionados y comprueba: (a) que los enlaces e imágenes relativos apunten a ficheros existentes; (b) que los `#anchors` coincidan con los *slugs* de los encabezados al estilo GitHub (minúsculas, tildes conservadas, sin signos de puntuación); (c) que las rutas del repositorio citadas en código en línea (`apps/…`, `docs/…`, `tools/…`, `scripts/…`, `db/…`) existan. Los registros append-only de `docs/history/` quedan fuera de (c) porque citan ficheros ya retirados; las excepciones puntuales están en `IGNORED_CODE_PATHS`. Los enlaces `http(s)` se ignoran salvo con `--external` (HEAD con reintentos; uso manual, nunca en CI). Pruebas: `node --test tools/check-doc-links.test.mjs`. El *job* `docs` de `ci.yml` lo ejecuta, pero no figura entre los checks requeridos de `main`.

* `tools/codegen` es un paquete aislado con TypeScript 6: `@hey-api/openapi-ts` necesita la API JavaScript del compilador, que TypeScript 7.0 no incluye. `apps/web` compila con TypeScript 7.
* En `DB-01`, `INSERT` sobre un perfil Demo falla con `42501`; `UPDATE` y `DELETE` afectan a `0` filas porque RLS las filtra antes de que actúe el *trigger*.
* La suite E2E (`apps/web/e2e/*.spec.ts`) usa las prescripciones y planes Demo que `compose` siembra desde `seed_demo_prescriptions.sql`: no descarga el modelo de *embeddings*, no llama a modelos ni necesita claves LLM. `@playwright/test` está fijado a una versión exacta, que determina la de Chromium.
* `E2E_BASE_URL` (por defecto `http://localhost:5173`) permite apuntar a otro puerto. Para no colisionar con un *stack* ya activo, usar otro proyecto (`docker compose -p web-e2e`) y un fichero *override* sin versionar que reemplace los puertos (`ports: !override`) y ajuste `CORS_ALLOWED_ORIGINS` y `VITE_API_BASE_URL`.

## 6. Pruebas de propiedades del dominio

`apps/api/tests/unit/domain/test_properties_*.py` usa Hypothesis (grupo `dev`) para comprobar invariantes del dominio puro con entradas generadas: objetivo, fecha de carrera, días disponibles, nivel, foco y volumen. Cubren la periodización (descarga cada 4.ª semana contando desde la carrera, *taper* de 1 o 2 semanas que termina en la semana de la carrera, ninguna semana sube más de +10 %, plazo corto como aviso y no como error), el plan de arranque (principiante sin días duros seguidos, solo días disponibles, sin texto libre, determinismo), la recolocación (solo a un día libre, disponible y sin veto, respetando el espaciado de días duros) y la decisión diaria (peor disposición nunca propone una sesión más dura).

El perfil `domain` (`conftest.py`) fija `derandomize=True`, `max_examples=200` y `deadline=None`: mismas entradas en cada ejecución, sin fallos por tiempo. Si una propiedad falla, se minimiza el contraejemplo, se corrige el dominio solo si es un error claro y se añade como ejemplo fijo (`@example`).

## 7. Endurecimiento de la cadena de suministro

Todos los *workflows* (`ci.yml`, `codeql.yml`, `deploy.yml`, `dependency-review.yml`, `release.yml`, `security.yml`, `synthetic-monitoring.yml`) comparten estas reglas:

* **Acciones de terceros fijadas por SHA** de *commit* completo con la versión en un comentario (`# vX.Y.Z`); Dependabot (`github-actions`) las actualiza.
* **Imágenes y herramientas fijadas** (auditoría de seguridad A-10, 2026-12-18): `pgvector/pgvector:0.8.7-pg17@sha256:…` en `compose.yaml`, `scripts/dev/worker-db.compose.yaml` y el servicio `db` del *job* `api` (Dependabot `docker-compose` actualiza `compose.yaml`; los otros dos se cambian a mano con el mismo *digest*), y el CLI de Vercel de `deploy.yml` en versión exacta (`vercel@68.7.0`, `--ignore-scripts`). **Sin *lockfile* a propósito:** en el *runner* de Linux npm solo instala `vercel` y `@vercel/vc-native-linux-x64`, ambos fijados por el propio CLI y sin dependencias; un *lockfile* no fijaría nada más y listaría unos 360 paquetes opcionales de otras plataformas (uno fija `tar` 7.5.11, con avisos abiertos) que darían alertas imposibles de corregir. Al subir de versión se cambia el número en `deploy.yml`.
* **Mínimo privilegio:** `permissions: contents: read` por defecto; los permisos de escritura (`contents: write` en `release`, `security-events: write` en CodeQL y Scorecard) se declaran solo en el *job* que los necesita.
* **`concurrency`** con `cancel-in-progress` en *pull requests*; nunca en `release` ni `deploy`.
* **`timeout-minutes`** en cada *job*.

### 7.1 Dependabot (`.github/dependabot.yml`)

Ecosistemas `uv` (`apps/api`), `npm` (raíz), `github-actions`, `docker` (`apps/api`, `apps/web`) y `docker-compose` (raíz), cada uno con un solo grupo semanal (lunes, 05:00 Europe/Madrid) de actualizaciones *minor* y *patch* y un máximo de 2–3 PR abiertos. Las *major* llegan como PR individuales.

### 7.2 Workflow `security.yml` (informativo, no requerido)

No añade comprobaciones obligatorias: los cinco *checks* requeridos de la regla de `main` siguen siendo `api`, `web`, `contracts`, `compose` y `privacy`.

| Job | Qué demuestra | Qué **no** demuestra |
| :--- | :--- | :--- |
| `pip-audit` | Ninguna dependencia Python de producción de `uv.lock` tiene un aviso conocido en la base de datos de PyPA en ese momento | Que el código propio sea seguro, ni vulnerabilidades sin aviso publicado; las dependencias de desarrollo quedan fuera |
| `pnpm-audit` | Lo mismo para `pnpm audit --prod` sobre `pnpm-lock.yaml` | Alcanzabilidad: un aviso puede afectar a código que no se ejecuta |
| `scorecard` | Puntuación OpenSSF Scorecard (SARIF en *Code scanning*) en `main` y cada lunes | Que el repositorio sea seguro: mide prácticas, y algunas pruebas (p. ej. revisión de código) no aplican a un proyecto de una sola persona |

Los dos auditores solo informan: avisan con `::warning::` y escriben el resultado en el resumen del *job*, sin fallar el PR. En `pull_request` solo se lanzan si cambian ficheros de dependencias.

### 7.3 SBOM en las *releases*

`release.yml` genera dos SBOM CycloneDX y los adjunta al publicar la *release*: `dailyfitness-api.cdx.json` (`uv export --format cyclonedx1.5` sobre `uv.lock`, sin dependencias de desarrollo) y `dailyfitness-web.cdx.json` (`cdxgen` sobre `pnpm-lock.yaml`, solo dependencias de producción). Demuestran qué versiones se resolvieron en esa etiqueta; no son una firma ni una atestación de procedencia.

### 7.4 Qué demuestra cada *job* de `ci.yml` y qué no

| Job | Demuestra | No demuestra |
| :--- | :--- | :--- |
| `privacy` | Ausencia de ficheros prohibidos y de patrones con forma de credencial | Que no haya datos personales en texto libre |
| `api` | Lint, formato, migraciones sobre PostgreSQL 17 y ≥ 90 % de cobertura en `app/domain` | Cobertura fuera de `app/domain` ni rendimiento |
| `web` | Estilo, tipos, pruebas unitarias y compilación | Comportamiento en navegador real |
| `contracts` | `openapi.json` y el SDK generado coinciden con la API | Que la API cumpla el contrato en todos los casos |
| `compose` | El *stack* arranca en modo demo y la suite E2E pasa | Despliegue en Vercel/Neon ni el modo Live |
