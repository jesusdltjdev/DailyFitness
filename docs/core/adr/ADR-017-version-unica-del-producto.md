# ADR-017: Versión única del producto

| Campo | Valor |
| :--- | :--- |
| **Estado** | Propuesta (parcialmente aplicada) |
| **Fecha** | 2026-12-15 |
| **Responsable** | `jesusdltjdev` |
| **Relación** | `ADR-009` |
| **Referencias** | PR #269, #291; `apps/api/pyproject.toml`, `apps/api/app/main.py` (`version=`), `apps/web/package.json`, `openapi.json`, `apps/api/uv.lock` |

## 1. Contexto

API, web y contrato tenían versiones que divergían (`0.5.0`, `0.5.1`). Una demo con un número distinto en cada sitio resta credibilidad.

## 2. Decisión

Un solo número de versión (hoy `0.6.1`) que se cambia a la vez en: `apps/api/pyproject.toml`, `apps/api/uv.lock`, `apps/api/app/main.py`, `apps/web/package.json` y `openapi.json`. La versión de `openapi.json` es la que declara FastAPI, así que el *check* `contracts` (exportar y `git diff --exit-code`) detecta una discrepancia entre `main.py` y el contrato. El `CHANGELOG.md` se genera de *Conventional Commits* con `scripts/release/changelog.py`. La etiqueta y la *release* las crea el propietario.

## 3. Consecuencias

- Un cambio de versión toca cinco archivos en una sola PR.
- **Sin verificar / pendiente:** no existe una comprobación automática de que `package.json` y `pyproject.toml` coincidan; hoy solo lo garantiza la costumbre y el *check* de contrato para la pareja `main.py`/`openapi.json`. Por eso el estado es «Propuesta»: falta el *check* que la cierre.

**Actualización 2026-12-18:** versión actual `0.6.4` (§2 dice `0.6.1`); sigue sin *check* automático.
