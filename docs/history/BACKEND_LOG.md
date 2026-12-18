# BACKEND LOG — DailyFitness

> **Área:** `apps/api` (FastAPI, `app/domain/`, LangGraph, PostgreSQL + `pgvector` con RLS, Garmin Personal API)  
> **Regla de mantenimiento:** Actualizar tras cada cambio en esquemas SQL, políticas RLS, contratos de la API o sincronización, y antes de cerrar un chat efímero.

---
## [2026-12-18] — #305 respaldo de citas: `app/agent/term_grounding.py` (lector de zonas y tipos de sesión compartido con `tests/evals/citation_support.py`), *guardrail* `UNGROUNDED_TERM` en `output_guardrails.term_violations` (indica los fragmentos recuperados que nombran el término; exento «descansar» si el atleta eligió descansar), `trim_ungrounded` y `outcome = "trimmed"` en `run_coach` cuando la corrección solo falla por cifras o términos sin respaldo, y citas del *fallback* por `supporting_ids`. Con `qwen4-swift` (Basalt) 3 y 5 → 9 y 9 de 14 casos respaldados, seguridad 14/14; doc 08 §5.2 y §7.11. Sin cambios de contrato ni del esquema del borrador.
## [2026-12-18] — Groq `json_validate_failed`: `OpenAICompatibleClient.retry_failed_generation` (solo Groq en `build_live_client`) reintenta una vez el `400` con código `json_validate_failed` dentro de `LIVE_RETRIES` y del plazo de 50 s (`_fits_deadline`); `max_completion_tokens = 4096` (`GROQ_MAX_COMPLETION_TOKENS`) y `reasoning_effort = "low"` para `openai/gpt-oss-*`; `DRAFT_SCHEMA` sale de `strict_json_schema(CoachDraft)` (`app/agent/strict_schema.py`, idéntico al literal anterior más el catálogo). Pruebas en `tests/unit/test_groq_structured_output.py` (400 real, 429, JSON cortado, presupuesto y *snapshot*). Docs 08 §5/§7.10, 12 §6.5, ADR-014. Sin cambios de contrato.
## [2026-12-18] — Auditoría Opus F-013: `PlanInputs.available_days` (de `training_weekdays` vía `fetch_training_goal` en `app/api/training_plan.py` y `build_plan_inputs(history, goal)`; sin objetivo, los 7 días), `PlanLimits.unavailable` y la regla `UNAVAILABLE_DAY` en `plan_rules._spacing_problems`; `drop_hard_days` pone en descanso los días libres no disponibles antes de sus dos pasadas (`rest_unavailable_days`) y el *fallback* usa `move_to_training_days` (`MOVE_ORDER`). *Prompt*: `plan_request.training_days` y una regla dura. Pruebas: `tests/unit/agent/test_plan_available_days.py` (modelo falso sin red, las 127 combinaciones de días × 3 niveles para el *fallback* y propiedad de Hypothesis para la reparación). Docs 10 §4 y 08 §5.2.
## [2026-12-18] — Seguimiento de F-003: `seed_demo_prescriptions.sql` regenera solo `demo-inicio` (plan de 4 semanas y las dos prescripciones) con `qwen4-swift` en Basalt por el cauce de `generate_demo_snapshots.py`; la serie del plan pasa de 1,0 / 1,05 / 1,05 / 0,7 a la del principiante (1,0 / 1,0 / 1,05 / 0,7), con 25/25 reglas de calidad; prueba `test_the_beginner_demo_follows_the_beginner_volume_curve`. Sin cambios de código ni de contrato; los otros tres perfiles no se tocan.
## [2026-12-18] — Auditoría de seguridad A-10: `pgvector/pgvector:0.8.7-pg17` fijada por *digest* (`sha256:b513c485…`, índice multiplataforma) en `compose.yaml`, `scripts/dev/worker-db.compose.yaml` y el servicio de `ci.yml`; CLI de Vercel de `deploy.yml` en versión exacta con `--ignore-scripts` y sin *lockfile* a propósito (en Linux solo instala `vercel` y `@vercel/vc-native-linux-x64`, fijados por el CLI; el *lockfile* traía `tar` 7.5.11 de paquetes opcionales de otras plataformas); SECURITY.md, docs 07, 08 y 12. Sin cambios de código de la aplicación ni de contrato.
## [2026-12-18] — Auditoría de seguridad A-7: `Settings.vercel` (variable `VERCEL`) y `trust_proxy_headers` deciden `proxy_headers_trusted`; `client_ip(request, trust_proxy=…)` ignora `x-real-ip`/`x-forwarded-for` si no se confía en ellas; `refuse_local_on_vercel` (`model_validator`) rechaza `APP_ENV=local` con `VERCEL`; aviso de arranque `client_ip_headers_untrusted` (`untrusted_proxy_in_production` en `app/main.py`). Pruebas en `test_client_ip.py`, `test_proxy_trust_settings.py` y `test_mistral_live_demo.py`. `.env.example`, doc 12 §6.5, ADR-014. Sin cambios de contrato.
## [2026-12-18] — Auditoría de seguridad A-9 (solo documentación): doc 12 §3 punto 3 (los `422` ya no repiten la entrada) y la viñeta «Sin claves» del README (la demo no admite claves propias; su única llamada a un modelo usa la clave del servidor). Sin cambios de código ni de contrato.
## [2026-12-18] — Auditoría de seguridad A-3: `budget_key` en `app/api/coach.py` normaliza la clave del tope por IP (IPv6 → su /64, `::ffff:` → IPv4, valor que no es dirección → par del *socket*); pruebas en `tests/unit/test_client_ip.py`; doc 12 §6.5 y ADR-014. Sin cambios de contrato.
## [2026-12-18] — Auditoría de seguridad A-5: `catch_unexpected` en `app/main.py` (el *middleware* más interno) convierte cualquier excepción no controlada en `500 INTERNAL_ERROR` y la registra con `logger.exception` (`unhandled_exception`), así que el `500` pasa por las cabeceras de seguridad, `X-Request-ID`, `no-store` y CORS; prueba en `tests/unit/test_app.py`; doc 12 §3.2. Sin cambios de contrato.
## [2026-12-18] — Auditoría de seguridad A-1: `DailyBudget.reserve` devuelve `budget_store_down` (nuevo valor de `Denial`) cuando el almacén falla y ya no tiene contador de respaldo en memoria (`_fallback` eliminado; la memoria solo existe sin base de datos); `refund` va solo al almacén. El almacén conserva su espera propia de 300 ms (`pool.connection(timeout)` + `statement_timeout`); no se añade un *pool* aparte (una conexión nueva a Neon puede tardar más de 300 ms y rechazaría la primera ejecución tras un reposo). Pruebas en `test_live_budget_store.py`, `test_live_budget_shared.py` (pool ocupado, dos instancias) y `test_mistral_live_demo.py`. ADR-014, docs 08 y 12, diagramas. Sin cambios de contrato.
## [2026-12-18] — Auditoría de seguridad: `tools/privacy-guard.sh` añade la forma `napi_…` (clave de la API de Neon) a las credenciales; caso nuevo en `tests/unit/test_privacy_guard.py`. Sin cambios de código de la API ni de contrato.
## [2026-12-18] — Pruebas de la API adoptadas del probador local (`tests/unit/test_training_plan_generate_errors.py`, `test_daily_decision_handler.py`, `test_garmin_fit_edges.py`, `test_live_budget_limits.py`, `test_profile_rules.py`, `test_problem_titles.py`, `test_coach_prescribe_live_paths.py` y casos nuevos en `test_garmin_sync.py`, `test_cu07_plans_preview_schema.py` y `test_rf14_training_plan.py`); se descartan los `xfail` de F-004/F-005 y las pruebas redundantes con las del dominio. Solo pruebas: sin cambios de código ni de contrato.
## [2026-12-18] — Auditoría Opus O-7: `app/domain/numeric.py` rechaza valores no finitos en los `require_*` (mismo `DomainValidationError`); pruebas en `tests/unit/domain/test_numeric_finite.py`; doc 02 §casos límite. Sin cambios de contrato.
## [2026-12-18] — Auditoría Opus: el respaldo determinista del Coach (`fallback_draft`) limita el rodaje suave que sustituye a un día doble bajo techo Z2/Z3 con `profile.max_run_min` (doc 11 §2.2), no solo con el volumen de la sesión; prueba de rejilla `tests/unit/agent/test_fallback_invariants.py` (el respaldo pasa siempre `check_draft`). Sin cambios de contrato.
## [2026-12-18] — Fix F-001 (QA nocturna): `tests/unit/test_privacy_guard.py` resuelve el `bash` de Git for Windows en Windows (el de `PATH` es el lanzador de WSL, código 127) y pasa la ruta de la guardia con barras; se omite solo si no hay ninguno; la guardia `tools/privacy-guard.sh` no cambia. Sin cambios de contrato.
## [2026-12-18] — Fix F-003 (QA nocturna): `periodize` recibe los factores de las 3 semanas de carga (`level_build_factors`, de `LEVEL_RULES`) y el principiante usa 1,0 / 1,0 / 1,05 / 0,7 como documenta el doc 10 §4.1 en la vista previa, el esqueleto, el semanal y las filas nuevas del plan rodante; intermedio y con experiencia no cambian; sin cambios de contrato OpenAPI. Pruebas en `test_beginner_volume_progression.py`.
## [2026-12-18] — Auditoría Opus O-3: `weekly_advance._next_week` limita el factor de una semana `taper` a `TAPER_FACTORS[0]` (0,75), sea cual sea el esquema del cliente; pruebas en `tests/unit/domain/test_advance_taper_cap.py`; tabla de CU-08 en el doc 02. Sin cambios de contrato.
## [2026-12-16] — ADR-013 reformulado como política aceptada (demo con Groq y datos inventados; proveedor UE con DPA antes del uso real; elección diferida hasta un disparador: primer usuario real, cuentas #311 o datos de Garmin fuera del equipo); coherencia en README, docs 09 y 12, ADR-003, ADR-015, índice de ADR y MASTER_INDEX; README con la sección «Verifica la metodología en 2 minutos» (solo documentación, sin cambios de código ni de contrato).
## [2026-12-18] — Auditoría Opus O-4: `max_run_minutes` ignora carreras grabadas de menos de 10 min (`MIN_CAP_RUN_MIN`) y pone el tope en 10 min como mínimo; pruebas en `tests/unit/domain/test_run_cap_floor.py` (la prueba de mutación del ruido de coma flotante pasa a un tope de 22 min); docs 10 y 11. Sin cambios de contrato.
## [2026-12-15] — Revisión previa a `v0.6.0`: el filtro no-MDR deja de bloquear cifras en `ml` (hidratación «500 ml de agua» y el VO2máx «60 ml por kilo y minuto» del fragmento `fuerza-economia-carrera`, que el coach puede citar); `mg`, `mcg` y `µg` siguen bloqueados. Dos casos `ok-` nuevos en el red team.
## [2026-12-15] — Red team del filtro no-MDR: 106 casos ES/EN en `tests/unit/agent/test_guardrail_redteam.py` (diagnóstico, medicación y dosis, dispositivo médico, trucos Unicode, inyección en el borrador, falsos positivos); el filtro bloquea ahora dosis en mg/ml, pastillas, antibióticos, receta médica, «dispositivo médico», «clínicamente validado» y descarta selectores de variación y CGJ.
## [2026-12-18] — Auditoría Opus O-1: `plan_rules.race_day_kind` (día de carrera y 2 siguientes en descanso; del 3.º al 7.º, los días duros pasan a `easy_run`) aplicado en `cold_start_plan._detail_day` (además, el gimnasio pesado pasa a `LIGHT_ROUTINE`) y en `plan_skeleton.build_plan_skeleton`; propiedad en `tests/unit/domain/test_race_day_rest.py` (5 objetivos × distancias × día de tirada × nivel); doc 10 §4 y nota del 2026-12-18 en ADR-012. Sin cambios de contrato.
## [2026-12-18] — Auditoría Opus O-2: `session_plans.session_limit_s` limita la sesión con un *flag* P0 a `min(20 min, prevista × 0,8)` (`P0_RECOVERY_MAX_S`, `P0_MIN_REDUCTION_PCT` derivado de `LIMITS`) y `check_draft` añade `P0_RECOVERY` (recuperación activa solo `Z1`); *prompt* del Coach actualizado; `test_worse_inputs_never_loosen_the_safety_decision` cubre el volumen; pruebas en `tests/unit/agent/test_p0_recovery_cap.py`; docs 02 (nota bajo la tabla, sin cambiarla) y 08. Sin cambios de contrato.
## [2026-12-14] — Re-auditoría de seguridad: el resumen de errores del proveedor LLM oculta también trozos de la clave (8 caracteres seguidos, sin distinguir mayúsculas, aunque vengan partidos por caracteres de control o invisibles), credenciales `Basic`, `Bearer:`/`bearer=` y claves `AIza…`, y solo examina los primeros 1000 caracteres del cuerpo; pruebas adversariales en `test_llm_error_redaction.py`.
## [2026-12-18] — Auditoría Opus O-5 y O-6 (solo documentación, comportamiento aceptado por el responsable): frontera del modo regreso en el doc 10 §4.1 y macros por encima de `kcal_today` en perfiles extremos en el doc 02 (grasa mínima). Sin cambios de código ni de contrato.
## [2026-12-14] — Re-auditoría de seguridad: el filtro no-MDR deja de bloquear «frecuencia cardiaca» (`cardiac` solo como palabra inglesa), corrige la regla «lesión cardiaca» (no casaba con tilde), normaliza el texto (NFKC, sin caracteres invisibles) antes de buscar y añade diabetes, asma, cáncer, tumor, epilepsia, insulina y dolor en el pecho.
## [2026-12-15] — Calidad del contrato OpenAPI: descripción en todas las rutas, ejemplos y descripciones de campo en `Problem`, Garmin, salud, niveles y nutrición; cliente regenerado; sin cambios de comportamiento.
## [2026-12-14] — Preparación de `v0.6.0`: versión única 0.6.0 (API, web, `uv.lock`, `openapi.json`), `CHANGELOG` con `0.5.1` y `0.5.2` fusionadas en `0.6.0` y todas las PR desde `v0.5.0`, estado del README con cifras re-contadas (1707 pruebas de la API, 227 web, 99 % del dominio) y lecciones del despliegue en los docs 07 y 12. Sin etiqueta ni *release* (borrador del propietario).
## [2026-12-14] — Segunda pasada de pruebas de mutación del dominio (diez módulos más: carga, HRV, progresión, niveles, objetivos de sesión, tendencias, puntuación, esqueleto y plan de arranque en frío): solo pruebas y `docs/backend/10-PRUEBAS_DE_MUTACION.md`; vivos restantes equivalentes, sin fallos reales.
## [2026-12-14] — ADR-013 (propuesta, sin decidir): comparativa con fuentes de proveedores de IA solo UE (Mistral, Scaleway, OVHcloud, IONOS, STACKIT) para la versión oficial; recomendación provisional, cambios de código y *checklist* go/no-go; solo documentación, el README sigue marcando el proveedor como decisión abierta.
## [2026-12-14] — Ejecución de `eval-rag` contra Groq (`tests/evals/groq_runner.py`): mismo cliente de producción y `TpmGovernor`, limitada por *tokens* y peticiones, reanudable por JSONL y con informe; doc 08 §7.10. Sin cambios en el *eval* de `pytest`.
## [2026-12-14] — Comprobador de integridad de la documentación (`tools/check-doc-links.mjs`, sin dependencias, *job* `docs` de CI informativo): enlaces relativos, *anchors* con *slugs* de GitHub y rutas citadas en código en línea; 18 hallazgos reales corregidos (referencias a pruebas E2E y ficheros retirados en el doc 02, ADR-001/008 y diseño). Los registros de `docs/history/` quedan exentos de la comprobación de rutas.

