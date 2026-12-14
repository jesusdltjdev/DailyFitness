# Guía de estudio del propietario — 00. Mapa del sistema

Objetivo de esta carpeta: que puedas explicar y defender cada pieza de DailyFitness en una entrevista. Cada afirmación apunta a un archivo real; si cambias el código, actualiza la frase. Las decisiones no se repiten aquí: se enlazan los [ADR](../core/adr/README.md). Para una vista de 10 minutos, lee antes el [recorrido de arquitectura](../core/00-RECORRIDO-DE-ARQUITECTURA.md).

## Orden de lectura

| Archivo | Capa |
| :--- | :--- |
| [01-dominio.md](01-dominio.md) | Motor de dominio puro (`apps/api/app/domain/`) |
| [02-api-stateless.md](02-api-stateless.md) | FastAPI y *endpoints* sin estado |
| [03-bd-rls-demo.md](03-bd-rls-demo.md) | PostgreSQL, RLS y Demo de solo lectura |
| [04-rag.md](04-rag.md) | RAG: HNSW + RRF, *embeddings* de 384 dimensiones, respaldo de citas |
| [05-coach-local-vs-nube.md](05-coach-local-vs-nube.md) | Coach con modelo local frente a proveedor en la nube |
| [06-telefono-y-cliente-generado.md](06-telefono-y-cliente-generado.md) | Costura de datos del teléfono y cliente generado |
| [07-ci-compose-e2e.md](07-ci-compose-e2e.md) | CI, `compose.yaml` y E2E |
| [08-despliegue.md](08-despliegue.md) | Despliegue en Vercel + Neon |
| [09-privacidad-ai-act.md](09-privacidad-ai-act.md) | Privacidad y Art. 50 del Reglamento de IA |
| [preguntas-entrevista.md](preguntas-entrevista.md) | 40 preguntas con respuesta |
| [ejercicios.md](ejercicios.md) | 10 ejercicios «rompe, predice, comprueba» |
| [glosario.md](glosario.md) | Siglas |

## El sistema en una página

```mermaid
flowchart LR
  subgraph Web["apps/web (React 19 + Vite)"]
    UI["Pantallas del teléfono<br/>src/mobile/"] --> Store["MockStoreContext.tsx"]
    Store --> Seam["PhoneDataSource<br/>(costura de datos)"]
    Seam --> ApiDS["apiDataSource.ts"]
    Seam -.->|"tests"| MockDS["mockDataSource.ts"]
    ApiDS --> Client["Cliente generado<br/>src/api/generated"]
  end
  Client -->|"HTTP JSON"| Main["app/main.py<br/>middleware + routers"]
  subgraph Api["apps/api (FastAPI)"]
    Main --> Routers["app/api/*.py"]
    Routers --> Schemas["app/schemas<br/>StrictModel extra=forbid"]
    Routers --> Domain["app/domain<br/>Python puro"]
    Routers --> Agent["app/agent<br/>grafo LangGraph"]
    Routers --> Db["app/db<br/>SQL con RLS"]
    Agent --> Domain
  end
  Db --> PG[("Neon PostgreSQL 17<br/>pgvector HNSW")]
  Agent --> PG
  OpenAPI["openapi.json"] -.->|"tools/codegen"| Client
```

Tres ideas sostienen todo:

1. **La lógica que decide está en Python puro** (`apps/api/app/domain/`): sin FastAPI, SQL ni LLM. Se prueba sin red ni base de datos.
2. **La demo no escribe**: los *endpoints* que usa el teléfono reciben todo lo que necesitan en el cuerpo y no tocan la base de datos ([ADR-011](../core/adr/ADR-011-maqueta-movil-conectada.md)); las filas Demo, además, son inmutables en SQL.
3. **En producción no hay LLM en las peticiones**: el Coach sirve *snapshots* generados antes con el modelo local ([ADR-005](../core/adr/ADR-005-demo-precomputed-local-llm-snapshots.md)).

## Ciclo de una petición: pulsar «Crear plan inicial»

El botón está en `apps/web/src/mobile/onboarding/OnboardingFlow.tsx` (texto «Crear plan inicial»).

