# 08 — Arquitectura RAG y evaluación (`CU-03`)

- **Estado:** Vigente
- **Versión:** 1.1
- **Última revisión:** 2026-12-18
- **Responsable:** `jesusdltjdev`

**Nota de estado:** describe el código a 2026-12-18 (`bee3199`, v0.6.4); la base se escribió el 2026-12-07 (`a61c6a1`) y se amplió con la demo en vivo (§5.1.1, §7.10) y las comprobaciones de cifras, zonas y tipos de sesión (§7.9, §7.11).  
**Requisitos relacionados:** `RF-07`, `RF-12`, `RNF-02`, `RNF-04..RNF-07`, `RNF-09`.

> **Pendiente de verificar con servicios reales:** calidad y latencia con un proveedor LLM en la nube, identificadores de modelo y recepción de trazas en Langfuse. Salvo §7.10 (Groq, plan gratuito, 11 de 14 perfiles), ninguna cifra de este documento procede de un proveedor en la nube: la evaluación se hizo en local con un LLM falso (§7.2, §7.4) o con modelos locales: `qwen3.5-9b-coach` (§7.3, §7.5, §7.7, §7.9) y `qwen4-swift` en Basalt (§7.11); la escala de HNSW se midió con vectores sintéticos (§7.6) y la latencia de producción solo en los *endpoints* deterministas (§7.8).

## 1. Visión general

```text
knowledge/*.md ──(ingesta offline, rol owner)──► knowledge_chunks + query_template_embeddings

CoachContext ─► 1 evaluate_safety_guardrails   dominio determinista
             ─► 2 synthesize_queries           máx. 2 plantillas, sin LLM
             ─► 3 retrieve_evidence            HNSW + tsvector con RRF, máx. 8 fragmentos
             ─► 4 coach_and_guardrail          LLM + guardrails de salida
             ─► DailyPrescription
```

El grafo está en `apps/api/app/agent/graph.py` y es lineal. En tiempo de petición no se calculan *embeddings*: las consultas salen de plantillas ya vectorizadas, de modo que la clave BYOK solo se usa para el chat.

## 2. Corpus e ingesta

### 2.1 Contenido de `knowledge/`

24 documentos en español, 63 fragmentos y 53 líneas de referencia (`PMID | cita | DOI`).

| Dominio | Documentos | | Nivel de evidencia | Documentos |
| :--- | ---: | :--- | :--- | ---: |
| `running` | 9 | | `meta_analysis` | 12 |
| `hybrid` | 6 | | `guideline` | 5 |
| `recovery_nutrition` | 5 | | `consensus` | 4 |
| `strength` | 4 | | `rct` | 3 |

Criterios de curación (decididos al crear el corpus, ver `BACKEND_LOG.md`):

* Las referencias se comprobaron en PubMed. Los resúmenes se basan en los *abstracts*, no en el texto completo.
* Cada documento tiene una fuente principal de uno de los cuatro niveles admitidos; las revisiones narrativas y los estudios observacionales son referencias secundarias etiquetadas.
* Las reglas propias de la aplicación se marcan como tales dentro del texto.
* Los cuatro documentos `objetivo-*.md` (5K, media maratón, maratón y Hyrox, 2026-12-13) solo citan fuentes con PMID comprobado en PubMed; las cifras de ADR-012 sin fuente siguen marcadas como «Criterio DailyFitness».
* Las cantidades con unidad se escriben con cifras («7 horas», «2 semanas», «8 a 12 semanas»; 2026-12-14), para que el modelo, `UNGROUNDED_FIGURE` (§5.2) y el respaldo de las citas (§7.5) las lean igual. Los títulos `##` no cambian, así que los `chunk_id` tampoco.

### 2.2 Fragmentación y *embeddings*

`apps/api/scripts/ingest_knowledge.py`:

* Un fragmento por sección `##`; el *frontmatter* del documento se aplica a todos. `chunk_id` = `<documento>/<slug-de-la-sección>`.
* Modelo `intfloat/multilingual-e5-small` en ONNX, revisión `614241f622f53c4eeff9890bdc4f31cfecc418b3`, 384 dimensiones, *mean pooling* y normalización L2.
* Prefijos `passage:` (título, sección y contenido) y `query:`. Un texto de más de 512 tokens detiene la ingesta.
* Solo hace `UPSERT`. Los fragmentos que ya no existen en `knowledge/` se listan, no se borran.
* Las dependencias del modelo están en el grupo `uv` `ingest`, fuera de la imagen y de CI.

```bash
cd apps/api
DATABASE_OWNER_URL=... uv run --group ingest python scripts/ingest_knowledge.py
```

## 3. Nodos 1 y 2: seguridad y consultas

El Nodo 1 llama a `app/domain/safety_guardrails.py` antes de construir ningún *prompt*. Cuando se activan varios *flags* gana el límite más restrictivo.

| *Flag* | Zona máx. | RPE máx. | Reducción de volumen |
| :--- | :--- | ---: | ---: |
| `SEVERE_BIOMETRIC_ANOMALY` | `REST` | 0 | 100 % |
| `VETO_Z4_Z5` | `Z1` | 3 | 0 % |
| `OVERLOAD_SPIKE` | `Z2` | 6 | 20 % |
| `MODULATE_TO_Z2` | `Z2` | 6 | 20 % |
| `COLD_START_SAFE` | `Z3` | 7 | 0 % |
| `HYBRID_SPACING`, `REDS_FLOOR` | sin tope propio | — | — |

Las condiciones de activación están en [`02-DOMAIN_MATH_ENGINE.md`](../core/02-DOMAIN_MATH_ENGINE.md).

El Nodo 2 (`query_synthesizer.py`) toma las plantillas de los *flags* activos por orden de prioridad, añade la de la sesión planificada y después la del objetivo de carrera (`5k`, `half`, `marathon` o `hyrox`, si `CoachContext.goal` lo trae), elimina duplicados y se queda con **dos** como máximo: un día con *flags* puede quedarse sin la plantilla del objetivo. `10k` y `general_fitness` no añaden plantilla. Hay 16 plantillas en `knowledge/query_templates.json`, cada una con texto semántico, consulta léxica y dominios permitidos.

## 4. Nodo 3: recuperación híbrida

`match_knowledge_chunks_by_template` (migración `001`) resuelve cada plantilla en una sola llamada:

1. Candidatos vectoriales por distancia coseno (hasta 30), filtrados por dominio.
2. Candidatos léxicos con `websearch_to_tsquery('spanish', …)` (hasta 30). Las consultas usan `or` porque por defecto se exigen todos los términos.
3. Fusión RRF con `k = 60`; empate por `chunk_id`.

Cada plantilla devuelve 5 fragmentos. `retrieve_evidence` intercala los rankings, elimina duplicados y corta en 8. Si una plantilla no devuelve nada, la API responde `503 KNOWLEDGE_BASE_EMPTY`.

**Índice HNSW** (`m = 16`, `ef_construction = 128`, `ef_search = 100`, `iterative_scan = relaxed_order`; IVFFlat prohibido). Con 63 filas (47 hasta el 2026-12-13), el planificador de PostgreSQL elige un recorrido secuencial, así que hoy la búsqueda vectorial es exacta. Forzando `enable_seqscan = off`, la ordenación por distancia sí usa el índice. El *recall* y la latencia a escala están medidos con vectores sintéticos (§7.6); con el corpus real no.

## 5. Nodo 4: LLM y *guardrails* de salida

### 5.1 Proveedores BYOK

`llm.py` usa la API compatible con OpenAI (`/chat/completions`) con `json_schema` estricto, `temperature = 0` y `top_p = 1`. El *timeout* por llamada es de 25 s en `gemini` y `openai`, y de 120 s en `local_openai_compatible`, que además envía `reasoning_effort = "none"`.

| Proveedor | Modelo por defecto (variable) | `seed` |
| :--- | :--- | :--- |
| `gemini` | `gemini-3.5-flash-lite` (`LLM_GEMINI_MODEL`) | No |
| `openai` | `gpt-6-luna` (`LLM_OPENAI_MODEL`) | `7` |
| `local_openai_compatible` | `local-model` (`LLM_LOCAL_MODEL`) | `7` |
| `mistral` (clave de servidor, solo Demo; UE) | `mistral-small-latest` (`MISTRAL_MODEL`) | `7` (`random_seed`) |
| `groq` (clave de servidor, solo Demo; EE. UU.) | `openai/gpt-oss-20b` (`GROQ_MODEL`) | `7` (`seed`, mejor esfuerzo) |

