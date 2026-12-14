# 05. Coach: modelo local frente a proveedor en la nube

Archivos: `apps/api/app/agent/` (`graph.py`, `coach.py`, `llm.py`, `output_guardrails.py`), `apps/api/app/api/coach.py`, `apps/api/scripts/generate_demo_snapshots.py`, `apps/api/db/seed_demo_prescriptions.sql`. Decisiones: [ADR-005](../core/adr/ADR-005-demo-precomputed-local-llm-snapshots.md), [ADR-002](../core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md). Detalle: [doc 08 §5](../backend/08-RAG_ARCHITECTURE_EVAL.md).

## Qué hace

**El grafo** (`build_coach_graph` en `app/agent/graph.py`) tiene 4 nodos en línea:

`evaluate_safety_guardrails` → `synthesize_queries` → `retrieve_evidence` → `coach_and_guardrail`

1. El dominio decide el límite del día (zona y RPE máximos).
2. Se eligen plantillas de consulta (ver [04](04-rag.md)).
3. Se recupera la evidencia.
4. `run_coach` (`app/agent/coach.py`) pide un borrador JSON al LLM y lo pasa por `output_guardrails.py` (zonas o RPE por encima del límite, términos médicos, identificadores internos…). Si falla, hay **un** intento de reparación con las violaciones (`MAX_ATTEMPTS = 2`). Si vuelve a fallar, se sirve un borrador determinista (`fallback_draft`). Los errores del proveedor (clave mala, cuota) **no** se tapan con el *fallback*: se propagan como `502`.

**Dos modos de servirlo:**

| Modo | Ruta | Cuándo | LLM en la petición |
| :--- | :--- | :--- | :--- |
| *Snapshot* | `GET /api/v1/users/{user_id}/prescription` | Siempre (producción y local) | No: lee la fila guardada |
| *Live* BYOK | `POST /api/v1/coach/prescribe` | Solo si `live_coach_enabled` (por defecto, solo `APP_ENV=local`) | Sí |

Los *snapshots* se generan **fuera de producción** con `scripts/generate_demo_snapshots.py`, que ejecuta el grafo real sobre cada perfil Demo y escribe `db/seed_demo_prescriptions.sql`. Hoy se generan con el modelo local `qwen3.5-9b-coach` servido por un servidor compatible con OpenAI (Ollama).

**Proveedores** (`LLMProviderName` en `app/agent/contracts.py`): `gemini`, `openai` y `local_openai_compatible`. `build_llm_client` (`app/agent/llm.py`) solo admite el local con `APP_ENV=local`; los otros dos usan las URL fijas de `BASE_URLS`.

**BYOK**: la clave llega en la cabecera `X-LLM-API-Key`, se usa en esa llamada y no se guarda ni se registra. El comentario en `prescribe_live` explica que no se valida más allá de su presencia para que un `422` nunca la devuelva.

## Por qué así

- **Coste cero y latencia predecible** en una demo pública: no hay factura de LLM ni esperas de 5-11 s por visita (latencias medidas del modelo local en el [README](../../README.md), «Sin verificar»).
- **Privacidad**: no se envía nada a un proveedor externo en producción.
- **Seguridad no delegada**: el LLM redacta, pero el límite lo pone el dominio y lo vuelve a comprobar `output_guardrails.py`; el *fallback* siempre pasa sus propios *guardrails* (`test_fallback_always_passes_its_own_guardrails`).
- **Elegir local o nube es configuración**, no código: el mismo cliente habla el protocolo compatible con OpenAI.

## Límites honestos

- Groq (la demo) se comprobó con una ejecución real el 2026-12-14; ningún proveedor en la nube se ha medido a escala ni evaluado con `eval-rag` (README, «Sin verificar»).
- Las trazas a Langfuse (`app/observability.py`) solo se han probado con un transporte simulado, y solo se trazan ejecuciones Demo.
- El plan de 4 semanas generado por el modelo local periodiza mal (README, «Limitaciones conocidas»); por eso la estructura del plan sale del esqueleto determinista (`app/domain/plan_skeleton.py`).

## Qué se rompe si lo quitas

| Si quitas… | Falla |
| :--- | :--- |
| El intento de reparación (`MAX_ATTEMPTS = 1`) | `test_rejected_draft_gets_one_repair_with_the_violations` y otros dos de `tests/unit/test_coach_agent.py` ([ejercicio 1](ejercicios.md)) |
| Los *guardrails* de salida | `test_output_guardrails_reject_unsafe_drafts` |
| El bloqueo del *Live* fuera de local | `tests/unit/test_live_coach_flag.py` ([ejercicio 6](ejercicios.md)) |
| La lista cerrada de proveedores | `test_provider_allowlist` |
| La limpieza de la clave en errores | `test_client_errors_never_carry_the_key` |

## Cómo probarlo

```bash
cd apps/api
uv run pytest tests/unit/test_coach_agent.py tests/unit/test_live_coach_flag.py -q
grep -n "add_node" app/agent/graph.py
```
