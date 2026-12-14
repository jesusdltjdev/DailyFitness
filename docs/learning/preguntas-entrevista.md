# 40 preguntas de entrevista con respuesta

Respuestas de 3 a 5 líneas, basadas en este repositorio. Practica en voz alta y abre el archivo citado si dudas. Las que terminan en «Con más tiempo» son buenas para mostrar criterio.

## Visión general

**1. ¿Qué es DailyFitness en una frase?**
Una maqueta de app móvil de entrenamiento híbrido (carrera + gimnasio) que decide la sesión del día con un motor determinista y la explica con un Coach RAG con citas. Web en React que imita un iPhone, API en FastAPI, PostgreSQL con `pgvector` en Neon. Ver [00-mapa.md](00-mapa.md).

**2. ¿Cuál es la decisión de arquitectura más importante?**
Separar la lógica que decide (`apps/api/app/domain/`, Python puro) de todo lo demás. La seguridad del día la fija el dominio antes de que intervenga el LLM, y un test (`test_domain_imports_only_pure_modules`) impide que el dominio importe FastAPI, SQL o un LLM.

**3. ¿Por qué un monorepo con `apps/web` y `apps/api`?**
Un solo PR puede cambiar el contrato y el cliente a la vez, y el *job* `contracts` de CI comprueba que no se desalinean. Con dos repos habría que versionar el contrato aparte. Decisión en [ADR-002](../core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md).

**4. ¿Qué NO está construido?**
Cuentas de usuario, Apple Salud, Health Connect, app nativa ([ADR-003](../core/adr/ADR-003-mobile-react-native-final-app.md), solo diseño), modo oscuro y edición manual del plan. Groq (la demo) se comprobó con una ejecución real el 2026-12-14; ningún proveedor en la nube se ha medido a escala ni evaluado con `eval-rag`. Lo lista el [recorrido §5](../core/00-RECORRIDO-DE-ARQUITECTURA.md).

## Dominio

**5. ¿Cómo garantizas que el dominio es puro?**
`tests/unit/domain/test_guardrails_and_purity.py::test_domain_imports_only_pure_modules` parsea el AST de cada módulo de `app/domain/` y solo admite los módulos de `ALLOWED_IMPORTS` (una lista corta de la librería estándar más `app`). Si alguien importa `fastapi`, el test falla ([ejercicio 2](ejercicios.md)). Matiz honesto: admite todo `app`, así que `from app.db import …` pasaría; con más tiempo lo limitaría a `app.domain`.

**6. ¿Cómo se calcula la carga de entrenamiento?**
`app/domain/training_load.py`: TRIMP de Edwards para cardio (minutos por zona × número de zona), sRPE de Foster para la carga sistémica, y ACWR como cociente de dos EWMA (λ = 2/(7+1) y 2/(28+1)). La EWMA arranca con la media de la primera semana para no simular picos falsos.

**7. ¿Qué pasa si saltan varios avisos de seguridad a la vez?**
`safety_guardrails.py` aplica el límite más restrictivo de `LIMITS` (por ejemplo, anomalía grave → descanso; veto Z4-Z5 → Z1 y RPE 3). Los *flags* `P0_FLAGS` dejan el día sin entrenamiento. Probado en `test_each_veto_trigger_alone_caps_at_z1` y `test_severe_anomaly_forces_rest`.

**8. ¿Cómo se construye el plan inicial?**
`build_cold_start_plan` (`app/domain/cold_start_plan.py`) cuenta bloques de 4 semanas hacia atrás desde la fecha de carrera (`periodization.py`: 3 de carga + 1 de descarga), detalla solo los 7 primeros días, hace suave el Día 1 y evita dos días duros seguidos. Sin fecha, usa un bloque rodante ([ADR-012](../core/adr/ADR-012-objetivo-fecha-y-cadencia-del-plan.md)).

