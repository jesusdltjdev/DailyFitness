# 10 ejercicios: rompe, predice, comprueba

Método: haz el cambio, **escribe tu predicción** (qué test falla y por qué) antes de ejecutar, ejecuta y compara. Al terminar, deshaz con `git checkout -- <archivo>`. Ninguno necesita base de datos ni red. Los comandos se ejecutan desde la raíz del repositorio; los resultados esperados se comprobaron el 2026-12-14 sobre `ff89dc2`.

Preparación, una vez: `cd apps/api && uv sync --locked` y `pnpm install --frozen-lockfile` en la raíz.

## 1. Quitar el intento de reparación del Coach

- **Cambio**: en `apps/api/app/agent/coach.py`, `MAX_ATTEMPTS = 2` → `MAX_ATTEMPTS = 1`.
- **Comando**: `cd apps/api && uv run pytest tests/unit/test_coach_agent.py -q`
- **Esperado**: 3 fallos: `test_rejected_draft_gets_one_repair_with_the_violations`, `test_two_unsafe_drafts_fall_back_to_the_deterministic_plan` y `test_a_mislabelled_plan_is_repaired_to_maintain_plan`.
- **Lección**: el flujo borrador → reparación → *fallback* está fijado por tests; ver [05](05-coach-local-vs-nube.md).

## 2. Ensuciar el dominio

- **Cambio**: añade `import fastapi` como primera línea de `apps/api/app/domain/numeric.py`.
- **Comando**: `cd apps/api && uv run pytest tests/unit/domain/test_guardrails_and_purity.py -q`
- **Esperado**: falla `test_domain_imports_only_pure_modules`.
- **Lección**: la pureza del dominio la vigila un test de AST, no la buena voluntad. Pregunta extra: ¿fallaría con `from app.db import session`? (No: `app` está permitido entero.)

## 3. Aceptar campos desconocidos

- **Cambio**: en `apps/api/app/schemas/base.py`, `extra="forbid"` → `extra="ignore"`.
- **Comando**: `cd apps/api && uv run pytest tests/unit -q`
- **Esperado**: fallan, entre otros, `tests/unit/test_app.py::test_contracts_reject_unknown_fields` y los casos `extra_forbidden` de `test_cu07_plans_preview_schema.py` y `test_cu08_plans_advance_schema.py`.
- **Lección**: `RF-05` (sin texto libre) se apoya en una sola línea; ver [02](02-api-stateless.md).

## 4. Relajar el veto de intensidad

- **Cambio**: en `apps/api/app/domain/safety_guardrails.py`, `SafetyFlag.VETO_Z4_Z5: _Limit("Z1", 3)` → `_Limit("Z2", 3)`.
- **Comando**: `cd apps/api && uv run pytest tests/unit/domain/test_guardrails_and_purity.py -q`
- **Esperado**: fallan los casos de `test_each_veto_trigger_alone_caps_at_z1`.
- **Lección**: los límites de seguridad son datos con tests; cambiarlos exige una decisión explícita.

## 5. Cachear errores en el CDN

- **Cambio**: en `apps/api/app/caching.py`, la línea `and status == 200` → `and status >= 200`.
- **Comando**: `cd apps/api && uv run pytest tests/unit/test_cache_control.py -q`
- **Esperado**: fallan los casos de `test_only_a_200_is_cached` (204, 307, 403, 404…).
- **Lección**: cachear un `404` o un `503` durante 5 minutos dejaría la demo rota para todos; ver [08](08-despliegue.md).

## 6. Encender el Coach en vivo en producción

- **Cambio**: en `apps/api/app/config.py`, dentro de `live_coach_enabled`, `return self.app_env == "local"` → `return True`.
- **Comando**: `cd apps/api && uv run pytest tests/unit/test_live_coach_flag.py -q`
- **Esperado**: fallan `test_live_is_off_by_default_outside_local[production-None-False]` y `test_disabled_live_prescribe_is_refused_before_anything_runs`.
- **Lección**: producción no llama a un LLM salvo que se active a propósito ([ADR-005](../core/adr/ADR-005-demo-precomputed-local-llm-snapshots.md)).

## 7. Cambiar el tope de evidencia

- **Cambio**: en `apps/api/app/agent/retriever.py`, `MAX_CHUNKS = 8` → `MAX_CHUNKS = 12`.
- **Comando**: `cd apps/api && uv run pytest tests/unit/test_coach_agent.py -k retrieval -q`
- **Esperado**: falla `test_retrieval_is_capped` (el test genera 10 fragmentos; con tope 12 devuelve 10, no 12).
- **Lección**: lee el test para entender qué fija: aquí, que el corte se aplica de verdad.

## 8. Confundir un `422` con un fallo de red en el teléfono

- **Cambio**: en `apps/web/src/mobile/data/apiDataSource.ts`, dentro de `previewColdStartPlan`, `status === 422` → `status === 400`.
- **Comando**: `cd apps/web && pnpm vitest run src/mobile/__tests__/PhoneDataSource.test.tsx`
- **Esperado**: 1 fallo: «throws an honest Spanish PlanPreviewApiError on network failure, 503, and 422».
- **Lección**: el usuario debe ver un mensaje distinto si su respuesta es inválida o si la API no responde; ver [06](06-telefono-y-cliente-generado.md).

## 9. Provocar *contract drift*

- **Cambio**: en `apps/api/app/schemas/plan_preview.py`, añade `rest_week: bool = False` al final de `PlanPreviewFlags`.
- **Comando** (raíz): `(cd apps/api && uv run python scripts/export_openapi.py) && pnpm --filter web generate:api && git diff --stat`
- **Esperado**: además de tu cambio, se modifican `openapi.json` y `apps/web/src/api/generated/types.gen.ts`. En CI, el *job* `contracts` fallaría si no los incluyes en el *commit*.
- **Deshacer**: `git checkout -- apps/api/app/schemas/plan_preview.py openapi.json apps/web/src/api/generated`.

## 10. Intentar publicar un archivo de salud

- **Cambio** (raíz): `touch prueba.fit && git add -f prueba.fit` (archivo vacío e inventado).
- **Comando**: `bash tools/privacy-guard.sh; echo $?`
- **Esperado**: `privacy-guard: tracked file not allowed: prueba.fit` y código de salida `1`.
- **Deshacer**: `git rm --cached prueba.fit && rm prueba.fit`. Nunca hagas *commit* de él.
- **Lección**: el *job* `privacy` revisa archivos versionados, no el disco; ver [09](09-privacidad-ai-act.md).

## Reto opcional con base de datos

Con Postgres preparado ([doc 07 §2](../infra/07-TESTING_AND_CI.md)), borra la línea `ALTER TABLE users FORCE ROW LEVEL SECURITY;` en una base de pruebas recién creada y ejecuta `uv run pytest tests/integration/test_db_schema_rls.py -q`. Predice primero qué test cambia de resultado y por qué depende del rol con el que se conecta el test. Este no se ha comprobado al escribir la guía: anota lo que veas.