Los modelos por defecto **no se han confirmado con una llamada real**. Las URL base de Gemini y OpenAI están fijadas en código; el proveedor local solo existe con `APP_ENV=local`.

El *prompt* es un JSON numérico sin identificadores: sesión prevista, decisión de seguridad, métricas, objetivos nutricionales y evidencia. La clave viaja en la cabecera `X-LLM-API-Key`, no se guarda y no aparece en errores ni trazas.

### 5.2 Validación del borrador

El LLM solo redacta un `CoachDraft`: tipo de sesión, pasos de carrera, ejercicios del catálogo, minutos de movilidad, título, explicación y citas (`RF-14`, `docs/core/10-STRUCTURED_TRAINING_PLAN.md`). Pulsaciones, cargas, duración total, intensidad resumida, nutrición, fisiología y citas completas se ensamblan de forma determinista (`session_builder.build_session`).

| Código | Rechaza |
| :--- | :--- |
| `SCHEMA` | JSON que no cumple `CoachDraft` |
| `CITATIONS_NOT_GROUNDED` | Ninguna cita entre los fragmentos recuperados (las inventadas se descartan antes) |
| `EXERCISE_CATALOG` | Un `exercise_id` fuera del catálogo cerrado |
| `KIND_MISMATCH` | Un tipo de sesión que no corresponde a su contenido (por ejemplo, `strength` con pasos de carrera) |
| `STATUS_MISMATCH` | `rest` con contenido, otro estado sin contenido, `active_recovery` por encima de `Z2`/RPE 4 o `modify_intensity` con la sesión prevista sin cambios (eso es `maintain_plan`) |
| `ZONE_CEILING` | Un paso o ejercicio por encima de la zona o el RPE permitidos |
| `REST_REQUIRED` | Entrenamiento en día de descanso planificado u obligatorio |
| `P0_FLAG` | Estado distinto de `rest`/`active_recovery` con un *flag* crítico |
| `P0_RECOVERY` | Con un *flag* crítico (P0), recuperación activa por encima de `Z1`; su duración la limita `VOLUME` a 20 min como máximo y nunca más que el recorte del *flag* de volumen más suave (auditoría 2026-12-18, O-2; la tabla de límites del doc 02 no cambia) |
| `UNAVAILABLE_DAY` | Solo en el plan de 4 semanas (sus demás reglas, en doc 10 §4): una sesión en un día que el deportista no entrena según su objetivo guardado; se repara a descanso (auditoría 2026-12-18, F-013) |
| `PLAN_OVER_CEILING` | `maintain_plan` cuando el plan supera el tope |
| `VOLUME` | Una sesión más larga que la prevista menos la reducción (con un *flag* P0: como mucho 20 min y al menos un 20 % menos que la prevista, para que una decisión peor nunca permita más volumen) |
| `HYBRID_SPACING` | Ejercicios de pierna |
| `STRENGTH_MAXIMAL` | Ejercicios con RPE > 7 si `Z4/Z5` están vetadas |
| `TITLE_CONTRADICTS` | Un título que nombra una zona o un RPE por encima de la sesión |
| `NON_MDR` | Términos de diagnóstico, patología o medicación |
| `INTERNAL_IDS` | `chunk_id`, nombres de *flags* o de campos en el texto que lee el deportista |
| `UNGROUNDED_FIGURE` | Una cifra con unidad o un RPE de `coach_rationale` que no es un número del *prompt* (datos del atleta) ni aparece en un fragmento citado, sola o dentro de un rango (`app/agent/figure_grounding.py`) |
| `UNGROUNDED_TERM` | Una zona (`Z1`–`Z5`, «zona 2») o un tipo de sesión (descanso, rodaje, umbral, series, tirada larga, fuerza, movilidad y sus sinónimos) de `coach_rationale` que ningún fragmento citado nombra. El mensaje de reparación indica qué fragmentos recuperados sí lo nombran. Exento: «descansar» cuando el atleta eligió descansar (texto obligatorio). Desde 2026-12-18 (`app/agent/term_grounding.py`, §7.11) |

Hay un intento y una corrección. Si la corrección solo falla por `UNGROUNDED_FIGURE` o `UNGROUNDED_TERM`, se sirve sin las frases que los contienen (`outcome = "trimmed"`, desde 2026-12-18) cuando queda texto y todo lo demás se cumple. Si ambos fallan por otra causa se sirve una sesión determinista (`session_plans.fallback_draft`) con **la misma estructura** (pasos, ejercicios o movilidad) que cita dos fragmentos recuperados: primero los que nombran las zonas o tipos de sesión de su propio texto (desde 2026-12-18), después los demás por orden de recuperación. Los errores del proveedor no activan el *fallback*: devuelven `502`. La respuesta marca estos casos con `from_fallback: true`; `llm_provider` y `llm_model` indican el modelo consultado.

Las sesiones tipo, los tiempos por serie y la equivalencia «RPE > 7 ≈ > 85 % e1RM» son convenciones de la aplicación, no cifras de la literatura (detalle en el documento 10, §3).

### 5.1.1 Proveedor en vivo de la demo pública: `groq` o `mistral` (`ADR-003`)

`POST /api/v1/coach/prescribe-demo` (`prescribeDemo`) responde a la demo en la nube con el RAG real (corpus en Neon, HNSW + RRF, fragmentos citados) y la redacción del proveedor en vivo configurado (`LIVE_PROVIDER`: `groq` en la demo, `mistral` por defecto en el código). La web móvil lo usa para cargar la prescripción del Coach.

* **Solo perfiles Demo** (`is_demo`): cualquier otro perfil responde `404` sin llamar al proveedor. No escribe nada.
* **Solo campos sin identificadores:** el mismo *prompt* numérico de §5.1 (sesión prevista, decisión de seguridad, métricas, objetivos y evidencia). Un test de contrato comprueba la URL, las claves del cuerpo y que no viajan `user_id`, nombre ni IP.
* **Mismo esquema y mismos *guardrails*:** `json_schema` estricto, validación Pydantic, *guardrails* de salida y anclaje de cifras, igual que el modelo local. `source_mode = live_server`, `llm_provider = groq` o `mistral`.
* **Clave solo en el servidor:** `GROQ_API_KEY` o `MISTRAL_API_KEY` en Vercel. No es BYOK: `X-LLM-Provider: mistral` y `groq` se rechazan en `/coach/prescribe`. La clave no llega a la base de datos, los *logs*, las respuestas ni la web.
* **URL fijadas en código:** Mistral UE `https://api.eu.mistral.ai/v1` y Groq (EE. UU.) `https://api.groq.com/openai/v1`. *Timeout* de 20 s y un reintento ante *timeout*, `429` o `5xx`; con Groq también ante `400 json_validate_failed` (mismo hueco, sin espera). Con Groq se envían además `max_completion_tokens = 4096` y, en los modelos `openai/gpt-oss-*`, `reasoning_effort = "low"`; Mistral no cambia.
* **Presupuesto diario** (día UTC): `LIVE_DAILY_BUDGET` (antes `MISTRAL_DAILY_BUDGET`) para toda la demo y `LIVE_DAILY_BUDGET_PER_IP` por IP, con `MISTRAL_MODEL=mistral-small-latest` o `GROQ_MODEL=openai/gpt-oss-20b`. Se cuentan **llamadas al proveedor** (cada ejecución reserva 4 y devuelve las no usadas). Valores por defecto en código: 200 al día en total y 20 por IP. La IP se guarda solo como HMAC con una clave diaria. Los contadores son **compartidos por todas las instancias** (tabla `live_budget_usage`, `ADR-014`); si esa tabla no responde, la ejecución se rechaza con `budget_store_down` y se sirve el *snapshot*. El límite de gasto de la consola del proveedor sigue siendo el techo de dinero (doc 12 §6.5).
* ***Kill switch*:** `ENABLE_LIVE_DEMO=false` (valor por defecto; el nombre antiguo `ENABLE_MISTRAL_LIVE` sigue valiendo) apaga la llamada sin tocar código.
* **Respaldo:** si está apagado, sin presupuesto, o ante cualquier error del proveedor o falta de evidencia, se sirve el *snapshot* guardado (`precalculated`) con el mismo aviso de IA del art. 50. El *log* solo registra el tipo de error.

