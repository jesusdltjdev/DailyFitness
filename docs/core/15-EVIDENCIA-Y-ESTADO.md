# Evidencia, estado y detalle del proyecto

Material que estaba en el [README](../../../../README.md) y se trasladó aquí el 2026-12-21 para que la portada se lea en dos minutos. El texto se conserva tal cual: solo se ajustaron las rutas de los enlaces y los títulos; nada se ha suavizado. Más detalle técnico (diagramas, RAG, datos, CI) en [`14-DETALLE-TECNICO.md`](../../14-DETALLE-TECNICO.md).

## Índice

- [Verifica la metodología en 2 minutos](#verifica-la-metodología-en-2-minutos) · [`CU-10` de punta a punta](#un-caso-de-uso-de-punta-a-punta-cu-10)
- [Una vista, un proyecto](#una-vista-un-proyecto) · [Controles y diseño](#controles-críticos-y-del-diseño-a-la-app) · [Aspectos destacados](#aspectos-destacados) · [Funcionalidades](#funcionalidades)
- [Estado detallado](#estado-detallado) · [Estructura del repositorio](#estructura-del-repositorio)

## Verifica la metodología en 2 minutos

Cada fila afirma algo concreto, enlaza la evidencia y dice cómo comprobarlo. Las cifras se contaron el 2026-12-18 con el código de `v0.6.4`; las que dependen de un comando llevan el comando.

| Qué se afirma | Evidencia | Cómo comprobarlo |
| :--- | :--- | :--- |
| **Requisitos y casos de uso** antes del código | [`02-REQUIREMENTS_AND_USE_CASES.md`](02-REQUIREMENTS_AND_USE_CASES.md): 16 requisitos funcionales (`RF-01` a `RF-16`; `RF-06` quedó superado por [`ADR-011`](adr/ADR-011-maqueta-movil-conectada.md)), 11 no funcionales (`RNF-01` a `RNF-11`) y 11 casos de uso (`CU-01` a `CU-11`). `CU-01` a `CU-10` llevan criterio *Given / When / Then* y tabla `Caso \| Entrada \| Esperado`; `CU-11` es un esbozo | Abrir el documento; `grep -c '^\| \*\*RF-' docs/core/02-REQUIREMENTS_AND_USE_CASES.md` devuelve 16 (`RNF`: 11) |
| **Fase de diseño** previa a la implementación | Diseño en los tableros iPhone en Penpot (conjunto de tokens `DailyFitness_iOS26_Light`; **no son públicos**); lo público es [`tokens/dailyfitness.tokens.json`](../../tokens/dailyfitness.tokens.json) (32 tokens W3C), las especificaciones en [`docs/design/`](../design), el [registro de diseño](../history/DESIGN_LOG.md), la [hoja de componentes](../assets/screenshots/diseno-componentes.webp) de más abajo y la etiqueta [`v0.1.0-design-freeze`](https://github.com/jesusdltjdev/DailyFitness/releases/tag/v0.1.0-design-freeze) (cierre de la fase de diseño, 2026-12-02; *pre-release*, no es una versión de producto) | Contar los `$value` del JSON de tokens (32); abrir la hoja de componentes |
| **Decisiones de arquitectura** registradas | [Índice de ADR](adr/README.md): 18 ADR. 14 aceptados (`ADR-003` como diseño sin implementar y `ADR-013` como política con la elección de proveedor diferida), 3 sustituidos (`ADR-001`, `ADR-008` y `ADR-016` en la pestaña Entreno) y 1 propuesto (`ADR-017`, parcialmente aplicado) | Columna «Estado» del índice |
| **Contrato primero**: la API manda y el cliente se genera | [`openapi.json`](../../openapi.json), exportado desde FastAPI; el job `contracts` de [`ci.yml`](../../.github/workflows/ci.yml) lo vuelve a exportar, regenera el cliente TypeScript y falla si `git diff` no queda vacío | Pestaña *Checks* de cualquier PR fusionada (por ejemplo [#341](https://github.com/jesusdltjdev/DailyFitness/pull/341)): comprobación `contracts` |
| **Pruebas y cobertura** | más de 2.500 pruebas de la API con la base de datos de la CI (unas pocas omitidas, 5 fallos esperados; sin base de datos se omiten las de integración) y más de 400 de la web, según las [ejecuciones de la CI en `main`](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/ci.yml?query=branch%3Amain); cobertura del dominio puro 99,9 % con mínimo exigido del 90 %; pruebas de mutación del dominio, a demanda y no en la CI ([guía](../backend/10-PRUEBAS_DE_MUTACION.md)); *fuzz* de la API con Schemathesis ([guía](../backend/09-FUZZING_API.md)) | `cd apps/api && uv run pytest -q` y `cd apps/web && pnpm vitest run` (ver [Pruebas](#pruebas)) |
| **Puerta de calidad** en `main` | Un *ruleset* de `main` exige cinco *checks*: `api`, `web`, `contracts`, `compose` y `privacy`, definidos en [`ci.yml`](../../.github/workflows/ci.yml) ([`ADR-009`](adr/ADR-009-auto-merge-and-shared-worker-postgres.md)). El job `docs` (enlaces y rutas citadas) también corre en cada PR, pero no es obligatorio | El *ruleset* solo lo ve quien administra el repositorio; cualquier PR fusionada muestra en *Checks* las cinco comprobaciones en verde |
| **Seguridad y cadena de suministro** | [CodeQL](../../.github/workflows/codeql.yml); [revisión de dependencias](../../.github/workflows/dependency-review.yml) en las PR; [`security.yml`](../../.github/workflows/security.yml) con `pip-audit`, `pnpm audit` y OpenSSF Scorecard (informativos, no obligatorios); guarda de privacidad [`tools/privacy-guard.sh`](../../tools/privacy-guard.sh) (job `privacy`); SBOM CycloneDX generados por [`release.yml`](../../.github/workflows/release.yml); [`SECURITY.md`](../../SECURITY.md) y [auditoría del despliegue](../infra/12-DEPLOYMENT_SECURITY_AUDIT.md). No hay certificación ni auditoría externa | Pestaña *Actions*; los dos `.cdx.json` de la [última release](https://github.com/jesusdltjdev/DailyFitness/releases/latest) |
| **Trazabilidad** de requisito a *release* | Un caso de uso seguido de punta a punta: [tabla de abajo](#un-caso-de-uso-de-punta-a-punta-cu-10) | `gh pr view 184`, o seguir los enlaces |
| **Gobernanza y uso de IA** | [`AGENTS.md`](../../AGENTS.md) (límites de arquitectura, ramas, *Definition of Done*) y [`CONTRIBUTING.md`](../../CONTRIBUTING.md). Producto, requisitos y decisiones son del autor; el diseño lo dirige el autor con ayuda de agentes de IA; los agentes (Claude Code y Gemini) implementan el código detrás de las puertas de la CI | Leer ambos archivos; ver [Cómo se construyó](#cómo-se-construyó) |
| **Límites honestos** | Bloques «Sin verificar» y «Limitaciones conocidas» de [Estado del proyecto](#estado-del-proyecto): el respaldo de las citas con Groq es bajo (2 de 11 casos), sin verificar la latencia en la nube a escala ni el respaldo semántico de las citas; la app nativa no existe | Abrir los desplegables de esa sección |

### Un caso de uso de punta a punta: `CU-10`

Recolocación de una sesión de carrera no realizada, con cada eslabón enlazado.

| Eslabón | Evidencia |
| :--- | :--- |
| Caso de uso y criterio de aceptación | [`CU-10`](02-REQUIREMENTS_AND_USE_CASES.md#cu-10--recolocación-de-una-sesión-no-realizada), con tabla `Caso \| Entrada \| Esperado` de 6 filas |
| *Issue* | [#162](https://github.com/jesusdltjdev/DailyFitness/issues/162) «CU-10: Re-place a missed session» (cerrado) |
| Decisión | [`ADR-012`](adr/ADR-012-objetivo-fecha-y-cadencia-del-plan.md) (objetivo, fecha y cadencia del plan; impacta en `CU-06` a `CU-10`) y [`ADR-011`](adr/ADR-011-maqueta-movil-conectada.md) (demo *stateless*) |
| Diseño | Tableros de Penpot `DB_05f_Sesion_No_Realizada` y `DB_05f_Sesion_No_Realizada_Descartada` (verificados el 2026-12-13, según el propio caso de uso); resultado en la demo: [`03-sesion-no-realizada.webp`](../assets/demo/03-sesion-no-realizada.webp) |
| PR (fusionadas el 2026-12-13) | [#171](https://github.com/jesusdltjdev/DailyFitness/pull/171) dominio puro · [#184](https://github.com/jesusdltjdev/DailyFitness/pull/184) *endpoint* `POST /api/v1/plans/replace-missed` · [#193](https://github.com/jesusdltjdev/DailyFitness/pull/193) vista móvil |
| Pruebas | [`test_cu10_replace_missed_schema.py`](../../apps/api/tests/unit/test_cu10_replace_missed_schema.py) · [`test_cu10_replace_missed.py`](../../apps/api/tests/integration/test_cu10_replace_missed.py) · [`MissedSessionSlide.test.tsx`](../../apps/web/src/mobile/briefing/MissedSessionSlide.test.tsx) |
| Registro de cambios | [`CHANGELOG.md`](../../CHANGELOG.md), versión `0.4.0`: «Maqueta móvil conectada a la API (`CU-06` a `CU-10`)» y «Plan de entrenamiento con objetivo de carrera» |
| *Release* | [`v0.4.0`](https://github.com/jesusdltjdev/DailyFitness/releases/tag/v0.4.0) (las tres PR están en esa etiqueta) |

## Una vista, un proyecto

El producto es una app de iPhone y el desarrollo va **primero por la interfaz**: la web es hoy una [**maqueta interactiva**](https://dailyfitness-sigma.vercel.app), diseñada en Penpot y conectada a la API ([`ADR-011`](adr/ADR-011-maqueta-movil-conectada.md)). Usa perfiles Demo inventados, de solo lectura: el alta, el plan, la decisión diaria y el descanso reactivo pasan por la API sin guardar nada. La versión de escritorio anterior (`/?legacy=1`) se retiró; su código se conserva fuera del repositorio.

La maqueta se conecta al *back-end* caso de uso a caso de uso ([estado](#estado-del-proyecto)).

<p align="center"><a href="https://dailyfitness-sigma.vercel.app"><img src="../assets/screenshots/movil-portada.webp" alt="Cuatro pantallas de DailyFitness en un iPhone simulado: Resumen con la tarjeta Entrenamiento (running), la misma tarjeta deslizada a la vista previa de gimnasio, Entreno con las tarjetas de running y de gimnasio por separado, y Nutrición" width="100%"/></a></p>

### Un mal día: el veto de seguridad

<img src="../assets/screenshots/movil-veto.webp" alt="Briefing con veto de seguridad: sueño de 4 horas 28 minutos, variabilidad cardíaca crítica de 32 ms, sobrecarga de entrenamiento y descanso obligatorio por veto" width="100%"/>

<details>
<summary><strong>Ver el alta inicial y la pestaña Salud</strong></summary>
<br/>
<img src="../assets/screenshots/movil-alta.webp" alt="Pantallas de enfoque (Running), objetivo (10K) y días disponibles del alta inicial, y pestaña Salud con el Estado físico, el sueño de 7 días y la variabilidad cardíaca" width="100%"/>
</details>

<details>
<summary><strong>Ver la demo completa, con el selector de escenarios</strong></summary>
<br/>
<img src="../assets/screenshots/movil-demo.webp" alt="Demo móvil: selector de escenarios a la izquierda, iPhone simulado en el centro con el Resumen de Carlos, y guía de prueba y ficha del proyecto a la derecha" width="100%"/>
</details>

Incluye cuatro deportistas **inventados**, de solo lectura, con datos fijos hasta el 5 de diciembre de 2026 (`demo-inicio` se añadió en `v0.4.0`):

| Perfil | En la demo | Situación | Sesión precalculada |
| :--- | :--- | :--- | :--- |
| Atleta Óptimo (`demo-optimo`) | Carlos | Recuperación y carga en rango | Mantiene el plan: intervalos en Z4 |
| Fatiga / VHR Crítica (`demo-fatiga`) | Sofía | Poco sueño y pico de carga | Descanso, por los vetos de seguridad |
| Día Doble Sesión (`demo-doble`) | Marcos | Carrera y fuerza el mismo día | Mantiene el plan: fuerza y carrera suave en Z2 |
| Inicio 5K (`demo-inicio`) | Elena | Principiante con objetivo de 5K | Plan de 5K para principiante, con sus sesiones precalculadas |

Las sesiones y los planes de 4 semanas se generaron de antemano con el mismo grafo y un modelo local (`qwen3.5-9b-coach`) y se guardaron como *snapshots* ([`ADR-005`](adr/ADR-005-demo-precomputed-local-llm-snapshots.md)). Por defecto la demo pública **no llama a ningún modelo** mientras se usa. Solo con el interruptor del servidor activado (`ENABLE_LIVE_DEMO`, apagado por defecto) la prescripción se genera en vivo con Groq (alojado en EE. UU., plan gratuito), únicamente con cifras inventadas y sin identificadores, con presupuesto diario y respaldo al *snapshot*. Antes de procesar usuarios o datos personales reales habrá que migrar a un proveedor alojado en la UE ([`ADR-013`](adr/ADR-013-proveedor-ue-version-oficial.md), política aceptada el 2026-12-16): el proveedor concreto se elegirá entonces y esto no es una afirmación de cumplimiento.

<sub>Capturas de la interfaz con perfiles Demo inventados, contra una pila local con los mismos datos de la demo pública (390×844, sin movimiento). Recorridos, parciales y series también son sintéticos. 18 diciembre 2026</sub>

## Controles críticos y del diseño a la app

Los controles críticos se imponen por código y verificación automática, no por instrucciones a un modelo:

- **Contratos explícitos:** dominio 100 % determinista, `openapi.json` sincronizado con el cliente TypeScript y cero entradas de texto libre.
- **Seguridad y privacidad por construcción:** límites fisiológicos calculados por el dominio, aislamiento con RLS, datos sintéticos en público y guarda de secretos en CI.
- **Puerta de calidad en `main`:** un *ruleset* exige los cinco *checks* antes de fusionar ([`ADR-009`](adr/ADR-009-auto-merge-and-shared-worker-postgres.md)).
- **Trazabilidad:** el trabajo se planifica en *issues* y llega por PR a una *release* ([GitHub Releases](https://github.com/jesusdltjdev/DailyFitness/releases)); un ejemplo completo es [`CU-10`](#un-caso-de-uso-de-punta-a-punta-cu-10). No todas las PR cierran un *issue*: muchos cambios pequeños van directos a PR. Guía de contribución en [`CONTRIBUTING.md`](../../CONTRIBUTING.md).

<img src="../assets/screenshots/diseno-componentes.webp" alt="Hoja de componentes del sistema de diseño en Penpot: casillas de métricas, calendario semanal, instrumentos biométricos e iconos" width="100%"/>

<sub>Hoja de componentes del sistema de diseño en Penpot.</sub>

**Del diseño a la app.** El mismo panel de evidencias del Coach, primero como tablero de Penpot y después en la demo publicada:

| Diseño en Penpot (2026-12-18) | App publicada (2026-12-18) |
| :---: | :---: |
| <img src="../assets/screenshots/diseno-penpot-evidencia.webp" alt="Tablero de Penpot Coach_Evidencia_Sheet: hoja «Evidencia utilizada» con un fragmento, su identificador y su relevancia" width="260"/> | <img src="../assets/demo/02-evidencia.webp" alt="La misma hoja «Evidencia utilizada» en la demo: fragmentos citados con sus DOI y «Detalles técnicos»" width="260"/> |

<sub>El tablero usa textos de ejemplo de las pruebas; la captura de la derecha muestra los fragmentos que cita de verdad el escenario por defecto.</sub>

## Aspectos destacados

| Principio | Qué significa |
| :--- | :--- |
| **El modelo no decide la seguridad** | Los límites de zona, RPE y volumen los calcula el dominio **antes** del *prompt* y se vuelven a comprobar **después** sobre el borrador. Si falla dos veces, se sirve una sesión determinista. |
| **El modelo no calcula** | El LLM elige tipo de sesión, pasos y ejercicios de un catálogo cerrado. Pulsaciones, cargas, duración y nutrición las calcula el código. |
| **Evidencia trazable** | Cada sesión cita los fragmentos del corpus que la respaldan, con su identificador y su relevancia, en el apartado «Detalles técnicos» (plegado por defecto) del cajón «Evidencia utilizada». |
| **RAG híbrido sin *embeddings* en caliente** | Consultas por plantilla ya vectorizadas offline; búsqueda vectorial HNSW y de texto completo fusionadas con *Reciprocal Rank Fusion* dentro de PostgreSQL. |
| **Aislamiento en la base de datos** | Rol sin privilegios y *Row Level Security*: los perfiles Demo son de solo lectura por política SQL, no por convención. |
| **Contrato primero** | `openapi.json` se exporta desde FastAPI y el cliente TypeScript se genera de él; la CI falla si divergen. |
| **Cero texto libre** | La interfaz solo ofrece opciones y números; la API rechaza campos no declarados (`extra="forbid"`). |

## Funcionalidades

Pantallas de la maqueta móvil:

| Pantalla | Contenido |
| :--- | :--- |
| Resumen y Daily Briefing | *Fitness Score* (30 % descanso, 30 % nutrición, 40 % actividad), sesión del Coach, constancia, sueño, VHR y nutrición |
| Coach IA | Sesión del día, aviso de IA y cajón con los fragmentos de evidencia citados |
| Salud | Sueño, VHR, FC en reposo y otras constantes con sus bandas de referencia |
| Entreno y Calendario | Sesión estructurada (pasos, ejercicios, series y cargas), progresión y plan de 4 semanas |
| Carreras e Historial | Actividades, resumen semanal y detalle de carrera con parciales |
| Gimnasio en vivo | Rutinas, series con peso y repeticiones, descanso y `sRPE`; en la demo no se guardan |
| Nutrición | Presupuesto de energía y macronutrientes del día y balance semanal |
| Perfil y conexiones | Ajustes, niveles por disciplina y conexiones de salud (maqueta) |

La vista móvil recorre además el alta de 8 pasos, el *Daily Briefing* con aceptación o rechazo del cambio propuesto, las pestañas Resumen, Salud, Entreno y Nutrición con sus pantallas de detalle, el gimnasio en vivo y los ajustes (código en [`apps/web/src/mobile`](../../apps/web/src/mobile)).

<details>
<summary><strong>Casos de uso y dónde están en el código</strong></summary>

| ID | Caso de uso | Implementación |
| :--- | :--- | :--- |
| `CU-01` | Demo inmutable y sincronización biométrica local | [`app/api/users.py`](../../apps/api/app/api/users.py), [`app/garmin/`](../../apps/api/app/garmin) |
| `CU-02` | Cálculo fisiológico determinista | [`app/domain/`](../../apps/api/app/domain) |
| `CU-03` | Prescripción diaria con RAG | [`app/agent/`](../../apps/api/app/agent) |
| `CU-04` | Trazabilidad de la evidencia en la interfaz | [`EvidenceSheet.tsx`](../../apps/web/src/mobile/briefing/EvidenceSheet.tsx) |
| `CU-05` | Posponer o descansar, con la nutrición recalculada sin escribir nada | `POST /api/v1/nutrition/recalculate` (vista móvil) |
| `CU-06`–`CU-11` | Alta, plan inicial, avance semanal, decisión diaria, sesión no realizada y configuración (vista móvil) | [`app/api/plans.py`](../../apps/api/app/api/plans.py), [`app/api/daily.py`](../../apps/api/app/api/daily.py), [`apiDataSource.ts`](../../apps/web/src/mobile/data/apiDataSource.ts) |

Requisitos y criterios de aceptación: [`docs/core/02-REQUIREMENTS_AND_USE_CASES.md`](02-REQUIREMENTS_AND_USE_CASES.md).

</details>

## Estado detallado

Versión actual: **v0.6.6** ([notas](../../CHANGELOG.md)). Lo último desplegado en producción es `5e300c4` (2026-12-18, etiqueta `v0.6.6`), con la migración 017 como última aplicada en Neon y los datos Demo al día (flujo `deploy.yml`, comprobaciones de humo superadas). Las versiones etiquetadas y publicadas están en [*Releases*](https://github.com/jesusdltjdev/DailyFitness/releases); el despliegue de una versión es siempre manual. Esta sección describe lo que está verificado y lo que no, sin adornos.

**Demo pública en vivo (producción):** el Coach en vivo está **activado** (`LIVE_PROVIDER=groq`, `ENABLE_LIVE_DEMO=true`), con Groq (EE. UU., plan gratuito) y solo datos inventados. Presupuesto diario de 90 llamadas al proveedor (12 por IP; una ejecución reserva hasta 4) y `LIVE_TPM_LIMIT=8000` (valores fijados en el despliegue según el [doc 12](../infra/12-DEPLOYMENT_SECURITY_AUDIT.md); por defecto en el código: 200 y 20): sale **aproximadamente una respuesta en vivo por minuto**; el resto son *snapshots* guardados **por diseño**, no un fallo.

**Implementado:** las pantallas anteriores, el motor determinista, el grafo RAG con *guardrails* y *fallback*, el registro de gimnasio y rutinas, la sincronización con Garmin (solo local), el prototipo móvil y la demo pública.

**Conectado a la API (demo *stateless*, sin guardar nada):** el alta con objetivo, fecha y disponibilidad (`CU-06`, `CU-07`), el avance semanal del plan (`CU-08`), la decisión diaria de aceptar o rechazar (`CU-09`) y la recolocación de una sesión no realizada (`CU-10`), con 4 perfiles Demo de objetivo de carrera y periodización (bloques de 3 semanas más 1 de descarga, puesta a punto y día de gimnasio ligero).

**Configuración de entrenamiento (`CU-11`, #182, en `v0.4.0`):** de solo lectura en los perfiles Demo; en el escenario de alta, confirmar un cambio rehace el plan con `POST /api/v1/plans/preview`.

**Añadido en `v0.5.0`:** la vista móvil lee el resumen, la salud y la nutrición de `GET /api/v1/users/{id}/dashboard` (`CU-01`, #210), muestra la prescripción guardada con su evidencia (`CU-04`, #207) y recalcula la nutrición al posponer o descansar (`CU-05`, #208).

<details>
<summary><strong>Sin verificar</strong></summary>

- La evaluación RAG completa (14 perfiles) solo se ha hecho con modelos locales. El proveedor en vivo de la demo (Groq, solo con datos inventados) tiene una evaluación `eval-rag` parcial (11 de 14 perfiles, 2026-12-16 a 2026-12-18, antes del control de #400, [doc 08 §7.10](../backend/08-RAG_ARCHITECTURE_EVAL.md)) en la que **solo 2 de 11 casos tienen las citas respaldadas por el texto**; el futuro proveedor UE (Mistral u otro, elegido al ocurrir un disparador de [`ADR-013`](adr/ADR-013-proveedor-ue-version-oficial.md)) no se ha medido (el modelo local: 7 de 14 con `qwen3.5-9b-coach`; con el control de zonas y tipos de sesión de #400, 9 de 14 con un segundo modelo local, `qwen4-swift`); el futuro proveedor UE no se ha medido; los modelos por defecto de Gemini y OpenAI no están confirmados.
- Latencia del Modo Live medida solo con el modelo local (2026-12-13, commit `1425b50`, `qwen3.5-9b-coach` por Ollama, equipo local de desarrollo): 1 llamada en frío de 7,4 s y 19 en caliente con mediana 5,1 s, p95 11,1 s (mín. 1,3 s, máx. 11,1 s). Con el modelo local el p95 supera el objetivo de 8 s. Con Groq (plan gratuito, 11 de 14 perfiles, una sola ejecución) el p95 fue de 2,2 s contando solo la llamada, sin esperas ([doc 08 §7.10](../backend/08-RAG_ARCHITECTURE_EVAL.md)); con reintentos, dos intentos de 25 s podrían superar el objetivo de 8 s. La llamada «en frío» no lo fue del todo (el modelo ya estaba cargado), así que no mide la primera carga.
- Latencia de los *endpoints* deterministas públicos medida (2026-12-13, commit `6b760ff`, 30 llamadas por *endpoint*, 1 por segundo): mediana de 150 a 263 ms y p95 de 355 a 516 ms, todo 200; solo desde una conexión doméstica y una ejecución, sin comprobar el arranque en frío de Vercel ni de Neon (§7.8 del doc 08). Sin medir desde otras regiones ni con el Modo Live.
- Las trazas a Langfuse solo se han probado con un transporte simulado.
- El respaldo de las citas es solo léxico y sin umbral (cifras actuales en el primer punto de esta lista); que una cita respalde de verdad el texto en sentido semántico no está medido ([#403](https://github.com/jesusdltjdev/DailyFitness/issues/403)).
- La precisión de HNSW (*recall@10*) solo se midió con vectores sintéticos (§7.6 del doc 08); con el corpus real y con el hardware de Neon Free no está medida.

</details>

**Evaluación RAG (`eval-rag`):** cinco ejecuciones sobre 10 y 14 perfiles sintéticos, solo con un LLM falso o con el modelo local, superaron los cuatro criterios (seguridad, esquema JSON, citas existentes y *Hit Rate@5*). La tabla, lo que esas cifras **no** demuestran y el *recall* de HNSW con vectores sintéticos están en el [detalle técnico §6](14-DETALLE-TECNICO.md#6-evaluación-rag-eval-rag-y-sus-límites).

También se ha ejecutado con un modelo en la nube (Groq, `openai/gpt-oss-20b`, plan gratuito, 2026-12-16 a 2026-12-18) sobre los 14 perfiles sintéticos: se midieron 11 (los otros 3 chocaron con los límites del plan gratuito o con `json_validate_failed`); los 11 superan los *guardrails* de seguridad, citan solo fragmentos del corpus y recuperan la evidencia esperada (*Hit Rate@5* 11/11), con una latencia p95 de 2,2 s. **Punto débil:** solo 2 de 11 tienen las citas respaldadas por el texto (el modelo local, 7 de 14 con `qwen3.5-9b-coach` y 9 de 14 con `qwen4-swift` tras el control de #400), seguimiento en [#403](https://github.com/jesusdltjdev/DailyFitness/issues/403). Son datos inventados, un único modelo y pocas tandas: indican que el *pipeline* funciona con un proveedor real, no miden la calidad de un entrenador ([doc 08 §7.10](../backend/08-RAG_ARCHITECTURE_EVAL.md)).

<details>
<summary><strong>Limitaciones conocidas</strong></summary>

- El plan de 4 semanas del modelo local periodiza mal (repite el patrón de la primera semana). Las reglas del plan ya impiden que el día de hoy contradiga la decisión de seguridad; los planes guardados antes no se corrigen hasta generar otro.
- En los perfiles Demo, la configuración de entrenamiento de la vista móvil (`CU-11`) es de solo lectura; solo el escenario de alta la recalcula.
- Algunas cifras de la vista móvil (rachas, hipnograma, miniatura del recorrido) siguen siendo de ejemplo porque la API no las sirve.
- La vista móvil conserva unos 490 colores hexadecimales heredados fuera de los 32 *design tokens* (sobre todo tintes suaves y variantes que aún no tienen token). Una prueba (`designTokenLeaks.test.ts`) impide que aumenten y exige usar el token cuando el valor coincide; migrarlos todos requiere ampliar el conjunto de tokens, y queda para después de `v1.0.0`.

</details>

**No implementado:** cuentas de usuario, Apple Salud, Health Connect, app móvil nativa, modo oscuro, envío de sesiones al reloj y edición manual del plan.

## Estructura del repositorio

```text
DailyFitness/
├── apps/
│   ├── web/                 # SPA React: mobile/ (maqueta del iPhone),
│   │                        # cliente generado en src/api/generated
│   └── api/
│       ├── app/
│       │   ├── domain/      # motor determinista (zonas, carga, VFC, nutrición, seguridad)
│       │   ├── agent/       # grafo LangGraph, retriever, guardrails, fallback
│       │   ├── api/         # routers FastAPI /api/v1
│       │   ├── db/          # acceso a datos y contexto RLS
│       │   └── garmin/      # sincronización local
│       ├── db/migrations/   # 001–017 SQL versionado
│       └── scripts/         # export OpenAPI, ingesta del corpus
├── knowledge/               # corpus científico resumido y plantillas de consulta
├── tokens/                  # 32 design tokens (formato W3C)
├── tools/                   # generador del cliente y guarda de privacidad
├── docs/                    # especificaciones y ADR; empieza por MASTER_INDEX.md
└── compose.yaml             # stack local completo
```