## [2026-12-14] — Presupuesto diario de la demo en vivo compartido entre instancias (migración 017 `live_budget_usage`, `UPSERT` atómico, solo HMAC diario de la IP, retención de 7 días, *fallback* a memoria con `budget_store_down` si la base de datos tarda más de 300 ms); el gobernador TPM sigue por instancia; doc 12.
## [2026-12-14] — Contrato de la API alineado con los validadores (hallazgo ST202 del fuzz): `weekly_load_au` con `ge=0`/`le=MAX_WEEKLY_LOAD_AU` por elemento (una sola constante, sin validador aparte) y `uniqueItems` (`UNIQUE_ITEMS`) en listas de días y *flags* de `plans/preview`, `replace-missed`, `daily/decision` y `TrainingGoal`; el *fuzz* activa `positive_data_acceptance` y solo tolera los 422 de reglas sin palabra clave JSON Schema (`today` ±1 día, validación cruzada, sesión perdida inválida); `openapi.json` regenerado, cliente web sin cambios; prueba web de los topes duplicados a mano (14 sesiones, 12 semanas).
## [2026-12-14] — Guarda de configuración de la demo en vivo: con ella activa, un tope diario (global o por IP) menor que las llamadas de una ejecución (4) registra un error al arrancar y `/ready` informa `live_demo: "misconfigured"`; `/health` no falla; doc 12.
## [2026-12-14] — Filtro no-MDR ampliado (raíces en inglés y españolas: fiebre, hipertensión, ansiedad, covid, `lesión cardiaca`…; `lesión` sola sigue permitida), `privacy-guard` con patrones `gsk_` y `vercel_` y listas blancas `.vercelignore` (API y web) en lugar de `.gcloudignore`, prueba del guard con clave falsa creada en ejecución, y nota en `plans.py`, `daily.py` y ADR-011: los *endpoints* *stateless* confían en `safety_flags` del cliente y no imponen seguridad.
## [2026-12-14] — Vigilancia sintética de la demo pública: `tools/smoke-prod.sh` (una sola llamada a `prescribe-demo` por ejecución), flujo `synthetic-monitoring.yml` cada 6 h con una incidencia `monitoring` que se abre, comenta y cierra sola, y `deploy.yml` reutiliza el guion; doc 12 §7.
## [2026-12-14] — Pruebas de mutación del dominio puro (solo pruebas y `apps/api/scripts/mutation_domain.py`, herramienta de desarrollo bajo demanda, no en CI): ocho módulos críticos pasan de 64-84 % a 90-100 % de mutantes muertos con 8 ficheros `test_mutation_*.py`; los mutantes vivos restantes son equivalentes.
## [2026-12-14] — Verificación de las 53 referencias de `knowledge/` contra PubMed y Crossref: metadatos correctos, sin retractaciones, sin cambios en el corpus (no hace falta reingestar); dudas de nivel de evidencia por documento en el informe del bus privado.
## [2026-12-14] — Fuzzing con Schemathesis (`tests/integration/test_api_fuzz.py`, `RUN_FUZZ=1`, doc `docs/backend/09-FUZZING_API.md`): 0 errores 5xx; el 400 de JSON mal formado pasa a estar documentado y `sleep_*_local` declara `local-date-time` (sin desfase de contrato).
## [2026-12-14] — Endurecimiento de *endpoints* públicos: caché TTL (5 min, 16 entradas) del *snapshot* de `prescribe-demo` y `411 LENGTH_REQUIRED` sin `Content-Length` o con `Transfer-Encoding`; doc 12 §4.2.

## [2026-12-14] — Presupuesto de la demo en vivo por llamadas al proveedor, gobernador de *tokens* por minuto (`LIVE_TPM_LIMIT`), reintento acotado tras 429 y motivo de cada vuelta al *snapshot* en el registro; docs 12 §6.5 y `CHANGELOG.md` 0.5.2.
## [2026-12-14] — Errores del proveedor LLM diagnosables (resumen seguro del cuerpo de error y cabeceras `retry-after`/`x-ratelimit-*` en el registro); `CHANGELOG.md` 0.5.2.

## [2026-12-14] — Proveedor en vivo de la demo: `groq` (solo servidor, `LIVE_PROVIDER=groq|mistral`, por defecto `mistral`), `ENABLE_LIVE_DEMO` y `LIVE_DAILY_BUDGET[_PER_IP]` con los nombres Mistral como alias, respaldo al *snapshot* ante cualquier excepción, valores de entorno sin BOM ni espacios; docs 09, 12, ADR-003, README y `CHANGELOG.md` 0.5.1.

## [2026-12-14] — Pruebas de propiedades del dominio, segunda tanda (`tests/unit/domain_properties/`, solo pruebas): esqueleto y avance semanal, reglas de plan y recolocación, decisión diaria y *guardrails* (monotonía, P0 = descanso), zonas FC, ayudantes numéricos y nutrición, con Hypothesis determinista (100 ejemplos). Ninguna propiedad reveló un error del dominio.

---
## [2026-12-14] — Preparación de `v0.5.0` (solo docs y versión): `CHANGELOG.md` con la sección 0.5.0, versión 0.5.0 en FastAPI/OpenAPI, `pyproject.toml` y `apps/web/package.json`, contratos regenerados, `README.md` con recuentos nuevos (1303 pruebas API, 180 web, 99 % de dominio) y sin notas «sin publicar», y presupuesto de Mistral de producción (3000 global, 40 por IP, `mistral-small-latest`) en los docs 08 §5.1.1 y 12 §6.5. Sin etiqueta ni despliegue.

## [2026-12-14] — Endurecimiento de CI y cadena de suministro (solo `.github/` y docs): acciones fijadas por SHA, permisos mínimos, `timeout-minutes`, `concurrency` solo cancela en PR, Dependabot agrupado (`uv`, `npm`, `github-actions`, `docker`), `security.yml` informativo (`pip-audit`, `pnpm audit`, Scorecard) y SBOM CycloneDX en `release.yml`. Sin cambios en los cinco *checks* requeridos. Doc 07 §7.