**9. ¿Por qué determinista y no «que lo decida la IA»?**
Porque es salud: una decisión que cambia entre ejecuciones no se puede auditar ni probar. El determinismo también permite *snapshots* reproducibles y caché. `test_same_answers_give_the_same_plan` lo fija.

**10. ¿Cómo validas entradas absurdas?**
`app/domain/numeric.py` valida rangos y lanza `DomainValidationError`. `app/main.py` la convierte en `422 INVALID_PROFILE_DATA`; en los planes, un `ValueError` se traduce a `422 INVALID_PLAN_ANSWERS` (`app/api/plans.py`).

## API

**11. ¿Qué significa que los *endpoints* de la demo son *stateless*?**
`/plans/preview`, `/plans/advance`, `/plans/replace-missed`, `/daily/decision` y `/nutrition/recalculate` reciben todo en el cuerpo y no tocan la base de datos. El navegador guarda las respuestas. Así, dos visitantes no se pisan ([ADR-011](../core/adr/ADR-011-maqueta-movil-conectada.md)).

**12. ¿Cómo impides el texto libre?**
Todos los contratos heredan de `StrictModel` (`app/schemas/base.py`, `extra="forbid"`) y usan enumeraciones cerradas. Un campo desconocido es un `422`. Así no hay vía para inyectar instrucciones al LLM (`RF-05`).

**13. ¿Qué *middleware* tiene la API y en qué orden?**
En `create_app`: límite de cuerpo de 64 KiB (`413`), `Cache-Control`, cabeceras de seguridad y CORS. El último añadido se ejecuta primero, así que CORS envuelve a los demás y un `413` sigue llegando a la web con sus cabeceras CORS (comentario en `app/main.py`).

**14. ¿Por qué `/docs` no existe en producción?**
`openapi_url` solo se define con `APP_ENV=local`; sin URL de esquema, FastAPI no monta `/docs` ni `/redoc`. Menos superficie pública. Los *smoke checks* de `deploy.yml` esperan `404` en ambos.

**15. ¿Cómo gestionas una base de datos suspendida?**
El *pool* se abre sin esperar (`pool.open(wait=False)`) y descarta conexiones muertas (`check_connection`). Si Postgres no responde, el manejador `database_unavailable` devuelve `503 DATABASE_UNAVAILABLE` en vez de un `500` (`app/main.py`).

## Base de datos y RLS

**16. ¿Qué es RLS y por qué lo usas?**
*Row-Level Security*: PostgreSQL filtra filas según políticas. Aquí la autorización vive en la base de datos (`001_initial_schema.sql`), así que un *bug* en un *router* no puede filtrar el perfil personal. Las tablas usan `FORCE` para que las políticas se apliquen también al dueño de la tabla.

**17. ¿Cómo sabe la política qué usuario es?**
`rls_transaction` (`app/db/session.py`) ejecuta `set_config('app.current_user_id', …, true)`. El `true` lo hace local a la transacción: al terminar, se borra y no se filtra a la siguiente petición del *pool*. Probado en `test_db03_context_does_not_survive_the_transaction`.

**18. ¿Qué pasa si alguien configura la API con el usuario propietario?**
`require_rls_role` se ejecuta al abrir cada conexión y la rechaza si el rol es superusuario o tiene `BYPASSRLS` (se saltan RLS incluso con `FORCE`) o es dueño de las tablas: la API solo debe correr como `dailyfitness_app` (`test_the_api_refuses_a_login_that_bypasses_rls`).

**19. ¿Cómo garantizas que la demo es de solo lectura?**
Tres capas: los *endpoints* de la demo no escriben; las políticas no dejan modificar filas `is_demo`; y el *trigger* `guard_demo_immutability` rechaza cualquier escritura sobre ellas. Tests `test_db01_*` y `test_valid_inputs_answer_and_write_nothing`.

