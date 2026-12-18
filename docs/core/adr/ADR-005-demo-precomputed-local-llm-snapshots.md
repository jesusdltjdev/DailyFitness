# ADR-005: Demo servida desde snapshots precalculados con modelo local (`qwen3.5-9b-coach`), sin LLM en tiempo de petición

- **Estado:** Aceptado, enmendado por `ADR-013`, `ADR-014` y `ADR-015` (enmienda `RF-09` para la demo pública; nota 2026-12-18)
- **Fecha:** 2026-12-07
- **Responsable:** `jesusdltjdev`
- **Referencias:** PR #14, PR #30 (`feat: public demo without BYOK/Live, local Live on Ollama`), PR #51, PR #66, PR #108, `docs/backend/08-RAG_ARCHITECTURE_EVAL.md`, `docs/core/02-REQUIREMENTS_AND_USE_CASES.md`, `docs/core/10-STRUCTURED_TRAINING_PLAN.md`.

## Contexto

El planteamiento inicial (`ADR-002`, `RF-09`) permitía que un evaluador activara el Coach en vivo desde la demo pública aportando su propia clave de IA (BYOK). Sin embargo, los evaluadores no van a introducir credenciales personales para revisar un portafolio, y abrir llamadas a un LLM en una demo pública sin autenticación expondría un coste incontrolado y mayor latencia. A la vez, la demo pública debe mostrar prescripciones diarias y planes de 4 semanas reales producidos por el grafo LangGraph, el *retriever* híbrido y los *guardrails* de salida.

## Decisión

Servir las prescripciones diarias y los planes de 4 semanas de los tres perfiles Demo (`demo-optimo`, `demo-fatiga`, `demo-doble`) desde ***snapshots* precalculados** en `apps/api/db/seed_demo_prescriptions.sql`, sin invocar ningún LLM en tiempo de petición en producción:

- Los *snapshots* se generan en local con `apps/api/scripts/generate_demo_snapshots.py` contra el modelo local **`qwen3.5-9b-coach`** en **Ollama** (sin modo de razonamiento y *timeout* de 120 s), atravesando el pipeline RAG real y los *guardrails* deterministas.
- En producción (`ENABLE_LIVE_COACH=false` por defecto), `POST /api/v1/users/{user_id}/coach/prescribe` y `POST /api/v1/users/{user_id}/training-plan/generate` responden `403 LIVE_COACH_DISABLED`, y `apps/web` oculta el conmutador *Live* y el modal BYOK salvo que `VITE_ENABLE_LIVE_COACH=true` (solo entorno local).
- En entorno local (`compose.yaml`), el modo *Live* sigue activo contra Ollama para desarrollo, pruebas y regeneración de *snapshots*.

## Alternativas

| Alternativa | Motivo de descarte |
| :--- | :--- |
| **Mantener BYOK público en la demo** | Barrera alta para evaluadores; la mayoría no introduce una clave de API en una web externa. |
| **Custodiar una clave cloud en el servidor para la demo** | Riesgo de abuso económico sin cuentas de usuario y contrario a la regla de cero claves de IA en el servidor de `ADR-002`. |
| **Servir únicamente el *fallback* determinista en la demo** | Ocultaría la salida real del grafo RAG y las explicaciones fundamentadas con citas del corpus. |

## Consecuencias

- **Positivas:** cero coste de inferencia en la demo pública, cero claves de IA en Vercel, latencia baja y determinismo reproducible para evaluación y pruebas E2E.
- **Compromisos:** cualquier cambio en los datos Demo, el contrato del plan (`RF-14`) o los *prompts* exige regenerar `seed_demo_prescriptions.sql` en local con Ollama y resembrar Neon antes de publicar; además, las métricas de `eval-rag` con proveedor cloud real siguen pendientes de verificación (`doc 08`).

## Actualización 2026-12-18

- Las rutas reales son `POST /api/v1/coach/prescribe` y `POST /api/v1/training-plan/generate` (las de §Decisión con `/users/{user_id}/` no existen en `openapi.json`).
- Desde `v0.5.0` la web no tiene conmutador *Live* ni modal BYOK, y `VITE_ENABLE_LIVE_COACH` ya no existe; el modo BYOK solo se usa por API en local.
- Hay 4 perfiles Demo: se añadió `demo-inicio` (principiante, 5K).
- La demo pública puede generar en vivo con Groq mediante `POST /api/v1/coach/prescribe-demo` (`ADR-013`, `ADR-014`, `ADR-015`). El *snapshot* sigue siendo el valor por defecto (con `ENABLE_LIVE_DEMO` apagado) y el respaldo ante cualquier negativa; por eso esta decisión sigue aceptada y solo cambia la cláusula «sin LLM en tiempo de petición».