## [2026-12-14] — Proveedor `mistral` con clave de servidor para la demo pública (ADR-003). Nuevo `POST /api/v1/coach/prescribe-demo` (`prescribeDemo`): solo perfiles Demo, mismo grafo, RAG, esquema, *guardrails* y anclaje de cifras; `source_mode = live_server`, `llm_provider = mistral` (valores aditivos). Punto de acceso UE fijo, 20 s de *timeout* y un reintento; clave en `MISTRAL_API_KEY`, nunca BYOK ni en BD, *logs*, respuestas o web. *Kill switch* `ENABLE_MISTRAL_LIVE` (apagado por defecto) y presupuesto diario global y por IP (en memoria, por instancia); ante error o presupuesto agotado se sirve el *snapshot*. La web móvil carga la prescripción con este *endpoint*. Pruebas con transporte HTTP falso, test de contrato del cuerpo sin identificadores y prueba real opcional (`-m mistral_live`, omitida sin clave). `eval-rag` solo con el LLM falso. Sin llamadas reales ni despliegue. Coste estimado y pasos del propietario en doc 08 §5.1.1 y doc 12 §6.5: la demo empieza en el plan gratuito *Experiment* (sin coste, exclusión del entrenamiento activada, sin datos reales); el plan de pago con retención cero queda para la app final. Contrato y cliente web regenerados. Sin cambios de esquema.

## [2026-12-14] — Seguimiento de la auditoría y resumen en inglés (solo docs, más `info.version`): Neon tiene las migraciones 004 a 016, las semillas Demo y el corpus de 63 fragmentos (docs 02 §7 y 08 §9, README); `openapi.json` pasa a `0.4.0` (versión de la aplicación FastAPI, se subirá a `0.5.0` con la release); `ADR-002` pasa de «fuera del MDR» a intención declarada; nota del *Omnibus* marcada «revisar en cada release». El `README.md` abre con un resumen en inglés para lectores internacionales, con cifras del repo (1 279 pruebas de API, 244 web, 99 % de cobertura del dominio).


## [2026-12-14] — Día de gimnasio ligero para quien tiene gimnasio. Con foco Carrera, `gym=true` y los días de carrera llenando todos los días disponibles, un día de rodaje cede su sitio a 1 día de gimnasio ligero (superior, no cuenta como día duro), así que ningún usuario con gimnasio se queda sin él (decisión del propietario; `demo-fatiga` pasa de 0 a 1 día de gimnasio en las semanas 2-4, con 4 días de carrera). Dominio puro (`cold_start_plan.py`), prueba de regresión, propiedad Hypothesis y ADR-012 y doc 02 actualizados. Sin cambios de esquema ni de contrato.

## [2026-12-14] — Plataforma de la API (#215): errores `application/problem+json` (RFC 9457) con `detail` estable y tipados en `openapi.json`, `X-Request-ID`, registro de acceso JSON sin cuerpos, ids ni IP, `/ready` con comprobación de la base de datos y pruebas de CORS; doc 12 §3.2 (qué se verifica y qué no). La regla de 120/60 s/IP no cambia.

## [2026-12-14] — Historial semanal Demo y días de gimnasio de `demo-fatiga`. (1) Investigación: `demo-fatiga` no tiene gimnasio en las semanas 2-4 porque con foco Carrera los 5 días de carrera llenan sus 5 días disponibles y el gimnasio solo toma los días sobrantes; no es una reducción por fatiga ni un fallo. Regla documentada en ADR-012 y doc 02 (`CU-07`), con prueba de regresión en `test_plan_quality_days.py`; queda como pregunta al propietario si un corredor con `gym=true` debe reservar 1 día de gimnasio. (2) `build_demo_seed.py` añade a los 4 perfiles Demo 4 semanas inventadas (2026-10-26 a 2026-11-22) de sesiones previstas, hechas y perdidas, sin noches; `past_scale` por perfil mantiene `ACWR`, *Fitness Score*, monotonía y *flags* del día 14 idénticos, así que los *snapshots* LLM siguen valiendo. Nuevo `compute_plan_weeks` (dominio puro) y campo aditivo `weekly_history` en `GET /api/v1/users/{id}/dashboard` (hasta 12 semanas terminadas); contrato y cliente web regenerados. Corrección: la lectura de actividad para los niveles pasaba las 156 semanas como días hacia delante y solo miraba 28 días atrás. Sin cambios de esquema. Neon necesita volver a aplicar `seed_base.sql`.

## [2026-12-14] — Respaldo de las citas del Coach: *prompt* que pide explicar el porqué sin repetir la sesión y nombrar cifras, zonas o tipos de sesión solo si son datos del atleta o los enuncia un fragmento citado; *guardrail* `UNGROUNDED_FIGURE` (cifra con unidad o RPE que no es dato del atleta ni está en un fragmento citado → reparación), con el lector de cifras compartido con la métrica (`app/agent/figure_grounding.py`); corpus con cantidades en cifras (14 documentos, sin cambiar `chunk_id`). `qwen3.5-9b-coach`, 14 perfiles: 5/13 → 10/13 casos en dos ejecuciones, 0 *fallback*, métricas con umbral 14/14. Doc 08 §7.9. Sin cambios de esquema ni de contrato. Neon necesita volver a ejecutar `scripts/ingest_knowledge.py`.

## [2026-12-14] — Auditoría de honestidad de la documentación (solo docs): cada afirmación del `README.md` y de los documentos del índice contrastada con el código, `openapi.json`, la CI, GitHub y el despliegue de Vercel. Corregido: la vista móvil ya usa la API (`CU-06` a `CU-11` en `v0.4.0`; `CU-01`, `CU-04` y `CU-05` en `main`, sin publicar), 4 perfiles Demo, 16 migraciones, 63 fragmentos en lugar de 47, límite de frecuencia aplicado (doc 12), `v0.4.0` publicada sin `deploy.yml`, `[Unreleased]` del `CHANGELOG.md` y descripción del art. 50. Sin cambios de código, esquema ni contrato.

## [2026-12-14] — Pruebas de propiedades del dominio (Hypothesis, solo pruebas y dependencia de desarrollo): periodización, plan de arranque, recolocación y decisión diaria con entradas generadas (perfil determinista, 200 ejemplos). Ninguna propiedad reveló un error del dominio. Doc 07 §6.

## [2026-12-13] — Latencia de producción de los *endpoints* deterministas (solo script de desarrollo y docs): `apps/api/scripts/measure_endpoint_latency.py` (30 llamadas por *endpoint*, 1 por segundo, aborta ante 429, cuerpos inventados, sin LLM ni escrituras). Resultados en §7.8 del doc 08 y en «Sin verificar» del `README.md`: mediana 150-263 ms, p95 355-516 ms, todo 200, desde una conexión doméstica.

## [2026-12-13] — Preparación de la versión `v0.4.0` (solo documentación): `CHANGELOG.md` con la sección `0.4.0`, estado del proyecto del `README.md` (qué está conectado, cifras de §7.6 y §7.7 del doc 08, lo que sigue sin verificar), estado de `CU-06` a `CU-11` en el doc 02 y `MASTER_INDEX.md`. Sin cambios de código, esquema ni contrato.

## [2026-12-13] — Calidad del plan: día de gimnasio ligero (#200, decisión del propietario). Cuando el primer día de calidad choca con un día de gimnasio pesado, `cold_start_plan` lo convierte en la sesión ligera de tren superior (`LIGHT_ROUTINE` = `upper`: nunca pierna, no es día duro) en lugar de descanso; el deportista híbrido conserva sus 2 días de gimnasio. `plan_rules.light_gym_days` reconoce el día ligero en el plan de 4 semanas (día de fuerza junto a un día duro o justo después de un día de fuerza pesado); el Coach lo sirve con la plantilla de tren superior (`PlannedSession.upper_body`, título «Fuerza de tren superior», regla `LIGHT_GYM_DAY` sin pierna) y `expand_plan` le da menos kcal. `plan_quality` cuenta los días de gimnasio por semana. *Snapshots* regenerados con `qwen3.5-9b-coach` (4 planes aceptados): `demo-optimo` y `demo-doble` tienen 2 días de gimnasio en las semanas 2-4 (doc 03 §6). ADR-012 y doc 10 actualizados. Sin cambios de esquema ni de contrato. Neon necesita volver a aplicar `seed_demo_prescriptions.sql`.

## [2026-12-13] — Nueva ejecución de `eval-rag` con 14 perfiles sintéticos, `qwen3.5-9b-coach` (Ollama) y *embeddings* reales sobre `1e90e2b` (solo pruebas y docs): 14/14 en seguridad, esquema, citas y *Hit Rate@5*; 9 aceptados, 5 reparados, 0 *fallback*; mediana 5,3 s, máx. 11,0 s; respaldo de citas 6/13 casos (los mismos 7 fallan). Publicado en `docs/backend/08-RAG_ARCHITECTURE_EVAL.md` §7.7 y el README; umbrales sin cambios.

## [2026-12-13] — Recorrido de arquitectura e índice de ADR (solo documentación): `docs/core/00-RECORRIDO-DE-ARQUITECTURA.md` (diagrama, los 5 *guardrails* con archivo y prueba, flujo principal con *endpoint* y CU, tabla de verificación en 1 minuto y lista de lo no construido) y `docs/core/adr/README.md` (ADR 001-012). Enlazados desde `README.md` y `MASTER_INDEX.md`. Sin cambios de código, esquema ni contrato.

## [2026-12-13] — Medición de HNSW a escala (refs #188): `scripts/benchmark_hnsw.py` (solo desarrollo, base aislada) carga 47, 1 000, 10 000 y 50 000 vectores sintéticos de 384 dimensiones con los parámetros del índice real y mide *recall@10* frente a la búsqueda exacta, latencia p50/p95 (`ef_search` 40 y 100), plan y tiempo de construcción. Resultado: recorrido secuencial hasta 1 000 filas, índice desde 10 000; con ruido gaussiano el *recall* a 100 es 0,998 (1 000), 0,589 (10 000) y 0,237 (50 000), una cota pesimista. Tabla y límites en doc 08 §7.6. Marcador `benchmark` y prueba omitida sin `HNSW_BENCHMARK_DATABASE_URL`. Sin cambios de esquema ni de contrato.

## [2026-12-13] — Calidad del plan: descarga en el primer bloque largo y días de calidad (#191). `periodization.py` parte con una descarga un tramo inicial de 5-6 semanas de carga (3+D+2 o 2+D+2; ADR-012, aclaración); `cold_start_plan` elige la semana tipo junto con sus días de calidad (mueve el gimnasio y, si 7 días no admiten tantos días duros, quita un día de gimnasio pesado por el primer día de calidad); `plan_skeleton` pide 1 día de calidad por semana de carga (2 para experimentados con 5+ días de carrera); la rampa del +10 % baja también la descarga siguiente; `plan_quality` cuenta los días de calidad por semana. *Snapshots* regenerados con `qwen3.5-9b-coach` (4 aceptados): descarga en los 4 perfiles y días de calidad en las semanas 2-4 de `demo-optimo`, `demo-fatiga` y `demo-doble` (doc 03 §6). Sin cambios de esquema ni de contrato. Neon necesita volver a aplicar `seed_demo_prescriptions.sql`.

