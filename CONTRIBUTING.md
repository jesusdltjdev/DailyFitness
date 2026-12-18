# Guía de contribución

Gracias por el interés en **DailyFitness**. Este repositorio sigue reglas estrictas de calidad, seguridad y trazabilidad descritas en [`AGENTS.md`](AGENTS.md) y [`docs/MASTER_INDEX.md`](docs/MASTER_INDEX.md).

> **Licencia:** proyecto propietario, todos los derechos reservados ([`LICENSE`](LICENSE)). No se aceptan contribuciones externas sin un acuerdo previo por escrito.

## Inicio rápido

Para solo probarla basta `docker compose up --build` (ver [README](README.md#arranque-local)); estos scripts son para desarrollar. Un solo comando levanta la base de datos (Docker), la API y la web con valores locales por defecto:

```bash
# Linux / macOS
scripts/dev/doctor.sh && scripts/dev/up.sh

# Windows (PowerShell)
powershell -ExecutionPolicy Bypass -File scripts/dev/doctor.ps1
powershell -ExecutionPolicy Bypass -File scripts/dev/up.ps1
```

* **`doctor`** comprueba Python 3.14 (vía `uv`), `uv`, Node 22+, `pnpm`, que Docker esté en marcha y que los puertos estén libres, e imprime la solución exacta de cada fallo.
* **`up`** ejecuta `doctor`, arranca Postgres con `compose.yaml`, aplica las migraciones, instala dependencias si faltan y lanza la API y la web. Al terminar muestra las URL (web `http://localhost:5173`, API `http://localhost:8000`, documentación `/docs`).
* **Puertos:** cámbialos con `DB_PORT`, `API_PORT` y `WEB_PORT` (por ejemplo `API_PORT=8001 scripts/dev/up.sh`).
* **Parar:** `Ctrl+C` detiene la API y la web; la base de datos sigue activa hasta `docker compose down`.
* Solo se usan datos sintéticos y credenciales locales sin valor; nunca escribas claves reales en estos scripts.

## Ramas y *commits*

* **Sin *push* directo a `main`:** trabaja siempre en ramas cortas de corte vertical (por ejemplo `feat/cu-02-domain-math`, `fix/web-a11y`, `docs/readme-update`).
* **Conventional Commits (en inglés):** `feat(api):`, `fix(web):`, `test(cu-03):`, `docs(adr):`, `chore(deps):`, `ci:`.
* **Idiomas:** código, pruebas, ramas, *commits* y *pull requests* en inglés; documentación (`docs/`, `README.md`) y textos de la interfaz en español (`es-ES`).

## Definition of Done

Antes de abrir una *pull request*, ejecuta en local las comprobaciones aplicables a tu cambio:

```bash
# Back-end (desde apps/api)
uv run ruff check . && uv run ruff format --check . && uv run pytest --cov=app/domain --cov-fail-under=90

# Front-end (desde apps/web)
pnpm biome check . && pnpm tsc --noEmit && pnpm vitest run && pnpm build

# Contrato OpenAPI (si cambia algún esquema de FastAPI, desde la raíz)
(cd apps/api && uv run python scripts/export_openapi.py)
pnpm --filter web generate:api
git diff --exit-code

# Guarda de privacidad (desde la raíz)
bash tools/privacy-guard.sh

# Enlaces, anchors y rutas de la documentación (desde la raíz)
node tools/check-doc-links.mjs
```

## Pull Requests y CI

* Abre la PR usando la plantilla [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md) y enlaza los identificadores de caso de uso o requisito (`CU-`, `RF-`, `RNF-`) cuando aplique.
* Respeta las reglas fijas del proyecto: sin campos de texto libre (`extra="forbid"`), sin secretos ni claves BYOK persistidas, perfiles Demo de solo lectura y sin SQL destructivo.
* La rama `main` exige que pasen las cinco comprobaciones obligatorias de CI (`api`, `web`, `contracts`, `compose`, `privacy`), además del análisis estático de CodeQL.
* Para problemas de seguridad, no abras un *issue* ni una PR pública: sigue [`SECURITY.md`](SECURITY.md).
* La convivencia en el repositorio se rige por el [código de conducta](CODE_OF_CONDUCT.md).