**20. ¿Por qué `prepare_threshold: None` en el *pool*?**
Neon usa PgBouncer en modo transacción: cada transacción puede ir a otra conexión del servidor, y una sentencia preparada en una no existe en la otra. Desactivarlas evita errores intermitentes (comentario en `create_pool`).

## RAG

**21. Explica tu RAG en 30 segundos.**
Corpus propio en `knowledge/`, troceado por secciones y vectorizado sin conexión con `multilingual-e5-small` (384 dimensiones). En la petición no se calcula ningún *embedding*: el grafo elige plantillas de consulta ya vectorizadas, y una función SQL combina búsqueda vectorial (HNSW) y léxica (`tsvector` en español) con RRF. Ver [04-rag.md](04-rag.md).

**22. ¿Por qué HNSW y no IVFFlat?**
HNSW no necesita entrenar listas ni reconstruirse cuando crece el corpus, y da buen *recall* con baja latencia. Es una regla del proyecto, vigilada por `test_db06_only_hnsw_vector_indexes_exist`. Parámetros: `m = 16`, `ef_construction = 128`, `ef_search = 100`.

**23. ¿Qué es RRF y por qué no sumar puntuaciones?**
*Reciprocal Rank Fusion*: cada documento suma 1/(k + posición) en cada lista, con `k = 60`. Coseno y `ts_rank_cd` tienen escalas incomparables; RRF solo usa posiciones, así que no hace falta normalizarlas.

**24. ¿Funciona de verdad el índice HNSW?**
Con honestidad: con pocas decenas de fragmentos, PostgreSQL hace un recorrido secuencial y la búsqueda es exacta; el índice no se usa (doc 08 §4). El *recall* a escala solo está medido con vectores sintéticos (doc 08 §7.6). Con más tiempo: medir *recall@10* con un corpus real más grande.

**25. ¿Cómo sabes que las citas respaldan el texto?**
`tests/evals/citation_support.py` comprueba de forma léxica que los fragmentos citados contienen las cifras, zonas y tipos de sesión de la explicación. Con el modelo local: 6 de 13 casos respaldados (doc 08 §7.5). No entiende la negación. Con más tiempo: un juez semántico calibrado con anotaciones humanas.

## Coach y LLM

**26. ¿Qué hace cada nodo del grafo LangGraph?**
`evaluate_safety_guardrails` (límite del día desde el dominio), `synthesize_queries` (plantillas), `retrieve_evidence` (búsqueda híbrida, máximo 8 fragmentos) y `coach_and_guardrail` (borrador del LLM + validación). Están en `app/agent/graph.py`.

**27. ¿Qué pasa si el LLM devuelve algo inseguro?**
`output_guardrails.py` lo detecta (zona por encima del límite, términos médicos, identificadores internos…). Hay un intento de reparación con las violaciones; si vuelve a fallar, se sirve un borrador determinista que siempre pasa sus propios *guardrails* (`MAX_ATTEMPTS = 2` en `app/agent/coach.py`).

**28. ¿Y si el proveedor falla (clave mala, cuota)?**
No se tapa con el *fallback*: el error se propaga y la API responde `502` (`test_provider_errors_are_not_hidden_by_the_fallback`). Un *fallback* silencioso ocultaría un problema de configuración.

**29. ¿Por qué producción no llama a un LLM?**
Coste cero, latencia predecible y nada enviado a terceros. La demo sirve *snapshots* generados con el modelo local `qwen3.5-9b-coach` mediante `scripts/generate_demo_snapshots.py` ([ADR-005](../core/adr/ADR-005-demo-precomputed-local-llm-snapshots.md)). El modo *Live* responde `403 LIVE_COACH_DISABLED` fuera de local.

**30. ¿Qué es BYOK y cómo proteges la clave?**
*Bring Your Own Key*: el usuario trae su clave del proveedor. Viaja en la cabecera `X-LLM-API-Key`, se usa en esa llamada y nunca se guarda ni se registra; los errores del cliente no la incluyen (`test_client_errors_never_carry_the_key`). Con más tiempo: un proxy con cuotas para no exponerla al navegador.