## [2026-12-13] — *Snapshots* Demo de los 4 perfiles sobre el esqueleto determinista (ADR-012): `generate_demo_snapshots.py` cubre `demo-inicio`; la estructura del plan sale de `app/domain/plan_skeleton.py` (periodización + patrón semanal de `cold_start_plan`, que expone `week_pattern`) y el modelo solo elige el enfoque de las semanas de carga y las citas (`app/agent/skeleton_plan.py`); rampa de +10 % aplicada por código. Métrica de calidad del plan en `app/domain/plan_quality.py` (subida semanal, descarga, puesta a punto, días duros seguidos, tirada larga en su día) con cifras por perfil en el doc 03 §6. `seed_demo_prescriptions.sql` regenerado con `qwen3.5-9b-coach` (4 aceptados). Sin cambios de esquema ni de contrato. Neon necesita volver a aplicar `seed_demo_prescriptions.sql`.

## [2026-12-13] — Cuatro perfiles Demo con objetivo (refs #158): `build_demo_seed.py` añade el objetivo, la fecha de carrera, los días, la tirada larga y el gimnasio a `demo-optimo` (10K, 2027-04-18), `demo-fatiga` (media, 2027-03-21) y `demo-doble` (Hyrox, 2027-05-09), y el perfil nuevo `demo-inicio` (5K de principiante, sin fecha, 14 días de historial inventado) que sustituye al escenario `missed_session` (decisión B7). `seed_base.sql` regenerado (idempotente, las filas de los otros tres no cambian) y pruebas actualizadas (4 perfiles, objetivo, escritura rechazada). Sin cambios de esquema ni de contrato. Neon necesita volver a aplicar `seed_base.sql`; `demo-inicio` no tiene plan ni prescripciones guardados.

## [2026-12-13] — Tres *endpoints* *stateless* del plan: `POST /api/v1/plans/advance` (`advancePlan`, `CU-08`), `POST /api/v1/plans/replace-missed` (`replaceMissedRun`, `CU-10`) y `POST /api/v1/daily/decision` (`decideDaily`, `CU-09`). El navegador envía el plan, la semana o la decisión como enumerados cerrados y números (`extra="forbid"`); la API responde en códigos (el texto en español vive en la web) y no escribe nada. `422` por campo extra, valor fuera de rango (duración 0-120 de 5 en 5, carga semanal 0-20 000 AU [P], minutos por sesión ≤ 360 [P]), esquema no consecutivo, fecha de carrera sin objetivo de carrera, día perdido sin sesión o que no es carrera, `keep_plan` o alternativa incompleta; los errores del dominio se traducen a `INVALID_PLAN_ADVANCE`, `INVALID_MISSED_SESSION` e `INVALID_DAILY_DECISION`. Sin base de datos ni LLM; `no-store` y bajo la regla de 120 peticiones/min de `ADR-006`. Contrato y cliente web regenerados (refs #160, #161, #162).

## [2026-12-13] — Métrica *Citation support* en `eval-rag` (`tests/evals/citation_support.py`): comprobación léxica y determinista de que cifras, RPE, zonas y tipos de sesión de `coach_rationale` aparecen en los fragmentos citados; cifras propias del atleta aparte. Se informa sin umbral. LLM falso: 0/4 con *embeddings* de prueba, 4/4 con reales; `qwen3.5-9b-coach` local, 14 perfiles: 6/13 casos y 21/33 términos (fallan `EVAL-02`, `04`, `06`, `08`, `11`, `12`, `13`). Doc 08 §7.5 y README actualizados. Sin cambios de esquema ni de contrato

## [2026-12-13] — `POST /api/v1/plans/preview` (`previewPlan`, `CU-07`): vista previa *stateless* del plan inicial en frío. Entrada: respuestas cerradas de `CU-06` más el «hoy» del navegador (±1 día) y *flags* de seguridad opcionales (un P0 deja hoy en descanso); `extra="forbid"`. `422` con día de tirada fuera de los días, fecha pasada o a más de 2 años [P], objetivo de carrera con enfoque Salud o Músculo, o tirada ausente en Carrera e Híbrido. Respuesta en códigos (el texto en español vive en la web): 4 semanas, 7 días y *flags* `short_notice`, `few_days` y `safety_adjusted_today`. Sin base de datos ni LLM; `no-store` y bajo la regla de 120 peticiones/min de `ADR-006`. `decision_for_flags` extraída en `safety_guardrails.py`; contrato y cliente web regenerados (refs #159).

## [2026-12-13] — `CU-10` (dominio): `app/domain/replacement.py` recoloca una carrera perdida al primer día libre posterior de la misma semana o la descarta (tope de volumen, duro tras duro, veto, sin hueco); sin amontonar, sin devolver volumen, gimnasio intacto. Solo dominio; sin API ni web. Refs #162.

## [2026-12-13] — Esqueleto de periodización en `app/domain/periodization.py` (ADR-012): bloques de 4 semanas contados hacia atrás desde la fecha de carrera (3 de carga + 1 de descarga), puesta a punto de 1 semana (5K, 10K) o 2 (media, maratón, Hyrox), plazos mínimos con aviso «plazo corto» y tope de +10 % de volumen, y ciclo rodante 3+1 sin fecha. Dominio puro y determinista; sin cambios de esquema ni de contrato.

## [2026-12-13] — Plan inicial en frío (`CU-07`) en `app/domain/cold_start_plan.py`: respuestas cerradas de `CU-06` → esquema de 4 semanas (enfoque por semana desde la periodización: calibración, carga, descarga o puesta a punto) y 7 días detallados desde hoy. Día 1 siempre suave; principiante solo Z2 la primera semana; gimnasio de un único reparto por bloque (cuerpo completo 2-3 días, torso/pierna desde 4); nunca dos días duros seguidos; aviso «pocos días» con menos de 3 días; el veto de hoy se respeta con `blocked_kinds_today`. Recuentos y umbrales son convención [P]. Dominio puro; sin cambios de esquema ni de contrato (issue #159).

## [2026-12-13] — Migración `016_training_goal.sql` (aditiva, nulos en filas antiguas): objetivo cerrado (`5k`, `10k`, `half`, `marathon`, `hyrox`, `general_fitness`), fecha de carrera opcional, días de entrenamiento, día de tirada larga y gimnasio en `users`, con *checks* de coherencia; `GET/PUT /users/{id}/training-goal` (`getTrainingGoal`, `setTrainingGoal`; `422` fuera de reglas, `403` en la Demo) y cliente web regenerado. Base de `CU-06`. Neon necesita la migración antes de publicar (rama `feat/profile-goal-schedule`).

## [2026-12-13] — Esqueleto de periodización en `app/domain/periodization.py` (ADR-012): bloques de 4 semanas contados hacia atrás desde la fecha de carrera (3 de carga + 1 de descarga), puesta a punto de 1 semana (5K, 10K) o 2 (media, maratón, Hyrox), plazos mínimos con aviso «plazo corto» y tope de +10 % de volumen, y ciclo rodante 3+1 sin fecha. Dominio puro y determinista; sin cambios de esquema ni de contrato.

## [2026-12-13] — Corpus de objetivos de carrera (#175): 4 documentos `knowledge/objetivo-*.md` (5K, media maratón, maratón, Hyrox; 16 fragmentos, fuentes con PMID comprobado), 4 plantillas `race_goal_*` con *embeddings* e5 de 384d por `ingest_knowledge.py`, `CoachContext.goal` opcional (plantilla detrás de la de la sesión) y perfiles `EVAL-11` a `EVAL-14`. *Hit Rate*: 14/14 con *embeddings* reales y 13/14 con los de prueba (falla `EVAL-12`); umbrales sin cambios. Sin cambios de esquema ni de contrato HTTP. Neon necesita volver a ejecutar la ingesta antes de usar las plantillas nuevas.
## [2026-12-13] — Avance semanal del plan (`CU-08`) en `app/domain/weekly_advance.py`: detalla la semana siguiente y desliza el esquema; factor = mínimo entre esquema, nivel y `ACWR` (doc 10), tope de +10 % sobre la semana de carga terminada, descarga 0,7 tras 3 semanas de carga, puesta a punto según periodización, sin subir la carga tras una semana sin cumplir (menos de la mitad de sesiones) y con menos de 4 semanas de historial el factor no pasa de 1,0. Solo dominio puro; sin cambios de esquema ni de contrato (refs #160).

## [2026-12-13] — Esqueleto de periodización en `app/domain/periodization.py` (ADR-012): bloques de 4 semanas contados hacia atrás desde la fecha de carrera (3 de carga + 1 de descarga), puesta a punto de 1 semana (5K, 10K) o 2 (media, maratón, Hyrox), plazos mínimos con aviso «plazo corto» y tope de +10 % de volumen, y ciclo rodante 3+1 sin fecha. Dominio puro y determinista; sin cambios de esquema ni de contrato.

## [2026-12-13] — `CU-09` (dominio): `app/domain/daily_decision.py` resuelve aceptar o rechazar la sugerencia diaria con veto: el día propuesto nunca supera el límite de seguridad, etiqueta «Ajustado por seguridad», marca «contra la recomendación» si lo registrado excede el límite, plan guardado intacto y errores tipados (`422` en la API) para decisión, duración (0-120 de 5 en 5) y alternativa. Sin endpoint, esquema ni contrato (refs #161).

## [2026-12-13] — `AGENTS.md` §1: modos de delegación documentados (chat hijo ramificado por defecto, trabajador Orca, subagente solo para investigación corta). Solo documentación; sin cambios de esquema ni de contrato.

## [2026-12-13] — `CU-06` a `CU-11` (maqueta móvil: onboarding, plan en frío, avance semanal, aceptar o rechazar con veto, sesión no realizada, configuración) escritos en el documento 02 §5 con las respuestas del propietario y los tableros Penpot verificados; issues bajo `v0.4.0`. Solo documentación; sin cambios de esquema ni de contrato.

## [2026-12-13] — Registrados `ADR-011` (la web como maqueta del iPhone, demo *stateless*, solo el perfil personal persiste) y `ADR-012` (objetivo cerrado, fecha opcional, bloques 3+1 hacia atrás, puesta a punto y plazos mínimos como convención, sin la palabra «mesociclo» en la interfaz); nota de resolución en `ADR-003` §4. Solo documentación; `CU-06` a `CU-10` siguen retenidos.

## [2026-12-13] — Latencia del Modo Live medida con el modelo local (`qwen3.5-9b-coach`, 20 llamadas): frío 7,4 s; caliente p50 5,1 s, p95 11,1 s. Script solo de desarrollo `scripts/measure_live_latency.py` con su test unitario; README y doc 08 actualizados. Sin cambios de esquema ni de contrato

## [2026-12-13] — `eval-rag` con el modelo local real (`qwen3.5-9b-coach` por Ollama) y *embeddings* reales: 10/10 en seguridad, esquema, citas y *Hit Rate@5* (7 aceptados, 3 reparados, 0 *fallback*; mediana 4,3 s por prescripción). Resumen JSON opcional `EVAL_REPORT_PATH`; CI y umbrales sin cambios. Doc 08 §7.3 y README actualizados. Sin cambios de esquema