```mermaid
sequenceDiagram
  autonumber
  participant U as Usuario
  participant OF as OnboardingFlow.tsx
  participant ST as MockStoreContext.tsx
  participant DS as apiDataSource.ts
  participant CL as Cliente generado (previewPlan)
  participant MW as app/main.py (middleware)
  participant R as app/api/plans.py
  participant D as app/domain/cold_start_plan.py
  U->>OF: pulsa «Crear plan inicial»
  OF->>ST: onComplete(payload) llama a completeOnboarding
  ST->>ST: START_ONBOARDING_PREVIEW (botón «Creando plan inicial…»)
  ST->>DS: previewColdStartPlan(payload)
  DS->>DS: mapOnboardingPayloadToRequest(payload, hoy)
  DS->>CL: previewPlan({ body })
  CL->>MW: POST /api/v1/plans/preview
  MW->>MW: CORS, tamaño máximo 64 KiB, cabeceras
  MW->>R: preview_plan(body: PlanPreviewRequest)
  Note over R: Pydantic valida el cuerpo, campos extra dan 422
  R->>D: build_cold_start_plan(respuestas, hoy, seguridad)
  D-->>R: ColdStartPlan (4 semanas + 7 días)
  R-->>CL: 200 PlanPreview (JSON)
  CL-->>DS: result.data
  DS->>DS: mapApiPlanPreviewToView(data, payload)
  DS-->>ST: PlanPreview (vista en español)
  ST->>ST: APPLY_ONBOARDING_PREVIEW
  ST-->>U: plan inicial y sesión del Día 1
```

Paso a paso, con el archivo de cada salto:

1. **Botón**: `OnboardingFlow` recibe `onComplete` desde `apps/web/src/mobile/PhoneScreenContent.tsx`, que llama a `completeOnboarding(payload)`. El *payload* solo contiene respuestas cerradas (sin texto libre).
2. **Estado**: `completeOnboarding` en `apps/web/src/mobile/MockStoreContext.tsx` marca el envío, guarda un `requestId` y llama a `dataSource.previewColdStartPlan`. Si llega una respuesta antigua (otro `requestId`), se descarta.
3. **Costura**: `apps/web/src/mobile/data/apiDataSource.ts` traduce las respuestas al contrato (`mapOnboardingPayloadToRequest` en `planPreviewMapper.ts`) con la fecha del navegador.
4. **Cliente**: `previewPlan` viene de `apps/web/src/api/generated/sdk.gen.ts`; `apps/web/src/api/client.ts` fija la URL base con `VITE_API_BASE_URL`.
5. **Middleware**: `apps/api/app/main.py` aplica CORS, rechaza cuerpos de más de 64 KiB (`413 REQUEST_TOO_LARGE`), añade `Cache-Control` y cabeceras de seguridad.
6. **Contrato**: `PlanPreviewRequest` (`apps/api/app/schemas/plan_preview.py`) hereda de `StrictModel` (`apps/api/app/schemas/base.py`): un campo desconocido da `422`.
7. **Router**: `preview_plan` en `apps/api/app/api/plans.py` convierte los *flags* de seguridad con `decision_for_flags` y llama al dominio. Un `ValueError` del dominio se traduce a `422 INVALID_PLAN_ANSWERS`.
8. **Dominio**: `build_cold_start_plan` en `apps/api/app/domain/cold_start_plan.py` calcula 4 semanas (bloques contados hacia atrás desde la fecha de carrera, `periodization.py`) y detalla 7 días. Es determinista: mismas respuestas, mismo plan (`tests/unit/test_cu07_cold_start_plan.py::test_same_answers_give_the_same_plan`).
9. **Vuelta**: el router transforma el resultado en `PlanPreview`; ninguna fila se escribe (`tests/integration/test_cu07_plans_preview.py::test_valid_answers_give_a_plan_and_write_nothing`).
10. **Vista**: `mapApiPlanPreviewToView` pasa códigos (`easy_run`, `Z2`…) a textos en español; un `422` o un fallo de red se muestran con un mensaje honesto y el botón «Reintentar» (E2E: `apps/web/e2e/phone-main-flow.spec.ts`, prueba «API-down state on plan preview (503)…»).

Los otros pasos del teléfono siguen el mismo patrón: `POST /api/v1/plans/advance` (CU-08), `/plans/replace-missed` (CU-10), `/daily/decision` (CU-09) y `/nutrition/recalculate` (CU-05). Las lecturas Demo (`GET /api/v1/users/{user_id}/dashboard`, `/prescription`) sí leen PostgreSQL, siempre a través de RLS.