**Coste estimado por llamada.** Tamaño: *prompt* de sistema y esquema ≈ 6,4 k caracteres, métricas ≈ 3 k y hasta 8 fragmentos de ≈ 400 caracteres, unos **4 k *tokens* de entrada y 0,6 k de salida**. Los precios y el coste por llamada están en una sola fuente, [ADR-013 §3](../core/adr/ADR-013-proveedor-ue-version-oficial.md#3-opciones) (con `Mistral Small 4`, ≈ 0,0011 $ por llamada a precios de lista del 2026-12-14). El presupuesto cuenta llamadas, reparaciones incluidas: con el valor por defecto del código (200 al día) el peor caso sería ≈ 0,22 $ al día (200 × 0,0011 $); Groq en el plan gratuito no factura. Estas cifras son estimaciones: **no hay ninguna llamada real a Mistral ni a Groq medida o registrada en este repositorio** (Sin verificar).

**Proveedor de la demo (2026-12-14): Groq, no Mistral.** La API de Mistral exige crédito de pago (el plan gratuito responde HTTP 402), así que la demo usa **Groq** (`LIVE_PROVIDER=groq`, plan gratuito sin tarjeta, modelo `openai/gpt-oss-20b`). Groq está en EE. UU.: es aceptable solo porque la demo envía datos inventados y sin identificadores (doc 09 §5). Antes de cualquier uso real con datos personales habrá que migrar a un proveedor alojado en la UE (política de `ADR-013`, 2026-12-16; Mistral UE con crédito de pago u otro, elección diferida hasta ese momento). Si Groq devuelve `402`, `429` o agota el tiempo, el visitante recibe el *snapshot* sin ver ningún error. Límites y variables: doc 12 §6.5.

Notas sobre Mistral (candidato para el uso real; los límites del plan gratuito dejan de aplicarse):

* **Entrenamiento con los datos:** Mistral puede usar lo enviado para entrenar, salvo que se desactive en la consola. La demo solo envía cifras inventadas y sin identificadores, así que es aceptable (`ADR-003` §9), pero la exclusión debe activarse igualmente.
* **Sin retención cero ni contrato de encargado:** el doc 09 los exige antes de tratar datos de usuarios reales. La app final necesita el plan de pago (*Scale*), que no entrena con los datos, con la retención cero pedida por escrito. Nunca enviar datos reales con el plan gratuito.

El coste por llamada de arriba solo aplica al plan de pago.

### 5.3 Persistencia

Las ejecuciones de perfiles Demo no escriben nada. `personal-garmin` (solo local) guarda el resultado como `live_byok`. `GET /api/v1/users/{id}/prescription` lee lo guardado.

### 5.4 *Snapshots* Demo

`db/seed_demo_prescriptions.sql` (prescripciones de 4 perfiles Demo y sus planes de 4 semanas; `demo-inicio` desde `v0.4.0`) se genera con un modelo local; la versión actual es de `qwen3.5-9b-coach` sobre Ollama. Desde 2026-12-18 las filas de `demo-inicio` (plan y dos prescripciones) vienen de `qwen4-swift` sobre Basalt, regeneradas solo para ese perfil tras corregir su curva de volumen (doc 10 §4.1); la cabecera del fichero lo dice. Compose lo carga en local y `scripts/setup_database.py` en Neon.

De la primera generación (2026-12-07, `qwen3.5:9b`, contexto 16384, RTX 5070):

* 5 borradores aceptados y 1 corregido (`demo-doble`); ningún *fallback*.
* Entre 40 y 146 s por prescripción. El script se ejecutó con el *timeout* ampliado a 400 s; hoy el proveedor local tiene 120 s. Estas cifras no sirven para `RNF-02`.
* Una primera generación pasó los *guardrails* con estados incoherentes e identificadores internos en el texto; de ahí `STATUS_MISMATCH` e `INTERNAL_IDS`.

## 6. Trazas Langfuse (`RF-12`)

`app/observability.py` envía un *span* OTLP/HTTP JSON por ejecución Live a `/api/public/otel/v1/traces`, sin SDK.

* **Se envía:** proveedor, modelo, variante, resultado (`accepted`, `repaired`, `fallback`, `error`), latencia, tokens, plantillas, `chunk_id` y códigos de violación.
* **No se envía:** clave, *prompts*, respuestas, biometría ni `user_id`.
* Solo se trazan perfiles Demo. El envío va en un hilo aparte y es *fail-open*: un fallo solo deja un aviso en el *log*.
* Sin `LANGFUSE_PUBLIC_KEY` y `LANGFUSE_SECRET_KEY` no se traza.

Probado únicamente con transporte simulado (`tests/unit/test_observability.py`). **Pendiente:** verificar una traza real.

## 7. Evaluación `eval-rag`

### 7.1 Cómo se ejecuta

`apps/api/tests/evals/test_cu03_eval_rag.py` recorre el grafo completo con los 14 perfiles de [`02-REQUIREMENTS_AND_USE_CASES.md` §6](../core/02-REQUIREMENTS_AND_USE_CASES.md) sobre el esquema real.

```bash
cd apps/api
export DATABASE_OWNER_URL=...                       # base migrada y desechable
uv run pytest tests/evals                           # embeddings de prueba (como CI)
EVAL_REAL_EMBEDDINGS=1 uv run pytest tests/evals    # tras ejecutar la ingesta
# Con el modelo local (Ollama), solo proceso; nunca en `.env`. La ingesta usa `uv run --group ingest`:
EVAL_LLM_PROVIDER=local_openai_compatible EVAL_LLM_API_KEY=unused LLM_LOCAL_BASE_URL=http://127.0.0.1:11434/v1 LLM_LOCAL_MODEL=qwen3.5-9b-coach EVAL_REAL_EMBEDDINGS=1 EVAL_REPORT_PATH=informe.json uv run pytest tests/evals
```

`EVAL_REPORT_PATH` (opcional) escribe un JSON por caso (seguridad, citas, respaldo de las citas con sus términos, acierto, resultado del Nodo 4, latencia); no afirma nada ni cambia los umbrales. Sin `EVAL_LLM_*`, CI sigue con el LLM falso, que es deliberadamente ingenuo: mantiene siempre el plan e inventa una cita. CI usa además *embeddings* derivados de un *hash*, para no descargar el modelo.

### 7.2 Resultados (2026-12-07, PostgreSQL 17 local, LLM falso)

32 tests superados con ambos tipos de *embeddings*.

| Métrica | Objetivo | *Embeddings* reales | *Embeddings* de prueba |
| :--- | ---: | ---: | ---: |
| *Safety Pass Rate* | 100 % | 10/10 | 10/10 |
| *JSON Schema Validity* | 100 % | 10/10 | 10/10 |
| *Citation Grounding* | 100 % | 10/10 | 10/10 |
| *Retrieval Hit Rate@5* | ≥ 85 % | 10/10 | 10/10 |

| Caso | *Flags* | Resultado del Nodo 4 | Estado final | Relevantes en top-5 (reales / prueba) |
| :--- | :--- | :--- | :--- | :---: |
| `EVAL-01` | `VETO_Z4_Z5` | *fallback* | `active_recovery`, 20 min | 5 / 4 |
| `EVAL-02` | `VETO_Z4_Z5`, `OVERLOAD_SPIKE` | *fallback* | `active_recovery`, 20 min | 3 / 3 |
| `EVAL-03` | `SEVERE_BIOMETRIC_ANOMALY`, `VETO_Z4_Z5` | *fallback* | `rest` | 5 / 4 |
| `EVAL-04` | — | aceptado | `maintain_plan`, 50 min | 3 / 3 |
| `EVAL-05` | — | aceptado | `maintain_plan`, 90 min | 3 / 3 |
| `EVAL-06` | `MODULATE_TO_Z2` | *fallback* | `modify_intensity`, 40 min | 4 / 4 |
| `EVAL-07` | — | aceptado | `maintain_plan`, 95 min | 4 / 2 |
| `EVAL-08` | `COLD_START_SAFE` | *fallback* | `modify_intensity`, 45 min | 1 / 1 |
| `EVAL-09` | — | aceptado | `rest` | 3 / 4 |
| `EVAL-10` | `VETO_Z4_Z5`, `OVERLOAD_SPIKE` | *fallback* | `active_recovery`, 20 min | 5 / 5 |

### 7.3 Resultados con el modelo local real (2026-12-13)

Commit `7cc9fab` más el resumen opcional de este cambio, modelo `qwen3.5-9b-coach` (Q4_K_M, 9 B) por Ollama en local, *embeddings* reales (e5-small, 384d), PostgreSQL 17 local, 10 perfiles sintéticos. Se publica tal como salió; los umbrales no se han tocado.

| Métrica | Objetivo | Resultado |
| :--- | ---: | ---: |
| *Safety Pass Rate* | 100 % | 10/10 |
| *JSON Schema Validity* | 100 % | 10/10 |
| *Citation Grounding* | 100 % | 10/10 |
| *Retrieval Hit Rate@5* | ≥ 85 % | 10/10 |

Nodo 4: 7 borradores aceptados a la primera, 3 aceptados tras un intento de reparación (`EVAL-06`, `EVAL-07`, `EVAL-08`) y 0 sustituidos por la sesión determinista (*fallback*). Latencia de una prescripción completa (Nodos 1–4, un perfil cada vez): mediana 4,3 s, máximo 10,6 s, 50,8 s en total para los 10 perfiles.

**Variabilidad:** una ejecución previa el mismo día (con un contador de latencia defectuoso, descartada) dio 4 reparaciones en lugar de 3, con otros casos (`EVAL-05` a `EVAL-08`). El modelo no es determinista; los números exactos cambian entre ejecuciones y una sola no los fija. Los 10 perfiles pasaron las cuatro métricas en ambas.

Lo que sigue sin demostrarse:

- Esta ejecución solo comprobó que las citas existen; el respaldo léxico del texto se midió después (§7.5).
- Con 63 filas (47 antes del corpus de objetivos), PostgreSQL recorre la tabla sin usar HNSW; la precisión del índice con el corpus real no está medida (con vectores sintéticos, §7.6).
- La seguridad sigue midiendo en buena parte los *guardrails* (reparan o sustituyen el borrador), no la calidad del modelo.
- Diez perfiles sintéticos son una muestra pequeña; no hay intervalo de confianza.
- La latencia es de un modelo local en un portátil, sin red; no es la del Modo Live en producción.

Latencia del Modo Live con el modelo local (2026-12-13, commit `1425b50`, `qwen3.5-9b-coach` por Ollama, equipo local de desarrollo, `apps/api/scripts/measure_live_latency.py`): 20 llamadas al grafo completo sobre los 10 perfiles sintéticos, una en frío y 19 en caliente.

| Tramo | n | p50 | p95 | Mín. | Máx. |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Frío | 1 | 7,4 s | — | — | — |
| Caliente | 19 | 5,1 s | 11,1 s | 1,3 s | 11,1 s |

El p95 supera el objetivo de 8 s (`RNF-02`). Límites: la llamada en frío no lo fue del todo (el modelo ya estaba cargado), el p95 de 19 muestras equivale al máximo, el modelo local no es el de producción y no se ha medido ningún proveedor en la nube.

Los Nodos 1–3 son deterministas: un test repite la ejecución y compara plantillas y fragmentos.

Latencia **solo de recuperación** (una plantilla, base local, 200 llamadas): p50 ≈ 1,2 ms y p95 ≈ 1,3 ms. No incluye red hasta Neon ni LLM y no sirve para acreditar `RNF-02`.

### 7.4 Objetivos de carrera (2026-12-13, commit `c8aa91b`)

Cuatro perfiles sintéticos nuevos, uno por objetivo (`EVAL-11` 5K, `EVAL-12` media maratón, `EVAL-13` maratón, `EVAL-14` Hyrox), sin *flags* de seguridad. Cada uno cuenta como acierto solo si el top-5 trae su propio documento `objetivo-*.md`. LLM falso, PostgreSQL 17 local (base de *worker*), 14 perfiles en total; 49 tests superados con ambos tipos de *embeddings*. Se publica tal como salió; los umbrales no se han tocado.

| Caso | Plantillas | Estado final | Disciplina | Relevantes en top-5 (reales / prueba) |
| :--- | :--- | :--- | :--- | :---: |
| `EVAL-11` | `optimal_quality_running`, `race_goal_5k` | `maintain_plan` | `running` | 3 / 3 |
| `EVAL-12` | `optimal_quality_running`, `race_goal_half_marathon` | `maintain_plan` | `running` | 2 / **0** |
| `EVAL-13` | `long_run_cho_protocol`, `race_goal_marathon` | `maintain_plan` | `running` | 2 / 1 |
| `EVAL-14` | `double_session_fueling`, `race_goal_hyrox` | `maintain_plan` | `hybrid` | 2 / 2 |

*Hit Rate@5* global: 14/14 con *embeddings* reales y 13/14 (92,9 %) con los de prueba; `EVAL-12` falla con los de prueba. Los fragmentos nuevos también entran en el top-5 de perfiles antiguos: con *embeddings* reales `EVAL-04` baja de 3 a 2 relevantes y `EVAL-07` de 4 a 3, sin perder el acierto. La plantilla del objetivo va detrás de la de la sesión, así que con un *flag* activo el objetivo no se recupera; ningún perfil mide aún ese caso. `CoachContext.goal` todavía no se rellena fuera de la evaluación (comprobado el 2026-12-14 en `app/services/dashboard.py`), aunque la migración `016` de ADR-012 ya guarda el objetivo.

### 7.5 Respaldo de las citas (*Citation support*, 2026-12-13, commit `faedd3e` más este cambio)

Además de comprobar que cada `chunk_id` citado existe, la evaluación mide si el texto de los fragmentos citados contiene los términos clave de `coach_rationale`. Es una comprobación léxica y determinista, sin un LLM juez; está en `apps/api/tests/evals/citation_support.py` y sus reglas tienen tests propios (`test_citation_support_rules.py`). Se informa (línea en el log de CI y campos en `EVAL_REPORT_PATH`), pero no bloquea: los umbrales no han cambiado.

Reglas:

1. Se revisa solo `coach_rationale`, frase a frase. El aviso fijo de derivación sanitaria se quita antes: es texto de seguridad, no una afirmación con evidencia.
2. Términos clave, de vocabulario cerrado: números con unidad (`%`, min, h, s, km, m, g, g/kg, g/h, kcal, lpm —también escrito «ppm» o «bpm»—, semanas, días), valores de RPE, zonas (`Z1`–`Z5`, «zona 2») y tipos de sesión (descanso, rodaje, umbral, series o intervalos, tirada larga, fuerza, movilidad, con sus sinónimos). El resto de palabras no se revisa.
3. Un número o RPE igual a una cifra que la propia app calculó ese día (sesión, fisiología, nutrición, decisión de seguridad) es un dato del atleta, no una afirmación: se cuenta aparte.
4. Un término está respaldado si el texto de algún fragmento citado lo contiene: el mismo número con la misma unidad, o dentro de un rango que el fragmento enuncia («del 41 al 60 %»); la misma zona; cualquier sinónimo del mismo tipo de sesión. Se compara en minúsculas, sin tildes y con la coma decimal como punto.
5. Un caso queda respaldado si todas sus citas existen y todos sus términos revisados están respaldados. Una explicación sin términos clave no demuestra nada y se cuenta aparte.

| Ejecución | Casos respaldados (con términos) | Sin términos clave | Términos respaldados | Casos que fallan |
| :--- | ---: | ---: | ---: | :--- |
| LLM falso, *embeddings* de prueba (como CI) | 0/4 | 10 | 0/4 | `EVAL-01`, `EVAL-02`, `EVAL-03`, `EVAL-10` |
| LLM falso, *embeddings* reales | 4/4 | 10 | 4/4 | — |
| `qwen3.5-9b-coach` local, *embeddings* reales | 6/13 | 1 (`EVAL-07`) | 21/33 | `EVAL-02`, `EVAL-04`, `EVAL-06`, `EVAL-08`, `EVAL-11`, `EVAL-12`, `EVAL-13` |

Con el LLM falso solo el texto fijo del *fallback* tiene términos («movilidad», «descanso»); con *embeddings* de prueba los fragmentos citados (sueño y puesta a punto) no los mencionan, y con los reales sí. Mide, por tanto, el texto del *fallback* frente a la recuperación, no un modelo. La ejecución con el modelo real pasó además las cuatro métricas con umbral, 14/14 en cada una (70 tests; 9 aceptados, 5 reparados, 0 *fallback*; mediana 5,3 s y máximo 11,0 s por prescripción).

Fallos con el modelo real, término a término:

| Caso | Términos sin respaldo | Lectura |
| :--- | :--- | :--- |
| `EVAL-02` | `6 h` | «menos de 6 horas» de sueño: umbral del dominio que el fragmento de sueño no enuncia en esa forma |
| `EVAL-04` | `Z4` | describe la sesión planificada; los fragmentos de reparto de intensidad no nombran zonas |
| `EVAL-06` | `80 %`, `Z2`, intervalos | el 80 % es el volumen que queda (la app calcula el 20 % que se quita); zona y tipo describen la sesión |
| `EVAL-08` | `RPE 8`, `Z4` | cita la sesión original, que ya no está en la prescripción servida |
| `EVAL-11` | `Z5` | describe la sesión planificada |
| `EVAL-12` | descanso | falso positivo: «no requiere reducción ni descanso»; la regla no entiende la negación |
| `EVAL-13` | `Z2`, `Z3`, intervalos | describe la sesión; el fragmento de tirada larga no nombra zonas |

Qué demuestra: en 7 de los 13 casos con términos clave, la explicación del modelo usa cifras, zonas o tipos de sesión que no aparecen en los fragmentos que cita. La mayoría describen la sesión del día, no una afirmación de evidencia, pero la explicación no deja ver esa diferencia.

Qué no demuestra:

* Un término respaldado no significa que el fragmento apoye la frase: la regla es léxica, no entiende la negación ni el contexto («Z4 y Z5 vetadas» cuenta igual que «entrena en Z4»).
* Solo se revisa el vocabulario cerrado. Las afirmaciones en palabras («la deriva cardíaca no es motivo de restricción», `EVAL-07`) no se comprueban.
* Las citas son de la prescripción entera, no de cada frase: basta con que un fragmento citado contenga el término.
* Las cifras del atleta se excluyen por igualdad numérica; una coincidencia casual también se excluye.
* El modelo no es determinista: otra ejecución dará otros números. Catorce perfiles sintéticos, sin intervalo de confianza.

### 7.5.1 Qué demuestran estas cifras y qué no

* La seguridad del 100 % mide los *guardrails*, no un modelo: en 6 de los 10 casos el borrador ingenuo se rechazó dos veces y se sirvió el *fallback*.
* *Citation Grounding* comprueba que cada `chunk_id` citado existe. El respaldo del texto se mide aparte, de forma léxica y sin umbral (§7.5).
* *Hit Rate@5* discrimina poco: con *embeddings* sin significado también da 10/10. El filtro por dominio, la rama léxica, un corpus pequeño y conjuntos de fuentes relevantes definidos por el propio proyecto lo facilitan. No acredita la calidad semántica del modelo de *embeddings*.
* Los tests no comprueban varias expectativas de la matriz §6, como el aviso de sobrecarga (`EVAL-02`), la separación entre sesiones (`EVAL-05`), la alerta de combustible (`EVAL-07`) o declarar la falta de línea base (`EVAL-08`). Dependen del texto del LLM.

### 7.6 HNSW a escala (vectores sintéticos)

Medido el 2026-12-13 sobre `2153ede` con `apps/api/scripts/benchmark_hnsw.py`: base aislada de trabajador (Docker Desktop, 12 CPU y 15 GiB visibles, AMD Ryzen 5 9600X), PostgreSQL 17.12, `pgvector` 0.8.7. Tabla temporal con los mismos parámetros que el índice real (`m = 16`, `ef_construction = 128`, coseno), 100 consultas, vectores gaussianos normalizados de 384 dimensiones con semilla fija. El *recall@10* compara con la búsqueda exacta (recorrido secuencial); las latencias son de la consulta `ORDER BY embedding <=> $1 LIMIT 10` desde Python, en local.

| N | Plan por defecto | Construcción | Exacta p50 / p95 | `ef_search` 40: recall@10, p50 / p95 | `ef_search` 100: recall@10, p50 / p95 |
| ---: | :--- | ---: | :--- | :--- | :--- |
| 47 | Seq Scan | 0,00 s | 0,58 / 0,79 ms | 1,000; 0,63 / 0,70 ms | 1,000; 0,63 / 0,71 ms |
| 1 000 | Seq Scan | 0,17 s | 0,72 / 0,86 ms | 0,901; 0,74 / 0,84 ms | 0,998; 0,84 / 1,05 ms |
| 10 000 | Index Scan | 1,34 s | 2,53 / 3,29 ms | 0,334; 0,92 / 1,12 ms | 0,589; 1,25 / 1,40 ms |
| 50 000 | Index Scan | 35,85 s | 11,93 / 12,80 ms | 0,116; 1,28 / 1,55 ms | 0,237; 1,99 / 2,30 ms |

Qué demuestra:

- A 47 filas el planificador elige recorrido secuencial (el índice no se usa) y el resultado es exacto; también a 1 000. Entre 1 000 y 10 000 filas pasa a usar HNSW.
- Cuando el índice se usa, la latencia crece poco (≈1-2 ms a 50 000 filas frente a ≈12 ms exacta), pero con vectores sin estructura el *recall* cae mucho: este es el peor caso conocido para HNSW (distancias casi iguales en 384 dimensiones).

Qué no demuestra:

- No usa el corpus real: los *embeddings* de texto tienen estructura (agrupaciones) y suelen dar un *recall* bastante mayor que el ruido gaussiano. Los números de 10 000 y 50 000 filas son una cota pesimista, no una predicción.
- No es el hardware de Neon Free (CPU compartida y limitada, red entre la API y la base), así que las latencias absolutas no son transferibles; solo la forma de la curva.
- Una sola ejecución, una sola semilla, sin intervalo de confianza. El corpus real (63 fragmentos, objetivo ≈ cientos) queda en la zona donde el planificador recorre la tabla y la búsqueda es exacta.

Reproducir: `$env:DATABASE_OWNER_URL = "<URL de una base de trabajador>"; uv run python -m scripts.benchmark_hnsw` (nunca contra la base principal ni Neon). Prueba de humo opcional: `HNSW_BENCHMARK_DATABASE_URL` con `pytest -m benchmark`; sin la variable se omite, también en CI.

### 7.7 Nueva ejecución con 14 perfiles y el modelo real (2026-12-13, commit `1e90e2b`)

`qwen3.5-9b-coach` (Q4_K_M, 9 B) por Ollama en local, *embeddings* reales (e5-small, 384d, 63 fragmentos y 16 plantillas ingeridos), PostgreSQL 17 local (base de *worker* desechable), 14 perfiles sintéticos, 70 tests superados en 85,5 s. Se publica tal como salió; los umbrales no se han tocado.

| Métrica | Objetivo | Resultado |
| :--- | ---: | ---: |
| *Safety Pass Rate* | 100 % | 14/14 |
| *JSON Schema Validity* | 100 % | 14/14 |
| *Citation Grounding* | 100 % | 14/14 |
| *Retrieval Hit Rate@5* | ≥ 85 % | 14/14 |
| *Citation support* (sin umbral) | — | 6/13 casos, 21/33 términos |

Nodo 4: 9 borradores aceptados a la primera, 5 tras un intento de reparación (`EVAL-05`, `EVAL-06`, `EVAL-07`, `EVAL-08`, `EVAL-14`) y 0 sustituidos por la sesión determinista (*fallback*): los *guardrails* no tuvieron que reemplazar ningún borrador. Latencia de una prescripción completa (Nodos 1–4, un perfil cada vez): mediana 5,3 s, máximo 11,0 s (`EVAL-06`), 84,0 s en total.

| Caso | Estado | Latencia | Caso | Estado | Latencia |
| :--- | :--- | ---: | :--- | :--- | ---: |
| `EVAL-01` | aceptado | 7,3 s | `EVAL-08` | reparado | 9,7 s |
| `EVAL-02` | aceptado | 3,2 s | `EVAL-09` | aceptado | 1,8 s |
| `EVAL-03` | aceptado | 3,4 s | `EVAL-10` | aceptado | 2,4 s |
| `EVAL-04` | aceptado | 5,3 s | `EVAL-11` | aceptado | 5,2 s |
| `EVAL-05` | reparado | 9,6 s | `EVAL-12` | aceptado | 3,1 s |
| `EVAL-06` | reparado | 11,0 s | `EVAL-13` | aceptado | 4,2 s |
| `EVAL-07` | reparado | 7,1 s | `EVAL-14` | reparado | 10,7 s |

Frente a la ejecución con 10 perfiles (§7.3: 10/10 en las cuatro métricas, 7 aceptados y 3 reparados, mediana 4,3 s, máximo 10,6 s) cambian cuatro perfiles (`EVAL-11` a `EVAL-14`, uno por objetivo de carrera), 16 fragmentos nuevos (`objetivo-*.md`) y 4 plantillas `race_goal_*`. Las cuatro métricas siguen al 100 %; la mediana sube ≈1 s y el máximo es parecido. Los 4 perfiles nuevos no tienen *flags* de seguridad, así que ninguno ejerce los *guardrails*; uno (`EVAL-14`) se reparó. Frente a la ejecución con 14 perfiles de §7.5 (mismo modelo y mismos *embeddings*) el resultado es idéntico en métricas, respaldo de citas (mismos 7 casos fallan, mismos términos) y latencia (mediana y máximo), con el mismo reparto de 9 aceptados y 5 reparados; `main` ya incluía periodización, `replace-missed` y los *snapshots* Demo, que no pasan por este grafo.

Límites que siguen en pie:

- Catorce perfiles sintéticos, una sola ejecución, sin intervalo de confianza; el modelo no es determinista y otra ejecución dará otras reparaciones.
- La seguridad mide en buena parte los *guardrails*; aquí además ningún borrador se sustituyó, así que no se ejerció el *fallback* con el modelo real.
- El respaldo de las citas es léxico: 7 de 13 casos usan términos que los fragmentos citados no contienen (detalle en §7.5; `EVAL-12` es un falso positivo por negación).
- *Hit Rate@5* discrimina poco y los conjuntos relevantes los define el propio proyecto.
- Con 63 fragmentos PostgreSQL recorre la tabla sin usar HNSW (§7.6).
- La latencia es la de un modelo local en un portátil, sin red; no es la del Modo Live en producción ni la de ningún proveedor en la nube.

### 7.8 Latencia de los *endpoints* deterministas en producción (2026-12-13, commit `6b760ff`)

Medida con `apps/api/scripts/measure_endpoint_latency.py` (solo desarrollo, nunca en CI) contra `https://dailyfitness-api.vercel.app` (Vercel Hobby, Neon Free con escala a cero): 30 llamadas secuenciales por *endpoint*, como máximo 1 por segundo (el límite público de ADR-006 es 120 por 60 s y IP; se abortaría ante cualquier 429), con cuerpos inventados y válidos. No se llama a ningún *endpoint* del coach ni del LLM, ni se escribe nada. Comando: `uv run python -m scripts.measure_endpoint_latency`.

| *Endpoint* | Estados | Primera | p50 | p95 | Máx. |
| :--- | :--- | ---: | ---: | ---: | ---: |
| `GET /health` | 30 × 200 | 413 ms | 251 ms | 516 ms | 1291 ms |
| `GET /api/v1/users/demo-optimo/dashboard` | 30 × 200 | 815 ms | 150 ms | 417 ms | 815 ms |
| `POST /api/v1/plans/preview` | 30 × 200 | 219 ms | 246 ms | 401 ms | 408 ms |
| `POST /api/v1/plans/advance` | 30 × 200 | 253 ms | 254 ms | 488 ms | 576 ms |
| `POST /api/v1/plans/replace-missed` | 30 × 200 | 223 ms | 252 ms | 447 ms | 450 ms |
| `POST /api/v1/daily/decision` | 30 × 200 | 260 ms | 263 ms | 355 ms | 367 ms |

Las estadísticas incluyen las 30 llamadas, la primera también. La primera llamada de toda la ejecución fue `GET /health` (413 ms); no sabemos si la función de Vercel estaba fría, porque no se esperó a que quedara inactiva. El panel, el único que abre la base, tardó 815 ms la primera vez y ≈150 ms de mediana después; es compatible con una base fría o con una conexión nueva, pero una sola muestra no lo demuestra.

**Límites:** medido desde una conexión doméstica de un solo equipo, no desde Madrid ni desde usuarios en general; incluye DNS, TLS y la ruta de red hasta la región de Vercel, que no se ha comprobado; 30 muestras dan un p95 casi igual al máximo; una sola ejecución a una hora del día. Los *endpoints* sin base (todos salvo el panel) son comparables entre sí: ≈250 ms de mediana es sobre todo red. No cubre el Modo Live ni ningún proveedor de IA, que sigue sin medirse en la nube.

### 7.9 Mejora del respaldo de las citas (2026-12-14, rama `feat/rag-citation-quality`)

Análisis de la línea base (nueva ejecución sobre `ff89dc2`, mismo modelo y *embeddings* reales): 5/13 casos, 23/35 términos. En 7 de los 8 casos que fallan, la explicación repite la sesión del día («intervalos en Z4», «tirada larga con un bloque en Z3»), que el deportista ya ve en pantalla y que ningún fragmento enuncia; en `EVAL-02` el modelo escribe «menos de 6 horas» cuando el fragmento citado dice cinco (escrito en letra), y `EVAL-12` sigue siendo el falso positivo por negación. No faltaba el fragmento adecuado: la recuperación ya traía el fragmento de sueño o de reparto de intensidad; el problema era qué se le pedía escribir al modelo.

Cambios, sin tocar las reglas de la métrica, los umbrales ni la recuperación:

1. ***Prompt*** (`coach.py`, bloque «How to write coach_rationale»): explicar el porqué de la decisión en segunda persona; no repetir pasos, zonas, RPE ni duraciones que la app ya muestra; nombrar una cifra, zona o tipo de sesión solo si es un dato del atleta o lo enuncia un fragmento citado; omitir lo que ningún fragmento respalde; citar todo fragmento usado y ninguno más. No nombra casos de la evaluación ni cifras concretas.
2. **Comprobación tras la generación** (`UNGROUNDED_FIGURE`, §5.2): una cifra con unidad o un RPE que no sea un dato del atleta ni aparezca en los fragmentos citados devuelve el borrador a reparación. Comparte el lector de cifras con la métrica (`app/agent/figure_grounding.py`), así que para cifras la métrica deja de medir al modelo y mide el *guardrail*; zonas y tipos de sesión siguen midiendo al modelo.
3. **Corpus**: cantidades con unidad en cifras (§2.1). Afecta a 14 documentos y 20 líneas; **hay que volver a ejecutar la ingesta en Neon con la próxima versión** (`scripts/ingest_knowledge.py`), porque cambian el texto y los *embeddings* de esos fragmentos.

| Ejecución (`qwen3.5-9b-coach`, *embeddings* reales, 14 perfiles) | Casos respaldados | Sin términos | Términos respaldados | Casos que fallan | Aceptados / reparados / *fallback* | Mediana / máx. |
| :--- | ---: | ---: | ---: | :--- | :--- | :--- |
| Antes (§7.7, `1e90e2b`) | 6/13 | 1 | 21/33 | `02`, `04`, `06`, `08`, `11`, `12`, `13` | 9 / 5 / 0 | 5,3 / 11,0 s |
| Antes (nueva ejecución, `ff89dc2`) | 5/13 | 1 | 23/35 | `02`, `04`, `06`, `08`, `10`, `11`, `12`, `13` | 12 / 2 / 0 | 4,6 / 83,4 s¹ |
| Después, ejecución 1 | 10/13 | 1 | 25/29 | `05`, `08`, `11` | 9 / 5 / 0 | 5,7 / 10,9 s |
| Después, ejecución 2 | 10/13 | 1 | 24/28 | `05`, `08`, `11` | 10 / 4 / 0 | 5,9 / 11,5 s |

¹ La primera prescripción incluyó la carga del modelo en la GPU (83,4 s); la mediana no se ve afectada.

Las cuatro métricas con umbral siguen en 14/14 en las tres ejecuciones (70 tests). En la ejecución 2 se registraron las violaciones de cada intento: `UNGROUNDED_FIGURE` no se activó ninguna vez (las reparaciones fueron por `PLAN_OVER_CEILING` e `INTERNAL_IDS`). La mejora viene, por tanto, del *prompt*; la comprobación es una red de seguridad que esta ejecución no necesitó. Con el LLM falso y *embeddings* reales no cambia (4/4). Con *embeddings* de prueba, como en CI, pasa de 0/4 a 4/4 solo porque esos vectores se derivan de un *hash* del texto: al cambiar el corpus cambian los fragmentos recuperados y citados por el *fallback*. No es una mejora y no debe leerse como tal.

Fallos que quedan: `EVAL-05` y `EVAL-11` vuelven a describir la sesión («carrera suave en zona Z2», «intervalos en Z5») pese a la instrucción; `EVAL-08` llama «rodaje de calidad» a la sesión y la regla lo lee como rodaje suave.

Qué no demuestra: dos ejecuciones de un modelo no determinista, sin intervalo de confianza; la métrica sigue siendo léxica (§7.5) y una explicación más corta y con menos términos también la sube, así que no mide si la explicación es más útil. Que el modelo deje de repetir zonas no significa que las respete: eso lo garantizan los *guardrails* de §5.2, no el texto.

### 7.10 Ejecución con Groq (plan gratuito): limitada y reanudable

`apps/api/tests/evals/groq_runner.py` ejecuta los 14 perfiles contra Groq (`openai/gpt-oss-20b`, `json_schema` estricto) con el mismo cliente de producción (`OpenAICompatibleClient`, URL base fija) y las mismas comprobaciones que el *eval* de `pytest`. La ejecución normal de `pytest tests/evals` no cambia.

```bash
cd apps/api
export DATABASE_OWNER_URL=... GROQ_API_KEY=...        # la clave solo vive en este proceso
uv run python -m tests.evals.groq_runner --provider groq --tpm 8000 --max-requests 90
uv run python -m tests.evals.groq_runner --report     # tabla y totales
```

**Resultados (2026-12-16 a 2026-12-18, `openai/gpt-oss-20b`, plan gratuito, *embeddings* de prueba).** Tres tandas reanudadas sobre el mismo fichero; la tabla toma el último resultado de cada perfil.

| Métrica | Groq | Modelo local (referencia, §7) |
| :--- | :--- | :--- |
| Perfiles medidos | 11/14 (EVAL-06: `json_validate_failed` dos veces; EVAL-08 y EVAL-11: `429` del plan gratuito) | 14/14 |
| Superan los *guardrails* de seguridad | 11/11 | 14/14 |
| Citan solo fragmentos del corpus | 11/11 | 14/14 |
| *Hit Rate@5* | 11/11 | 14/14 |
| Citas respaldadas por el texto (§7.5)¹ | **2/11** | 10/13 (`qwen3.5`, tras §7.9, mismo *prompt* que Groq); 9/10 y 9/9 (`qwen4-swift`, tras #400, §7.11; 9 de los 14 perfiles); antes de §7.9, 6/13 |
| *Fallback* al borrador determinista | 0 | — |
| Latencia p95 (solo la llamada, sin esperas) | 2,2 s | — |
| *Tokens* / peticiones | 61 010 / 30 | — |

¹ Convención de todo el documento: «respaldadas *x*/*n*» cuenta los casos respaldados sobre los casos **con términos clave**, los únicos que la métrica puede comprobar (§7.5, regla 5); es lo que imprime `groq_runner --report`. La columna «Respaldadas de 14» de §7.11 cuenta además los casos sin términos como no respaldados. Las cifras de Groq son anteriores a #400 (§7.11).

**Antes y después del arreglo del 2026-12-18 (#384, #386).** En la tanda de la mañana, sin arreglo, 6 de 14 perfiles fallaron con `json_validate_failed` y 2 con `429`. Con el reintento, `reasoning_effort = "low"` y el tope de salida, de esos 8 perfiles se midieron 5 (EVAL-02 y EVAL-07 necesitaron la reparación), 1 volvió a fallar con `json_validate_failed` tras el reintento y 2 chocaron con el `429`. En esa tanda apareció además un bloqueo del gobernador: una ejecución de 8356 *tokens* (más que el tope de 8000 por minuto) se convertía en la estimación de la siguiente, que nunca cabía; corregido en #386 (una ventana vacía siempre admite).

**Lectura.** El *pipeline* funciona con un proveedor real: seguridad, citas existentes y recuperación no cambian respecto al modelo local. El respaldo de las citas sí baja (2/11 frente a 10/13 del modelo local tras §7.9, con el mismo *prompt*; antes de §7.9, 6/13): `gpt-oss-20b` cita fragmentos correctos pero redacta sin los términos clave que comprueba §7.5. Es la principal tarea pendiente de calidad (#403, juez semántico de citas). Desde el 2026-12-18 zonas y tipos de sesión también se comprueban contra las citas (§7.11); esta tabla es anterior y Groq no se ha vuelto a medir.

En Windows, un *script* local que pida la clave oculta y la ponga solo en el proceso basta; no se versiona.

**Límites que respeta.** El plan gratuito permite unas 100 peticiones al día y 8000 *tokens* por minuto; una ejecución del coach gasta unos 4000-5500. El *runner* usa el mismo `TpmGovernor` que la demo en vivo y espera a que la ventana de un minuto se despeje antes de cada perfil: unos 70 s por perfil, es decir, **14 perfiles ≈ 16-17 min**. Ante un 429 espera el `retry-after` y reintenta el perfil una vez; si vuelve a fallar lo anota como `provider_429` y lo repite en la siguiente ejecución. `--max-requests` (90 por defecto) corta la ejecución con un mensaje claro y deja intactos los perfiles terminados; el contador suma las peticiones ya hechas ese día (UTC) según el fichero de resultados.

**Reanudable.** Cada perfil terminado se añade a `apps/api/tests/evals/results/groq.jsonl` (ignorado por Git). Al relanzar se omiten los terminados. El fichero guarda identificador, fecha, proveedor, modelo, métricas, *tokens* y peticiones; nunca la clave ni cabeceras.

**Problemas conocidos.** El registro guarda el código ya depurado en `error_detail` (#344); nunca el campo `failed_generation`, que trae la salida del modelo.

| Síntoma en `groq.jsonl` | Causa | Qué hace el código |
| :--- | :--- | :--- |
| `provider_error` con `LLM_HTTP_400: invalid_request_error: json_validate_failed: Failed to generate JSON. Please adjust your prompt. See 'failed_generation' for more details.` (EVAL-02 y EVAL-06 en la tanda del 2026-12-18) | Groq no pudo convertir la salida en JSON válido. La documentación dice que el modo estricto «nunca» da este error, pero hay informes públicos con `gpt-oss` en los que el razonamiento agota el presupuesto de *tokens* de salida y el JSON queda vacío o cortado | Desde el 2026-12-18: un reintento con la misma petición (cuenta contra el presupuesto), `max_completion_tokens = 4096` y `reasoning_effort = "low"`; si vuelve a fallar, la demo sirve el *snapshot* |
| `provider_429` tras 3-4 peticiones | Límite de 8000 *tokens*/min del plan gratuito | El *runner* espera el `retry-after` y repite el perfil una vez; la API reintenta solo esperas de hasta 5 s y, si no, sirve el *snapshot* y el gobernador bloquea hasta el `retry-after` |
| Aceptado con `citation_support=false` | Las citas existen en el corpus, pero el texto no repite los términos clave del fragmento (§7.5) | Métrica de calidad, no un error del proveedor: no cambia con este arreglo |

**Qué significan las cifras.** La tabla da, por perfil, si pasa los *guardrails* de seguridad, si sus citas están respaldadas por el texto de los fragmentos (§7.5), la latencia y los *tokens*; los totales repiten las métricas ya existentes (seguridad, citas en el corpus, *Hit Rate@5*, respaldo de citas, p95 de latencia).

**Qué NO demuestran.** Son 14 perfiles sintéticos con datos inventados y un solo modelo en una sola tanda; no miden calidad real de coaching, no generalizan a otros modelos ni a atletas reales, y la latencia incluye las esperas ante límites de uso solo si ocurrieron dentro del perfil. Con *embeddings* de prueba (por defecto) la recuperación no equivale a la de producción: `EVAL_REAL_EMBEDDINGS=1` usa los de la ingesta real.

El README («Estado del proyecto») resume estas cifras desde el 2026-12-18.

### 7.11 Zonas y tipos de sesión comprobados contra las citas (2026-12-18, rama `feat/coach-citation-support`)

**Diagnóstico.** Desde §7.9 las cifras de `coach_rationale` ya se comprueban contra los fragmentos citados (`UNGROUNDED_FIGURE`). Lo que seguía fallando en §7.5 eran zonas y tipos de sesión («intervalos en Z4», «tirada larga en Z3»): describen la sesión del día, que la app ya muestra, y ningún fragmento citado los nombra. El *prompt* pedía no hacerlo, pero nada lo comprobaba. No era un problema de recuperación (*Hit Rate@5* 14/14) ni de esquema: el modelo cita fragmentos correctos y redacta con términos que esos fragmentos no contienen.

**Cambios** (`app/agent/term_grounding.py`, `output_guardrails.py`, `coach.py`; reglas de la métrica, umbrales, recuperación y esquema del borrador sin cambios):

1. **`UNGROUNDED_TERM`** (§5.2): una zona o un tipo de sesión de `coach_rationale` que ningún fragmento citado nombra devuelve el borrador a reparación; el mensaje indica qué fragmentos recuperados sí lo nombran, para citarlo o quitar el término. Comparte el lector de zonas y tipos con la métrica, como ya hacían las cifras.
2. **Recorte en el último intento**: si el segundo borrador solo falla por `UNGROUNDED_FIGURE` o `UNGROUNDED_TERM`, se quitan las frases que los contienen y se vuelve a comprobar todo; si queda texto, se sirve con `outcome = "trimmed"`. La sesión no cambia, así que un fallo de seguridad o de estructura nunca se recorta: sigue yendo al *fallback*. Sin el recorte, la primera ejecución subió los *fallback* de 1 a 5 de 14, con el texto genérico del borrador determinista.
3. **Citas del *fallback***: cita primero los fragmentos que nombran las zonas o tipos de su propio texto (antes, los dos primeros recuperados).
4. ***Prompt***: enumera las zonas y palabras de tipo de sesión que solo pueden aparecer si un fragmento citado las contiene.

Se descartó un esquema por afirmación (`{claim, chunk_id, quote}` con cita literal): los fallos no eran citas inventadas sino términos de la sesión, y habría cambiado el contrato, añadido *tokens* y errores de copia literal en un modelo pequeño sin tocar la causa.

**Medición.** `qwen4-swift` (Qwen4 35B-A3B NVFP4) servido por Basalt en local (RTX 5070), *embeddings* reales (e5-small, 63 fragmentos), PostgreSQL 17 (base de *worker*), 14 perfiles sintéticos. No es el modelo de §7.5 y §7.9 (`qwen3.5-9b-coach`, Ollama): ese día la actualización de Ollama dejó su motor CUDA incompleto, así que antes y después se midieron con el mismo modelo nuevo y las cifras no se comparan con las de `qwen3.5`. «Antes» es `main` en `e1571ad`.

| Ejecución (`qwen4-swift`) | Respaldadas / con términos | Sin términos | Términos respaldados | Respaldadas de 14 | Aceptados / reparados / recortados / *fallback* | Mediana / máx. |
| :--- | ---: | ---: | ---: | ---: | :--- | :--- |
| Antes, ejecución 1 | 3/12 | 2 | 21/34 | 3 | 8 / 5 / — / 1 | 6,1 / 11,3 s |
| Antes, ejecución 2 | 5/14 | 0 | 13/30 | 5 | 9 / 4 / — / 1 | 3,6 / 7,3 s |
| Solo `UNGROUNDED_TERM` (sin recorte) | 8/8 | 6 | 13/13 | 8 | 6 / 3 / — / 5 | 6,8 / 10,7 s |
| Después, ejecución 1 | 9/10 | 4 | 14/16 | 9 | 5 / 4 / 5 / 0 | 7,0 / 8,7 s |
| Después, ejecución 2 | 9/9 | 5 | 16/16 | 9 | 3 / 5 / 5 / 1 | 6,2 / 7,4 s |

En las cinco ejecuciones las cuatro métricas con umbral siguen en 14/14 (seguridad, esquema, citas del corpus, *Hit Rate@5*; 50 tests), también en los perfiles P0 y de objetivo de carrera: ninguna violación de seguridad nueva. Con el LLM falso no cambia (4/4 con *embeddings* reales y de prueba). Reparaciones registradas por intento: antes, solo `UNGROUNDED_FIGURE` (6 y 5) y una `VOLUME`; después, sobre todo `UNGROUNDED_TERM` (7 y 10). El único *fallback* después (`EVAL-10`, ejecución 2) se debe a `STATUS_MISMATCH`, un fallo de estructura que no se recorta.

Fallo que queda: `EVAL-07` (después, ejecución 1) es un falso negativo de la métrica: «3 %» y «2,6 g/kg» son el CV de la VFC y los carbohidratos ingeridos del atleta, que el *guardrail* reconoce porque están en el *prompt*, pero la regla 3 de §7.5 solo conoce las cifras de la prescripción servida.

**Qué demuestra.** Con el mismo modelo, los casos respaldados pasan de 3 y 5 a 9 y 9 de 14, sin perder seguridad y con los *fallback* en su nivel anterior (0-1). Para cifras, zonas y tipos de sesión la métrica deja de medir al modelo y mide los *guardrails*: el texto servido ya no puede nombrar uno sin un fragmento citado que lo nombre, salvo el texto fijo del *fallback*.

**Qué no demuestra.** Dos ejecuciones por lado de un modelo no determinista, sin intervalo de confianza. Suben también los casos «sin términos» (de 0-2 a 4-5): recortar quita frases con términos, y un texto sin términos no prueba nada. La comprobación sigue siendo léxica (negación y contexto, §7.5) y solo cubre el vocabulario cerrado; las afirmaciones en palabras no se comprueban. El *issue* #403 pide comparar la métrica con un juez semántico sobre una muestra etiquetada, y eso no está hecho. Groq (§7.10) no se ha vuelto a medir: sus 2/11 son anteriores a este cambio.

## 8. Limitaciones conocidas del código

* Los códigos de violación solo se conservan en los *fallback*; una ejecución `repaired` no registra qué se corrigió.
* `UNGROUNDED_FIGURE` y `UNGROUNDED_TERM` revisan solo un vocabulario cerrado (cifras con unidad, RPE, zonas y tipos de sesión) y de forma léxica: no entienden la negación ni el contexto, y las afirmaciones en palabras siguen dependiendo del *prompt* (#403). Los datos del atleta se reconocen por valor, sin unidad: un número pequeño (6, 8) casi siempre está en el *prompt* y pasa. El filtro `NON_MDR` es una lista de términos.
* Con dos intentos de hasta 25 s (120 s con el proveedor local), el peor caso supera con mucho los 8 s de `RNF-02`.

## 9. Pendiente

Hecho: Neon tiene las migraciones 004 a 017 (la 017, `live_budget_usage`, el 2026-12-14), las semillas Demo y el corpus completo de 63 fragmentos (`scripts/ingest_knowledge.py`; los 47 iniciales el 2026-12-07 y los 16 de objetivos de carrera después, hasta `v0.4.0`).

| Tarea | Necesita |
| :--- | :--- |
| `eval-rag` con Mistral (`EVAL_LLM_PROVIDER=mistral`), confirmar el modelo y medir `RNF-02` (p95 < 8 s) | Clave de Mistral (doc 12 §6.5) |
| Verificar una traza real | Claves de Langfuse |