## [2026-12-13] — El plan de 4 semanas respeta la decisión de seguridad de hoy: regla `SAFETY_LIMIT` en `plan_rules` (`blocked_kinds_today`, `PlanLimits.today`), reparación a descanso o rodaje suave, `today_cannot_be` en el *prompt* del plan y `P0_FLAGS` movido al dominio. Sin cambios de esquema ni de contrato. Los planes Demo guardados no se regeneran.

## [2026-12-08] — Constructor de rutinas de gimnasio (`RF-16`, `PC_09`): migración `015_gym_routines.sql` (aditiva), `.../routines` (CRUD, `start`), `routine-order`, `routine-suggestions`, `from_routine` / `against_advice` en las sesiones y 2 rutinas Demo sembradas. Neon necesita la migración y el *seed* antes de publicar (rama `jesusdltjdev/df-routines-api`).

## [2026-12-08] — `DELETE .../runs/{run_id}/interval` («volver a automático»): migración `014_auto_interval_result.sql` (aditiva), CORS admite `DELETE`, cliente regenerado. Neon necesita la migración antes de publicar (rama `jesusdltjdev/df-intervals-web`).

## [2026-12-08] — «Descanso total» elegido ya no se presenta como descanso programado (`CHOSEN_REST`), el plan casi válido del modelo se repara por código antes de la plantilla (máximo 4 días) y *snapshots* Demo regenerados con `qwen3.5-9b-coach`: el plan de `demo-optimo` vuelve a ser del modelo. Pendiente: volver a sembrar Neon (`seed_demo_prescriptions.sql`) y rehacer la captura del calendario (rama `fix/demo-coach-wording-and-plan-check`).

## [2026-12-08] — Un solo PostgreSQL compartido para los *workers* (`scripts/dev/worker-db.sh` / `.ps1`: plantilla `df_template` y copias `df_<nombre>`) con API y web nativas, para no agotar la memoria de Docker Desktop; `compose.yaml` y CI sin cambios (rama `chore/shared-worker-db`).

## [2026-12-08] — Series por velocidad y marca manual (migración `013`, `PUT .../runs/{run_id}/interval`), series + gimnasio = día duro (plan y Coach) y GAP informativo en el detalle de carrera (documento 13 §6)

## [2026-12-08] — Registro de peso, objetivo (`goal_delta_kcal`) y perfil personal editable: migración `012_weight_log.sql`, `GET/PUT weight-log`, `PUT goal`, `PUT profile`, reglas en `services/profile.py` y `domain/body_composition.py`; Demo `403` (rama `feat/weight-goal-profile`). Neon necesita la migración antes de publicar.

## [2026-12-08] — Niveles del atleta por disciplina (`beginner` / `intermediate` / `experienced`): migración `011_athlete_levels.sql` (aditiva; `NULL` sigue siendo `experienced`), módulo puro `app/domain/athlete_level.py` (subida por constancia, bajada solo con datos, bloqueo de 12 semanas, modo regreso, tope de carrera del 110 %), reglas del plan, plantillas, *prompts* y *fallback* por nivel, `GET/PUT /users/{id}/levels[/{discipline}]` y `POST .../undo` (sustituyen a `PUT /runner-level`), cliente web regenerado; niveles fijos en la semilla Demo (`demo-doble` intermedio). Pendiente: aplicar la migración y la semilla en Neon y regenerar los *snapshots* Demo (rama `feat/athlete-levels`).

## [2026-12-08] — Fuerza del reloj sin RPE guardada «sin valorar» (migración `010`, `PUT .../strength-sessions/{workout_id}/rpe`, fuera de toda cifra de carga hasta valorarla, la sincronización no pisa la valoración) y rangos de Salud en `app/domain/health_bands.py` (documento 02 §2.9, rama `feat/unrated-gym-and-health-ranges`).

## [2026-12-08] — Decisiones tras la auditoría del motor (#85): proteína 1,6–2,2 g/kg (2,4 en déficit; migración `009` que ajusta sin borrar), `low_confidence` en la VHR (<4 noches/7 días), reposición post-entreno solo con otra sesión en <24 h, redondeo *half-up* en progreso/carreras/récords y semilla Demo regenerada (rama `fix/math-audit-followups`)

## [2026-12-08] — Récords personales y nombres de sesión deterministas (documento 02 §2.8): `records` en `GET /history`, `name` en carreras y fuerza, y repeticiones de las series en `run_detail` sin migración. Semilla Demo regenerada: **volver a sembrar Neon** para ver «Series 8 × 2 min» (rama `feat/history-records-names`).

## [2026-12-08] — Protección de la API pública: caché CDN de 5 min en las lecturas Demo (`app/caching.py`, resto `no-store`), `/docs`, `/redoc` y `/openapi.json` fuera de producción y regla de límite de frecuencia preparada sin aplicar (documento 12 §4.1, rama `fix/api-traffic-protection`).