**31. ¿Cómo cambiarías de modelo local a uno en la nube?**
Es configuración: `build_llm_client` (`app/agent/llm.py`) habla el protocolo compatible con OpenAI y solo cambia URL y modelo (`gemini`, `openai` o `local_openai_compatible`). Lo que falta es probarlo con llamadas reales y medir latencia; hoy está «Sin verificar» en el README.

## Web y contrato

**32. ¿Por qué un cliente generado y no `fetch` a mano?**
Si la API cambia un campo, `tsc` falla en la web. El esquema sale de FastAPI (`scripts/export_openapi.py`), `openapi-ts` genera `apps/web/src/api/generated/` y el *job* `contracts` falla si alguien olvidó regenerarlo ([ejercicio 9](ejercicios.md)).

**33. ¿Qué es la «costura de datos» del teléfono?**
La interfaz `PhoneDataSource`: las pantallas usan el *store* y el *store* usa una fuente de datos. `apiDataSource` llama a la API; `mockDataSource` sirve datos locales para tests. Permitió conectar la API pantalla a pantalla sin reescribir la UI.

**34. ¿Cómo evitas que una respuesta lenta pise a una más reciente?**
`completeOnboarding` en `MockStoreContext.tsx` incrementa un `requestId` antes de llamar y descarta la respuesta si, al volver, el identificador ya cambió. Con más tiempo: `AbortController` para cancelar también la petición.

**35. ¿Qué ve el usuario si la API cae?**
Un mensaje honesto en español y «Reintentar»; nunca un plan inventado. `apiDataSource` distingue `422` (validación) de red/5xx, y la E2E «API-down state on plan preview (503)…» lo comprueba (`apps/web/e2e/phone-main-flow.spec.ts`).

## Calidad, CI y despliegue

**36. ¿Qué comprueba CI antes de fusionar?**
Cinco *jobs* obligatorios: `privacy`, `api` (Ruff, migraciones reales, pytest con cobertura del dominio ≥ 90 %), `web` (Biome, `tsc`, Vitest, *build*), `contracts` y `compose` (pila completa + Playwright). Ver [07](07-ci-compose-e2e.md).

**37. ¿Cómo despliegas y cómo vuelves atrás?**
Manual por etiqueta: `deploy.yml` migra Neon, despliega API y web en Vercel y ejecuta *smoke checks*. Para volver: `vercel rollback` o redesplegar la etiqueta anterior; las migraciones son aditivas para que la API anterior siga funcionando (doc 12 §6.3-6.4).

**38. ¿Cómo proteges una API pública sin autenticación?**
Caché CDN de 5 minutos en lecturas Demo (`app/caching.py`), regla de 120 peticiones por minuto por IP en el *firewall* de Vercel, límite de cuerpo de 64 KiB, CORS cerrado y `/docs` oculto ([ADR-006](../core/adr/ADR-006-public-api-traffic-protection.md)).

## Privacidad y trabajo

**39. ¿Cómo tratas los datos de salud?**
Nunca en el repo ni en la demo: `tools/privacy-guard.sh` bloquea `.fit`, `.env` y claves en CI; el perfil personal solo existe en local y RLS lo oculta. Al LLM solo van campos numéricos de una lista cerrada, sin identificadores. Reconozco que quitar el nombre no anonimiza (doc 09 §2). Aviso de IA del Art. 50 en la tarjeta del Coach.

**40. ¿Qué harías con más tiempo?**
Medir HNSW con un corpus real grande; un juez semántico de citas; probar y medir un proveedor en la nube; cuentas reales con RLS por usuario autenticado en lugar del ajuste `app.current_user_id`; marcado legible por máquina del Art. 50.2; y la app nativa sobre la misma API ([ADR-003](../core/adr/ADR-003-mobile-react-native-final-app.md)).
