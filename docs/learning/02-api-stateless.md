# 02. API y *endpoints* sin estado

Carpeta: `apps/api/app/` (FastAPI + Pydantic v2, Python 3.14). Decisiones: [ADR-002](../core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md), [ADR-006](../core/adr/ADR-006-public-api-traffic-protection.md), [ADR-011](../core/adr/ADR-011-maqueta-movil-conectada.md).

## Qué hace

- `app/main.py` crea la app (`create_app`), registra los *routers* de `app/api/` y cuatro capas de *middleware*: CORS, límite de cuerpo de 64 KiB (`413`), `Cache-Control` (`app/caching.py`) y cabeceras de seguridad (CSP `default-src 'none'`, `X-Frame-Options: DENY`…).
- `app/schemas/` define cada contrato HTTP. Todos heredan de `StrictModel` (`app/schemas/base.py`, `extra="forbid"`): un campo inesperado es un `422`. Así se cumple `RF-05` (sin texto libre).
- Los *routers* son finos: validan, llaman al dominio o a `app/db`/`app/services`, y traducen el resultado al contrato.

Dos familias de *endpoints*:

| Familia | Ejemplos | Base de datos |
| :--- | :--- | :--- |
| **Sin estado** (lo que calcula el teléfono) | `POST /api/v1/plans/preview`, `/plans/advance`, `/plans/replace-missed` (`app/api/plans.py`), `POST /api/v1/daily/decision` (`app/api/daily.py`), `POST /api/v1/nutrition/recalculate` (`app/api/nutrition.py`) | No la tocan: todo llega en el cuerpo |
| **Lecturas Demo** | `GET /api/v1/users`, `/users/{user_id}/dashboard` (`app/api/users.py`), `/users/{user_id}/prescription` (`app/api/coach.py`) | Leen con RLS (ver [03](03-bd-rls-demo.md)) |

El docstring de `app/api/plans.py` lo dice literalmente: «all stateless (no profile, no database, no LLM)».

## Por qué así

- **Una demo pública no puede tener estado compartido**: si un visitante avanzara la semana, el siguiente vería su plan. Sin estado, cada navegador guarda sus respuestas ([ADR-011](../core/adr/ADR-011-maqueta-movil-conectada.md)).
- **Escala y coste**: una función sin estado no necesita conexión a Neon, así que la base de datos puede seguir suspendida.
- **Contrato estricto**: `extra="forbid"` cierra la puerta a *prompt injection* por campos libres y a errores silenciosos de nombres.
- **`/docs` oculto en producción**: `openapi_url` solo existe con `APP_ENV=local` (`create_app`).

## Qué se rompe si lo quitas

- Sin `extra="forbid"` se aceptarían campos desconocidos: fallan `tests/unit/test_app.py::test_contracts_reject_unknown_fields` y los tests de esquema de CU-07 y CU-08 (lo comprobarás en el [ejercicio 3](ejercicios.md)).
- Si un *endpoint* de la demo escribiera, fallaría `tests/integration/test_cu08_plans_advance.py::test_valid_inputs_answer_and_write_nothing` (y su equivalente de CU-07).
- Sin el límite de cuerpo, Vercel aceptaría hasta 4,5 MB por petición (comentario de `MAX_BODY_BYTES`).
- Sin `app/caching.py`, cada visita a la demo despertaría Neon; ver `tests/unit/test_cache_control.py`.

## Cómo probarlo

```bash
cd apps/api
uv run pytest tests/unit/test_app.py tests/unit/test_cache_control.py -q
uv run pytest tests/integration/test_cu07_plans_preview.py -q   # necesita Postgres (scripts/dev/worker-db.*)
uv run uvicorn app.main:app --reload                            # y abre http://localhost:8000/docs con APP_ENV=local
```

Cómo preparar Postgres para los tests de integración: [doc 07 §2](../infra/07-TESTING_AND_CI.md).