## [2026-12-08] — Datos Demo coherentes: calendario y Coach con los mismos minutos, *snapshots* regenerados y sin filas antiguas (rama `fix/demo-data-consistency`)
- **Causa del 50/45 min de `demo-optimo`:** era código, no datos. `session_plans._quality` descartaba los minutos que no completaban una repetición (calidad de 50 min → 45; series de 45 → 40,5). Ahora se suman a la vuelta a la calma.
- **Tirada larga la víspera de la calidad:** la semilla del repositorio ya estaba corregida (#51); una prueba lo fija. Si la demo publicada aún la muestra, son filas antiguas de Neon.
- **`seed_demo_prescriptions.sql`:** borra primero los planes y prescripciones de los 3 perfiles Demo, en la misma transacción.
- **Regenerado con `qwen3.5-9b-coach`:** `demo-doble` ya es `maintain_plan`; las demás decisiones y *flags* no cambian. El plan de `demo-optimo` es el *fallback* determinista (el modelo fallaba `INTENSITY_DAYS` en la descarga).
- **Pendiente:** volver a sembrar Neon (`seed_base.sql` y `seed_demo_prescriptions.sql`).

## [2026-12-08] — Las carreras de Garmin con series ya se marcan `is_interval`: al menos 3 repeticiones separadas por vueltas de recuperación en el FIT (nivel 1 del documento 13, sin umbrales de velocidad); volver a sincronizar corrige las filas guardadas (rama `fix/garmin-interval-flag`).

## [2026-12-08] — Auditoría del motor matemático frente al documento 02: todas las fórmulas y los TC-01..TC-17 coinciden; se fijan con pruebas los valores límite (umbrales exactos, datos ausentes, divisiones por cero, semanas de lunes a domingo). Única corrección: `speed_cv` aplicaba el tope de 1.0 después de redondear y dejaba pasar 1.00001 como 1.0 (`apps/api/app/domain/running_efficiency.py`, rama `fix/domain-spec-audit`).
## [2026-12-08] — `EVAL-05`: la sesión prevista sin cambios es `maintain_plan` (rama `fix/eval05-modify-intensity-label`)
- **Causa:** con `HYBRID_SPACING`, `planned_session.session` ya llega sin pierna y el *flag* no fija tope de zona, RPE ni volumen. El modelo local (`qwen3.5-9b-coach`) servía esa misma sesión, pero la etiquetaba `modify_intensity` («restricción de espaciado híbrido»). El *prompt* decía «`maintain_plan` cuando la decisión de seguridad no la restringe» y ningún *guardrail* comprobaba la etiqueta. El motor, los límites y el *fallback* (que da `maintain_plan`) ya cumplían los documentos 02 y 08.
- **Qué se cambió:** `STATUS_MISMATCH` rechaza `modify_intensity` cuando el contenido es idéntico a la sesión prevista; el *prompt* aclara que `HYBRID_SPACING` y `REDS_FLOOR` no limitan y que servir la sesión prevista es `maintain_plan`. Sin cambios en límites de seguridad.
- **Verificado:** `demo-doble` (`planned_workout`) con Ollama local: `main` da `modify_intensity`; la rama da `maintain_plan`, aceptado al primer borrador.
- **Pendiente:** el *snapshot* publicado de `demo-doble` sigue en `modify_intensity` hasta regenerar `seed_demo_prescriptions.sql` y volver a sembrar.
- **Archivos afectados:** `apps/api/app/agent/output_guardrails.py`, `apps/api/app/agent/coach.py`, `apps/api/tests/unit/test_coach_agent.py`, `docs/backend/08-RAG_ARCHITECTURE_EVAL.md`, `docs/history/BACKEND_LOG.md`

## [2026-12-08] — La movilidad de recuperación bajo un *flag* P0 no dura más que la sesión planificada: un rodaje previsto de 15 min ya no pasa a 20 min de movilidad (`apps/api/app/agent/session_plans.py`, rama `fix/api-p0-mobility-fallback`).

## [2026-12-08] — En un día pasado manda la sesión registrada sobre el plan anotado: unos intervalos registrados en un día planificado como rodaje suave ya impiden otro día duro al siguiente (`apps/api/app/services/training_plan.py`, rama `fix/api-plan-recorded-past-day`).

## [2026-12-08] — Investigación de detección de intervalos y ritmo ajustado por pendiente
- Claude Code (worker): propuesta en `docs/core/13-RUN_ANALYSIS_RESEARCH.md`, sin código. Hallazgo: la sincronización Garmin no escribe `is_interval`, así que el plan nunca ve una carrera real como `interval_run`.

## [2026-12-08] — Verificación de fuentes del corpus `knowledge/`
- **Chat / Contexto origen:** Claude Code (worker), rama `fix/knowledge-fact-check`.
- **Qué se comprobó:** los 20 documentos frente al *abstract* de PubMed de sus 32 referencias (y el texto completo de Watson 2015 y Jeukendrup 2014 en PMC). Los 32 PMID corresponden a su cita y todos los DOI resuelven en doi.org.
- **Qué se cambió:**
  - Afirmaciones que las fuentes no respaldan, ahora corregidas o marcadas como «Criterio de DailyFitness»: «en un rodaje corto y suave no hace falta tomar nada» (carbohidratos), «fatiga» como causa de deriva (hidratación), «descargar ante un pico» (COI), la sesión de calidad rodeada de rodajes fáciles (polarizado), la descarga ante fatiga (*tapering*), subir series de forma gradual (volumen) y el descanso planificado (sobreentrenamiento).
  - sRPE: Foster 2001 validó el método en ciclismo y baloncesto, no en carrera ni fuerza; el texto ya no lo da por demostrado en todos los deportes.
  - ACWR: el texto decía que la app lo usa «solo como indicador descriptivo», pero `safety_guardrails.py` y `plan_rules.py` lo usan para moderar la carga. Ahora lo dice así, sin predecir lesiones.
  - Desacoplamiento > 8 %: solo en corredores con experiencia (decisión del 2026-12-07).
  - Wilson 2012: «la potencia fue la capacidad más afectada» se precisa a la única con diferencia significativa; la frase sobre metaanálisis recientes ahora cita a Schumann 2022.
  - Fuerza: la posición del ACSM de 2009 se sustituyó en 2026 (Currier et al., PMID 41843416, que dice actualizarla). `progresion-fuerza-acsm.md` se basa ahora en la de 2026 (recomendaciones comunes para todos los niveles, ≥ 80 % de 1RM, 2 o 3 series, ≥ 2 sesiones por semana, ≥ 10 series semanales para hipertrofia) y deja la de 2009 como referencia anterior, con su regla del 2 al 10 %. Total: 35 líneas de referencia (antes 33) y 33 PMID distintos.
  - Citas: Walsh 2021;55(7):356-368 (antes «2020») y DOI de Foster 2001 (antes vacío).
  - Los títulos `##` no cambian, así que los `chunk_id` siguen siendo los mismos (47).
- **Pendiente:** volver a ejecutar `scripts/ingest_knowledge.py` en Neon para actualizar contenido, *embeddings* y referencias. El documento 08 §2.1 dice «33 líneas de referencia»; ahora son 34.

## [2026-12-08] — La ingesta del corpus en Neon ya está hecha
- Claude Code (worker): el documento 08 §9 deja de darla por pendiente. Se ejecutó el 2026-12-07 con `scripts/ingest_knowledge.py` (47 fragmentos), según confirma el chat coordinador.

## [2026-12-08] — Documentación alineada con el código
- **Chat / Contexto origen:** Claude Code (worker) — rama `jesusdltjdev/df-docfix`
- **Qué se cambió (solo documentación):** documento 08 (12 plantillas, 120 s con el proveedor local, *snapshots* cargados en Neon), documento 05 (`half_splits` y series de fuerza del reloj), `ADR-002` (sin TanStack Query, SQLAlchemy ni SDK de Langfuse), API en Vercel en el documento 03 y `RNF-01`, contraseña del rol en `GLOBAL_LOG.md` y `exports/` como carpeta local en el índice.
- **Archivos afectados:** `docs/`.

## [2026-12-08] — Las carreras Demo traen recorrido GPS inventado (bucle sintético en un parque público), parciales por kilómetro, series y datos por mitades en las mismas columnas que la sincronización Garmin (`scripts/demo_run_recording.py`); mismas decisiones y *flags*; requiere re-ejecutar `seed_base.sql` (en Neon, pendiente).

## [2026-12-08] — Los topes semanales del plan cuentan solo los días libres que sobran: con dos tiradas largas o tres días de intervalos ya en el historial de la semana 1, los borradores del modelo ya no fallan siempre y el *fallback* ya no añade otra tirada larga el sábado (`apps/api/app/domain/plan_rules.py`, rama `fix/api-plan-cap-size`).

## [2026-12-07] — Cifras inventadas y distintas para los 3 atletas Demo
- Claude Code (rama `jesusdltjdev/df-demo-athletes`): perfil, historial, planes y prescripciones Demo regenerados con semilla fija (modelo local `qwen3.5-9b-coach`); mismas decisiones y *flags* que antes; basta re-ejecutar los dos seeds.

## [2026-12-07] — Nivel como corredor: la deriva cardiaca no limita a un principiante
- **Chat / Contexto origen:** Claude Code (rama `feat/runner-level-drift`), decisión del usuario del 2026-12-07.
- **Qué se cambió:**
  - Migración aditiva e idempotente `008`: `users.runner_level` (`beginner` | `experienced`, `NULL` = sin definir = `experienced`). Las políticas RLS y el guardián Demo existentes ya la cubren; la siembra y la sincronización de Garmin no la tocan.
  - `evaluate_safety_guardrails(runner_level=...)`: con `beginner`, `Pa:Hr > 8 %` no entra en `MODULATE_TO_Z2` ni en la escalada a `VETO_Z4_Z5`. El resto de condiciones no cambia. La deriva se sigue calculando y mostrando (`TC-17`).
  - `GET /users/{user_id}/profile` devuelve `runner_level`; `PUT /users/{user_id}/runner-level` (enumerado cerrado; Demo: 403 `DEMO_READ_ONLY`; perfil oculto: 404). El Coach y el plan reciben `metrics.runner_level` y una regla para no contradecir la decisión.
  - Perfil: tarjeta «Nivel como corredor» (Principiante / Con experiencia), solo lectura en Demo.
- **Pendientes:** los *snapshots* Demo no cambian (los tres perfiles quedan sin definir, es decir, `experienced`).

## [2026-12-07] — El fallback de un día de fuerza respeta `HYBRID_SPACING`
- **Chat / Contexto origen:** Claude Code (worker de revisión) — rama `fix/api-strength-fallback-hybrid-spacing`
- **Causa:** con interferencia alta (`HYBRID_SPACING`) los *guardrails* prohíben ejercicios de pierna, pero en un día planificado de fuerza el *fallback* servía la plantilla de cuerpo completo (sentadilla y peso muerto rumano), y el *fallback* no se vuelve a comprobar.
- **Qué se cambió:** el día de fuerza usa la plantilla de tren superior bajo `HYBRID_SPACING`, como ya hacía el día doble, con el título «Fuerza de tren superior». El test nuevo fallaba antes con `HYBRID_SPACING` solo y junto a `MODULATE_TO_Z2`.
- **Archivos afectados:** `apps/api/app/agent/session_plans.py`, `apps/api/tests/unit/test_coach_agent.py`, `docs/history/BACKEND_LOG.md`

## [2026-12-07] — La semilla Demo borra el historial que ya no contiene
- **Chat / Contexto origen:** Claude Code (worker de revisión) — rama `fix/demo-seed-stale-rows`
- **Causa:** `db/seed_base.sql` solo hacía *upsert*. Tras cambiar el historial de `demo-optimo` (#51), una base sembrada antes conservaba los entrenamientos sustituidos (`demo-optimo-long_run-d13`, `demo-optimo-pull-d12`) junto a los nuevos y volvían los días duros seguidos.
- **Qué se cambió:** `scripts/build_demo_seed.py` genera, para cada uno de los 3 perfiles Demo (y solo para ellos), `DELETE` de los entrenamientos, series, biometría y registros de nutrición que la semilla ya no contiene. Las series de un entrenamiento borrado se van en cascada. Volver a aplicar la semilla deja la base igual que una siembra limpia; las filas personales no se tocan (test de integración).
- **Pendiente:** `seed_demo_prescriptions.sql` (planes y prescripciones Demo) sigue siendo solo *upsert*.
- **Archivos afectados:** `apps/api/scripts/build_demo_seed.py`, `apps/api/db/seed_base.sql`, `apps/api/tests/integration/test_demo_seed.py`, `docs/history/BACKEND_LOG.md`

## [2026-12-07] — Plan de 4 semanas con el modelo local y espaciado en el cambio historial/plan (`RF-14`)
- **Chat / Contexto origen:** Claude Code (rama `fix/plan-local-model-and-spacing`)
- **Causa:** el modelo local (`qwen3.5-9b-coach`) devolvía 27 valores en la lista plana de 28 días: el esquema rechazaba los dos borradores y `demo-optimo` y `demo-doble` salían del *fallback*. Además, en la semilla de `demo-optimo` la sesión de calidad de hoy (fijada por el documento 02) seguía a una tirada larga el día anterior.
- **Qué se cambió:**
  - Respuesta del modelo en 4 semanas con un campo por día (`PlanReply`), con `minItems`/`maxItems` en el esquema; los avisos nombran semana y día y los borradores rechazados se registran con los códigos de regla.
  - `app/domain/plan_rules.py`: regla con el día anterior al plan (`hard_before_start`), `keeps_logged_today`, `drop_hard_days` (el *fallback* solo convierte los días duros que incumplen una regla) y avisos que nombran los días culpables. *Prompt* con la regla de la semana de descarga aparte. Sin cambios en límites de seguridad, cargas, pulsaciones, fechas ni progresión.
  - Semilla `demo-optimo`: el jueves pasa a rodaje de 55 min y el viernes a tracción de 80 min, con la misma carga `sRPE` diaria que antes; los KPI del documento 02 (`ACWR 1,05`, `2.820 kcal`, *Fitness Score* 88) no cambian.
  - *Snapshots* Demo regenerados con `qwen3.5-9b-coach` en Ollama: los tres planes son del modelo, aceptados al primer borrador; ninguno del *fallback*.
  - E2E `CU-05`: la precondición pasa a «sesión activa». `demo-doble` sale hoy como `modify_intensity` (aviso de *guardrail*) también con el código de `main`: es deriva del modelo tras cambios del *prompt* diario posteriores a los *snapshots* anteriores, no del plan.
- **Pendientes:** limitaciones abiertas en el documento 10, §10 (calidad del plan con el modelo de 9B, seguridad sin regla en el plan, plan guardado que no se actualiza) y `EVAL-05` (`demo-doble` espera `maintain_plan`).

## [2026-12-07] — Perfil personal: la semilla pública solo lleva datos inventados
- **Chat / Contexto origen:** Claude Code, chat principal (rama `fix/personal-profile-placeholder`)
- **Qué se cambió:** la fila `personal-garmin` de `build_demo_seed.py` / `seed_base.sql` usa valores inventados. Los reales van en `db/local/personal_profile.local.sql` (ignorado por git), que `migrate.sh` aplica si existe.
- **Pendientes:** el historial de git conserva los valores anteriores; reescribirlo requiere permiso expreso.

## [2026-12-07] — Conexión con Neon
- **Chat / Contexto origen:** Claude Code, chat principal (rama `feat/neon-database`)
- **Qué se cambió:**
  - Proyecto Neon en Fráncfort, `neon.ts` y `@neon/config`. Las cadenas de conexión viven en `.env.local` (fuera de git).
  - `scripts/setup_database.py`: migraciones, datos demo **sin el perfil personal** y *login* del rol `dailyfitness_app`; guarda `APP_DATABASE_URL`.
  - La API prefiere `APP_DATABASE_URL` y rechaza cualquier *login* que se salte RLS (el propietario de Neon lo hace).
- **Uso:** `uv run --env-file ../../.env.local python scripts/setup_database.py` (repetible; no rota la contraseña). En Cloud Run, el secreto es la URL del rol `dailyfitness_app`.
- **Actualización:** el proyecto inicial (PostgreSQL 18) se sustituyó por uno en **PostgreSQL 17** (`pgvector` 0.8.7), como fija la arquitectura. Neon se opera con la CLI y sesión de navegador, sin claves de API.

## [2026-12-07] — Auditoría de privacidad: barrido de rutas del perfil personal
- **Chat / Contexto origen:** Claude Code (rama `test/personal-profile-privacy-sweep`)
- **Qué se cambió:** `tests/integration/test_personal_profile_privacy.py` siembra filas *canario* en `personal-garmin` (entreno con detalle de carrera, series, biometría, nutrición, prescripción y plan) y pide **todas** las rutas con `user_id` (en la ruta o en el cuerpo), leídas del propio OpenAPI, con la configuración desplegada y con todos los *flags* activados por error en producción. La respuesta debe ser idéntica a la de un perfil inexistente y no contener el canario. Una ruta nueva entra sola en el barrido; si necesita una muestra que falta, la prueba falla. Comprobado que falla si `personal_profile_enabled` deja de exigir `APP_ENV=local`.
- **Resultado de la auditoría en tiempo de ejecución:** con la configuración por defecto (y con `ENABLE_PERSONAL_PROFILE`/`ENABLE_LIVE_COACH` activados en producción) ninguna ruta devuelve datos personales; Live/BYOK responden 403, `garmin/sync` no existe, la Demo es de solo lectura y CORS rechaza orígenes ajenos.

## [2026-12-07] — Auditoría de privacidad: subidas de *build*/despliegue y guardia en CI
- **Chat / Contexto origen:** Claude Code (rama `fix/privacy-deploy-guard`)
- **Qué se cambió:**
  - `.dockerignore` (raíz y `apps/api`) pasan a lista de permitidos: el contexto de *build* solo lleva lo que copian los `Dockerfile`. Antes el de la web enviaba todo el repositorio local (`docs/`, `.agents/`, `apps/api` con cualquier fichero local).
  - `apps/api/.gcloudignore` nuevo: `gcloud run deploy --source apps/api` subiría sin él todos los ficheros locales de `apps/api`, `.env` incluido.
  - `.gitignore`: volcados (`*.dump`, `*.backup`, `*.sql.gz`…), cachés de sesión de Garmin, `.ai-bus` también como enlace y `.claude/settings.local.json`.
  - `tools/privacy-guard.sh` y *job* `privacy` en CI.
- **Pendientes:** ver la auditoría en el informe de la tarea (correo del autor en los *commits*; datos del perfil personal en `seed_base.sql`).

## [2026-12-07] — Series de fuerza del reloj (`RF-13`)
- **Chat / Contexto origen:** Claude Code (rama `feat/garmin-strength-sets`)
- **Qué se cambió:** los FIT de fuerza traen mensajes `set` (comprobado). La sincronización importa en sesiones solo de reloj las series con equivalencia exacta en el catálogo; no repite, y el registro de la app las sustituye. Sin migraciones.
- **Pendientes:** sesiones sin RPE siguen sin guardarse; el peso de mancuernas se toma como «por mano».

## [2026-12-07] — Plan de 4 semanas (`RF-14`, parte 2)
- **Chat / Contexto origen:** Claude Code (rama `feat/rf-14-training-plan`)
- **Qué se cambió:**
  - `TrainingPlan` (4 semanas × 7 días): el modelo elige tipo de sesión y enfoque con enumerados cerrados; el código pone fechas, minutos, kilocalorías, perfil de recarga y descarga en la semana 4, y comprueba el espaciado (`app/domain/plan_rules.py`). Borrador + 1 reparación y, si no, plan determinista.
  - Los días ya pasados salen del historial y no se pueden cambiar. El plan es ahora la fuente de la sesión planificada de hoy (nutrición y Coach).
  - Tabla `training_plans` (migración `006`), `GET /api/v1/users/{user_id}/training-plan` y `POST /api/v1/training-plan/generate` (Demo: 403). *Snapshots* Demo con plan regenerados con `qwen3.5-9b-coach` en Ollama.
- **Pendientes:** generar el plan de `personal-garmin` desde la app (aún no hay pantalla).

## [2026-12-07] — Sesión del día como datos ejecutables (`RF-14`, parte 1)
- **Chat / Contexto origen:** Claude Code (rama `feat/rf-14-session-contract`)
- **Qué se cambió:**
  - `DailyPrescription.training_session`: pasos de carrera con grupos repetibles y pulsaciones, ejercicios del catálogo con series, repeticiones, `RPE`, descanso y `load_kg`. El modelo elige solo con enumerados cerrados; pulsaciones, cargas (`e1RM` propio) y duraciones salen de `app/domain/session_targets.py`.
  - *Guardrails* nuevos (`EXERCISE_CATALOG`, `KIND_MISMATCH`, `TITLE_CONTRADICTS`) y *fallback* con la misma estructura. `target_intensity` y `workout_blocks` pasan a derivarse de la sesión.
  - El Coach recibe todos los resultados del motor matemático (documento 10, §9, con test que lo comprueba); plantillas `strength_progression_dosing` y `training_block_periodization`.
  - Migración aditiva e idempotente `006` (`training_session` y tabla `training_plans`) y servicio `migrate` de compose para volúmenes ya creados. *Snapshots* Demo regenerados con `qwen3.5-9b-coach` en Ollama.
- **Pendientes:** plan de 4 semanas (parte 2). Volver a ingerir `knowledge/` (`scripts/ingest_knowledge.py`) en bases ya creadas para tener las plantillas nuevas.

## [2026-12-07] — `Pa:Hr` en carreras sincronizadas y pendientes de `PC_07`
- **Chat / Contexto origen:** Claude Code (rama `feat/run-detail-leftovers`)
- **Qué se cambió:** la sincronización guarda `half_splits` (se excluyen 10 min de calentamiento, el máximo del rango del doc 02, y se divide el resto en dos mitades de igual tiempo); `GET .../runs/{id}` devuelve `efficiency` (`Pa:Hr`); el detalle lo muestra y «Última actividad» dibuja el recorrido. Sin migraciones.
- **Efecto en seguridad:** antes las carreras de Garmin nunca tenían deriva. Ahora, si la última carrera con mitades es continua en `Z2` (≥ 45 min, `speed_cv` < 0,10) y `Pa:Hr` > 8 %, se activa `MODULATE_TO_Z2`, o `VETO_Z4_Z5` con VHR crítica o `ACWR` > 1,30. Una carrera posterior que no cumpla los criterios deja de aplicar la anterior.
- **Pendientes:** el doc 02 no define cómo detectar `is_interval` (queda en `false`; lo filtra `speed_cv`) ni el ritmo ajustado a pendiente. Sin mapa de calles ni tarjeta para compartir. Las carreras ya guardadas reciben las mitades al volver a sincronizar.

## [2026-12-07] — Métricas de Garmin para Salud
- **Chat / Contexto origen:** Claude Code (rama `feat/garmin-health-metrics`)
- **Qué se cambió:** migración `007` (idempotente desde `RF-14`: el servicio `migrate` la aplica a los volúmenes existentes), sincronización de puntuación, fases y horarios de sueño, constantes nocturnas, pasos y edad *fitness*; semilla Demo y `GET .../biometrics` ampliados. Solo visualización.
- **No disponibles:** hipnograma, predisposición y temperatura cutánea.

## [2026-12-07] — Récords y resumen de la sesión de fuerza
- **Chat / Contexto origen:** Claude Code (rama `feat/gym-live-summary`)
- **Qué se cambió:** `GET /api/v1/users/{id}/exercise-history` y `POST /api/v1/users/{id}/strength-summary` (no escribe, sirve también en Demo); cálculos en `app/domain/strength_records.py`. Sin migraciones.

## [2026-12-07] — Arquitectura de la app final (`ADR-003`)
- **Chat / Contexto origen:** Claude Code (rama `docs/adr-003-mobile`)
- **Qué se cambió:** React Native sobre el back-end actual, Mistral en la UE; `ADR-001` queda sustituido. Solo documentación.
- **Pendientes:** `ADR-003` §10.

## [2026-12-07] — Privacidad de la app final y minimización de datos
- **Chat / Contexto origen:** Claude Code (rama `docs/final-app-privacy`)
- **Qué se cambió:** nuevo `docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md`; test que fija los campos enviados a la IA; `RNF-04` y `ADR-002` §6 permiten al propietario usar IA externa con `personal-garmin`.
- **Pendientes:** decisiones de §9 y revisión jurídica.

## [2026-12-07] — Registro de gimnasio y fusión con Garmin (`RF-13`)
- **Chat / Contexto origen:** Claude Code (rama `feat/gym-session-logging`)
- **Qué se cambió:** `GET /api/v1/exercises`, `GET|POST /api/v1/users/{id}/strength-sessions`; fusión por solapamiento horario en ambos órdenes.
- **Pendientes:** importar los mensajes `set` del FIT (verificar que existen). El panel usa como fecha final la última biometría: una sesión de hoy sin biometría de hoy aún no se ve allí.

## [2026-12-07] — Las carreras de Garmin se guardan con `speed_cv`
- **Chat / Contexto origen:** Claude Code (rama `feat/garmin-speed-cv`)
- **Qué se cambió:** `speed_cv` calculado desde el FIT original (decisión del usuario; la restricción del esquema se mantiene). Dependencia nueva `garmin-fit-sdk`; `tests/__init__.py` porque el paquete instala su propio `tests`.
- **Verificado en vivo (28 días, base desechable):** 4 entrenamientos guardados, 5 de 5 carreras con `speed_cv` calculable, 3 sesiones sin RPE.
- **Pendientes:** `half_splits` e `is_interval` de las carreras sincronizadas.

## [2026-12-07] — La respuesta indica el *fallback*
- **Chat / Contexto origen:** Claude Code (rama `feat/cu-03-fallback-flag`)
- **Qué se cambió:** campo `from_fallback` en `DailyPrescription` y migración aditiva `004`.
- **Pendientes:** aplicar `004` a bases ya creadas (compose solo ejecuta las migraciones con el volumen vacío); mostrarlo en la web.

## [2026-12-07] — Sincronización local con Garmin Personal API (`RF-03`)
- **Chat / Contexto origen:** Claude Code (rama `feat/rf-03-garmin-sync`)
- **Qué se cambió:** `POST /api/v1/garmin/sync` (solo con el perfil personal local), `app/garmin/`, UPSERT en `daily_biometrics`, `workouts` y `users.hr_max`, sin migraciones. Contrato en `docs/backend/05-HEALTH_SYNC_CONTRACTS.md`.
- **Verificado en vivo (2026-12-07, ventana de 28 días, base desechable):** 26 días biométricos, `hr_max` actualizado y 0 entrenamientos (5 carreras sin `speed_cv`, 2 sin RPE).
- **Pendientes:** las carreras no se guardan porque el esquema exige `speed_cv` (§4 del contrato); la escala de RPE sigue sin comprobarse con un dato real.

## [2026-12-07] — *Snapshots* Demo con modelo local y dos *guardrails* nuevos
- **Chat / Contexto origen:** Claude Code (rama `feat/cu-03-demo-snapshots`)
- **Qué se cambió:** `db/seed_demo_prescriptions.sql` (`qwen3.5:9b` en Ollama, decisión del usuario de usar IA local), cargado por compose; *guardrails* `STATUS_MISMATCH` e `INTERNAL_IDS`; el *fallback* respeta el tope de volumen.
- **Pendientes:** la respuesta de la API sigue sin indicar si hubo *fallback*; cargar los *snapshots* en Neon.

## [2026-12-07] — Documento de arquitectura RAG y evaluación
- **Chat / Contexto origen:** Claude Code (rama `docs/rag-architecture-eval`)
- **Qué se cambió:** `docs/backend/08-RAG_ARCHITECTURE_EVAL.md` a partir del código y de `eval-rag` ejecutado en local (LLM falso).
- **Pendientes:** limitaciones del código recogidas en su §8 (sin corregir) y verificaciones con servicios reales (§9).

## [2026-12-07] — Recálculo *stateless* (`CU-05`) y trazas `Langfuse` (`RF-12`)
- **Chat / Contexto origen:** Claude Code (rama `feat/cu-05-recalculate`)
- **Qué se cambió:**
  - `POST /api/v1/nutrition/recalculate` (`{user_id, plan_variant}`): `total_rest` devuelve el presupuesto sin combustible de entreno; `planned_workout` lo restaura. 0 escrituras.
  - `app/observability.py`: una traza por ejecución Live (latencia, tokens, plantillas, fragmentos, resultado del *guardrail*), asíncrona y *fail-open*. Sin `LANGFUSE_PUBLIC_KEY`/`SECRET_KEY` no hace nada.
- **Por qué se decidió así:**
  - Sin SDK: OTLP/HTTP JSON a `/api/public/otel/v1/traces`. Según la documentación de Langfuse, la API de ingesta antigua se retiró en Cloud el 2026-11-16.
  - Solo se trazan perfiles Demo. No salen la clave, *prompts*, respuestas, biometría ni `user_id`; de las violaciones solo el código.
- **Pendientes:**
  - Verificar una traza real con claves de Langfuse (solo probado con transporte simulado).
  - Snapshots Demo y medición de `RNF-02` con un proveedor real.

## [2026-12-07] — Coach `LangGraph` de 4 nodos y `eval-rag` (`CU-03`)
- **Chat / Contexto origen:** Claude Code (rama `feat/cu-04-langgraph-coach`)
- **Qué se cambió:**
  - `app/agent/`: Nodo 1 `evaluate_safety_guardrails` (motor de dominio), Nodo 2 plantillas deterministas (flags por prioridad + sesión planificada, máx. 2), Nodo 3 `match_knowledge_chunks_by_template` intercalando rankings (máx. 8 fragmentos), Nodo 4 LLM + *guardrails* de salida.
  - `POST /api/v1/coach/prescribe` (BYOK por cabeceras; Demo = 0 escrituras; `personal-garmin` local hace `UPSERT` `live_byok`) y `GET /api/v1/users/{id}/prescription` (snapshot guardado).
  - `scripts/generate_demo_snapshots.py` genera `db/seed_demo_prescriptions.sql` (aún no generado: falta elegir proveedor).
  - `tests/evals/test_cu03_eval_rag.py`: `EVAL-01..10` con LLM falso → Seguridad, JSON y Grounding 100 %, Hit Rate@5 10/10 (embeddings reales y de prueba).
  - Migración `003_planned_session_kind.sql` y seed regenerado.
- **Por qué se decidió así:**
  - Los tres proveedores usan la API compatible con OpenAI (`/chat/completions`, `json_schema` estricto, `temperature=0`); URLs fijas en código. `seed` solo en OpenAI y local (Gemini no lo documenta en ese endpoint).
  - Modelos configurables (`LLM_GEMINI_MODEL`, `LLM_OPENAI_MODEL`); los valores por defecto salen de las páginas de modelos de Google y OpenAI consultadas el 2026-12-07 y deben confirmarse en la primera llamada real.
  - El LLM solo redacta; si el borrador viola un límite (zona/RPE, descanso obligatorio, P0, volumen, pierna con `HYBRID_SPACING`, términos médicos o citas inexistentes) se pide una corrección y, si vuelve a fallar, se sirve una prescripción determinista. Las citas inventadas se descartan.
  - Los errores del proveedor (clave inválida, cuota) devuelven `502` en vez de ocultarse tras el *fallback*.
  - Duraciones de bloques (calentamiento 15, vuelta a la calma 10, fuerza 60/45, movilidad 20 min) y "RPE > 7 ≈ > 85 % e1RM" son convenciones de la app, no cifras de la literatura.
- **Pendientes:**
  - Elegir proveedor y generar los snapshots Demo; cargarlos en local y en Neon.
  - Trazas Langfuse *fail-open* (`RF-12`) y medir `RNF-02` (< 8 s p95) con un proveedor real.

## [2026-12-07] — Corpus RAG e ingesta (`CU-03`)
- **Chat / Contexto origen:** Claude Code (rama `feat/cu-03-knowledge-ingest`)
- **Qué se cambió:**
  - `knowledge/`: 20 documentos en español (47 fragmentos, uno por sección `##`) y `query_templates.json` con las 10 plantillas.
  - `apps/api/scripts/ingest_knowledge.py`: embeddings `multilingual-e5-small` con ONNX (revisión fijada), en el grupo `uv` `ingest` (fuera de la imagen y de CI). Solo `UPSERT`; los fragmentos obsoletos se listan, no se borran.
- **Por qué se decidió así:**
  - Referencias comprobadas en PubMed; los resúmenes se basan en sus *abstracts*, no en el texto completo. Las reglas propias de la app van marcadas como tales dentro del texto.
  - `evidence_level` solo admite cuatro valores: cada documento tiene una fuente principal de esos tipos; revisiones narrativas y estudios observacionales son referencias secundarias etiquetadas.
  - Las `lexical_query` usan `or`: `websearch_to_tsquery` exige por defecto todos los términos.
- **Pendientes:**
  - Ejecutar la ingesta contra Neon al desplegar.

## [2026-12-07] — Documentación alineada con el motor
- **Chat / Contexto origen:** Claude Code (rama `docs/align-spec-with-engine`)
- **Qué se cambió:**
  - Decisión del usuario: los carbohidratos Demo son los del motor (`462`, `517` y `252 g`).
  - Corregidos en las especificaciones los pendientes registrados abajo (`TC-09`, `TC-10`, `TC-13`, `DB-01`), las condiciones de guardrails, `EVAL-04`, la plantilla del seed y las convenciones de día.

## [2026-12-07] — API de lectura del dashboard (`CU-01`)
- **Chat / Contexto origen:** Claude Code (rama `feat/cu-01-dashboard-api`)
- **Qué se cambió:**
  - `GET /api/v1/users` y `GET /api/v1/users/{id}/dashboard`, con contexto RLS por transacción (`app/db/`), mapeo a `app/domain/` (`app/services/dashboard.py`) y cliente web regenerado.
  - Migración `002_planned_session.sql`: kcal y minutos de carrera planificados del día. Sin ellos no se puede calcular el objetivo calórico (ni el *Fitness Score* de `demo-doble`).
- **Por qué se decidió así:**
  - Psycopg síncrono (el esquema §5.3 muestra asíncrono): evita la incompatibilidad con el bucle de eventos de Windows en local; el patrón `set_config(..., true)` es el mismo.
  - Perfil personal visible solo con `APP_ENV=local` **y** `ENABLE_PERSONAL_PROFILE=true`.
  - Un perfil oculto y uno inexistente responden igual (`404 PROFILE_NOT_FOUND`).
- **Pendientes:**
  - La respuesta aún no incluye prescripción (requiere `LangGraph`).
  - Medir `RNF-01` (< 200 ms p95) contra Neon; en local son ~9 ms.
  - Aplicar `002_planned_session.sql` al desplegar en Neon.

## [2026-12-07] — Datos Demo `seed_base.sql` (`CU-01` / `RF-01`)
- **Chat / Contexto origen:** Claude Code (rama `feat/cu-01-demo-seed`)
- **Qué se cambió:**
  - `scripts/build_demo_seed.py` genera `db/seed_base.sql` (4 usuarios, 14 días `2026-11-22..2026-12-05`); `compose.yaml` lo carga al crear el volumen.
  - Las pruebas aplican el seed en PostgreSQL y recalculan con `app/domain/` el `ACWR`, el *Fitness Score*, las kcal y los guardrails documentados.
- **Convenciones que debe respetar la API del dashboard:**
  - `D0` es el día a prescribir: tiene biometría y registro nutricional, pero ninguna sesión.
  - La carga (`ACWR`, monotonía) usa solo días completados (`D-13..D-1`); añadir un `0` por `D0` rebajaría el `ACWR`.
  - Banco semanal: de lunes a viernes, objetivo = base + `estimated_kcal`; `remaining_days_in_week` no cuenta hoy.
  - *Fitness Score*: sueño, VHR y nutrición de `D0`; adherencia de la última sesión.
- **Por qué se decidió así:**
  - Solo se siembran entradas; ningún KPI se guarda como resultado.
  - El seed solo hace `UPSERT` (sin `DELETE`): si cambian las sesiones del generador, hay que recrear la base (`docker compose down -v`) o las sesiones antiguas alteran el `ACWR`.
  - `personal-garmin` se inserta con `DO NOTHING` para no sobrescribir el perfil real (la plantilla de §6.2 lo actualizaba).
- **Pendientes:**
  - Carbohidratos documentados inalcanzables con el motor actual: `demo-optimo` `340` (calcula `462`), `demo-doble` `385` (calcula `517`), descanso `245` (calcula `252`).
  - Verificar en Neon que el rol propietario puede sembrar con `FORCE ROW LEVEL SECURITY` (en local es superusuario).

## [2026-12-07] — Motor determinista `app/domain/` (`CU-02`)
- **Chat / Contexto origen:** Claude Code (rama `feat/cu-02-domain-math`)
- **Qué se cambió:**
  - Implementados los 9 módulos de `02-DOMAIN_MATH_ENGINE.md` con pruebas `TC-01..TC-16`.
- **Discrepancias de la especificación (pendientes de corregir en el documento):**
  - `TC-09`: `sRPE 9` activa también `VETO_Z4_Z5`; se aplica el límite más estricto (`Z1`, no `Z2`).
  - `TC-10`: la media 7D de `4.02` es incompatible con la línea base `4.20 ± 0.10`; no se verifica esa cifra.
  - `TC-13`: sin redondeo intermedio, los carbohidratos son `402.9 g` (la tabla indica `402.8 g`).
- **Decisiones donde la especificación no fija valor:**
  - `max_allowed_rpe`: `0` en `REST`, `3` en `VETO_Z4_Z5`, `6` en `MODULATE_TO_Z2`.
  - Reducción de volumen: `20 %` en `MODULATE_TO_Z2` y `OVERLOAD_SPIKE`.
  - `COLD_START_SAFE` se emite si falta cualquiera: historial de 7 días, `ACWR` o línea base HRV (§3).
  - El tonelaje se atribuye solo al grupo muscular principal; las bases de `0 kg` no se comparan.

## [2026-12-07] — Semana 1: andamiaje del monorepo, CI y migración inicial
- **Chat / Contexto origen:** Claude Code (rama `feat/week-1-scaffolding`)
- **Qué se cambió:**
  - `apps/api` (FastAPI, `/health`, `StrictModel`), `apps/web` (esqueleto con aviso Art. 50), `tools/codegen`, `compose.yaml`, CI y plantilla de PR.
  - `001_initial_schema.sql` extraída literalmente de `03-DATABASE_SCHEMA_RLS.md` y verificada con `DB-01..DB-08`.
- **Por qué se decidió así:**
  - El generador OpenAPI queda aislado con TypeScript 6 porque TypeScript 7.0 no incluye la API del compilador.
- **Ideas / Pendientes para futuros chats:**
  - Aclarar `DB-01` en la especificación: `UPDATE`/`DELETE` sobre filas Demo afectan a 0 filas en lugar de devolver `42501`.
  - Corrección: `tokens/dailyfitness.tokens.json` sí existe y es la fuente de verdad (modo claro); `assets/design-tokens/` conserva el conjunto oscuro antiguo.

> Las entradas anteriores al 2026-12-01 (fase Expo/Supabase y diseño oscuro) se eliminaron el 2026-12-18 junto con el material heredado.
