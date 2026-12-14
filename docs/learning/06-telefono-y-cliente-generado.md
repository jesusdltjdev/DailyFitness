# 06. Costura de datos del teléfono y cliente generado

Archivos: `apps/web/src/mobile/` (pantallas y estado), `apps/web/src/mobile/data/` (costura), `apps/web/src/api/` (cliente), `tools/codegen/`, `openapi.json`. Decisión: [ADR-011](../core/adr/ADR-011-maqueta-movil-conectada.md). Especificación visual: [doc 06](../frontend/06-COMPONENT_SPECS.md).

## Qué hace

**La costura** es la interfaz `PhoneDataSource` (`apps/web/src/mobile/data/PhoneDataSource.ts`). Las pantallas no llaman a la API: usan el *store* (`MockStoreContext.tsx`), y el *store* usa un `PhoneDataSource`. Hay dos implementaciones:

| Implementación | Archivo | Uso |
| :--- | :--- | :--- |
| `apiDataSource` | `data/apiDataSource.ts` | Por defecto en la app (`ShowcaseShell.tsx`, `dataSource = apiDataSource`) |
| `mockDataSource` | `data/mockDataSource.ts` | Valor por defecto del *store* en tests; `apiDataSource` también le delega lo que aún no tiene *endpoint* (`getScenarioProfile`, `getTodayBriefing`) |

Cada método de `apiDataSource` sigue el mismo patrón: *mapper* de vista a contrato → llamada del cliente generado → error de red o `422` a un error tipado con mensaje en español (`PlanPreviewApiError`, `DailyDecisionApiError`…) → *mapper* de contrato a vista. Los *mappers* están en `data/*Mapper.ts`.

**El cliente generado**:

1. FastAPI exporta su esquema con `apps/api/scripts/export_openapi.py` a `openapi.json` (raíz del repo).
2. `pnpm --filter web generate:api` ejecuta `@hey-api/openapi-ts` desde `tools/codegen/` y escribe `apps/web/src/api/generated/` (`sdk.gen.ts`, `types.gen.ts`).
3. `apps/web/src/api/client.ts` fija la URL base con `VITE_API_BASE_URL` (o `http://localhost:8000`) y reexporta funciones y tipos.

`tools/codegen` es un paquete aparte porque `openapi-ts` necesita la API del compilador de TypeScript, que TS 7 no trae (comentario en `tools/codegen/openapi-ts.config.ts`).

## Por qué así

- **Nunca se escriben a mano los contratos HTTP** (regla de `AGENTS.md` §2): si la API cambia un campo, el compilador de TypeScript lo detecta.
- **La costura permite probar pantallas sin red** y conectar la API pantalla a pantalla, sin reescribir la UI.
- **Respuestas viejas descartadas**: `completeOnboarding` y `updateTrainingConfig` guardan un `requestId` y descartan respuestas que llegan tarde.
- **Errores honestos**: si la API falla, no se inventa un plan; se muestra el error y «Reintentar».

## Qué se rompe si lo quitas

| Si quitas o cambias… | Falla |
| :--- | :--- |
| La distinción `422` / red en `apiDataSource` | `src/mobile/__tests__/PhoneDataSource.test.tsx`, «throws an honest Spanish PlanPreviewApiError…» ([ejercicio 8](ejercicios.md)) |
| Un campo del contrato sin regenerar el cliente | *Job* `contracts` de CI ([ejercicio 9](ejercicios.md)) |
| El manejo del `503` en la vista | `apps/web/e2e/phone-main-flow.spec.ts`, «API-down state on plan preview (503)…» |

## Cómo probarlo

```bash
cd apps/web
pnpm vitest run src/mobile/__tests__/PhoneDataSource.test.tsx
pnpm tsc --noEmit
# contrato al día (desde la raíz del repo):
(cd apps/api && uv run python scripts/export_openapi.py) && pnpm --filter web generate:api && git diff --exit-code
```
