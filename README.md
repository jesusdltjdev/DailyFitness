<div align="center">

# DailyFitness

**Entrenador híbrido de carrera, fuerza, recuperación y nutrición, con IA explicable.**<br/>
Un motor determinista en Python fija los límites de seguridad y un grafo RAG en LangGraph redacta la sesión del día citando su evidencia.

<a href="https://dailyfitness-sigma.vercel.app"><img src="docs/assets/badges/demo.svg" alt="Abrir la demo en vivo" width="360"/></a>

### [dailyfitness-sigma.vercel.app](https://dailyfitness-sigma.vercel.app)

Sin registro, sin instalar nada · *Live demo, no sign-up* · [English summary](#english-summary)

[![CI](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/ci.yml/badge.svg)](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/ci.yml)
[![CodeQL](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/codeql.yml/badge.svg)](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/codeql.yml)
[![Monitorización](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/synthetic-monitoring.yml/badge.svg)](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/synthetic-monitoring.yml)
[![Release](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/release.yml/badge.svg)](https://github.com/jesusdltjdev/DailyFitness/releases)
[![License: All rights reserved](docs/assets/badges/license-proprietary.svg)](LICENSE)

<a href="https://dailyfitness-sigma.vercel.app"><img src="docs/assets/screenshots/movil-portada.webp" alt="Cuatro pantallas de DailyFitness en un iPhone simulado: Resumen con la tarjeta Entrenamiento (running), la misma tarjeta deslizada a la vista previa de gimnasio, Entreno con las tarjetas de running y de gimnasio por separado, y Nutrición" width="100%"/></a>

</div>

> [!TIP]
> **Para quien revisa el proyecto:** en 2 minutos, con enlaces, puedes comprobar requisitos, diseño, ADR, contrato, pruebas, CI, seguridad y trazabilidad en [**Verifica la metodología en 2 minutos**](#verifica-la-metodología-en-2-minutos).
> **English:** [summary and methodology at a glance](#english-summary).
> **Límites honestos:** lo que no está verificado, en el bloque «Sin verificar» de [Estado del proyecto](#estado-del-proyecto).

## English summary

**DailyFitness** is a hybrid running, strength, recovery and nutrition coach. It builds a rolling 4-week plan toward a race date, gives a safety-aware suggestion for each day, and re-places a missed session instead of dropping it.

- **Architecture:** a pure, deterministic Python domain engine sets the binding safety limits; stateless FastAPI endpoints serve it to a React iPhone mock-up through a typed client generated from `openapi.json`; the Coach is a LangGraph RAG workflow over Neon Postgres (`pgvector` HNSW + full-text search fused with RRF) that cites its evidence, run with a local LLM (and, in the public demo, a budget-capped live call that is off by default: Groq in the demo, with invented data only; an EU-hosted provider is required before any real use with personal data, see [ADR-013](docs/core/adr/ADR-013-proveedor-ue-version-oficial.md)). If a draft breaks a safety rule twice, a deterministic session is served instead.
- **Try it:** **[dailyfitness-sigma.vercel.app](https://dailyfitness-sigma.vercel.app)**. No login and invented data. The Coach prescription is a pre-generated snapshot by default; when the server-side live switch is on, it is generated live by Groq (US-hosted, free tier) from invented, identifier-free numbers, with a daily budget and a snapshot fallback. Before any real user or personal health data is processed, the provider must be migrated to an EU-hosted one (policy in [ADR-013](docs/core/adr/ADR-013-proveedor-ue-version-oficial.md), accepted 2026-12-16); the concrete provider is deliberately not chosen yet and nothing here claims GDPR or AI Act compliance. The older desktop view was retired in v0.5.0.
- **Verified:** five required CI checks gate `main` (`api`, `web`, `contracts`, `compose`, `privacy`). Run on 2026-12-16 (v0.6.1 code): 1,941 API tests pass (410 more need a database and are skipped in a plain local run; 5 expected failures; with the shared test database 2,328 pass), 312 web unit tests, 99.9 % coverage of the domain package (90 % enforced); mutation testing of the pure domain (on demand, not in CI; measured by hand on 2026-12-14 and 2026-12-15 in #281, #290 and #327) is documented in [doc 10](docs/backend/10-PRUEBAS_DE_MUTACION.md): 90-100 % on the safety-critical modules and 95-100 % on twelve more. Deterministic endpoints measured at a p95 of 355-516 ms (2026-12-13, one home connection, no cold-start check; [doc 08 §7.8](docs/backend/08-RAG_ARCHITECTURE_EVAL.md)).
- **Methodology at a glance:** requirements and use cases (16 functional and 11 non-functional requirements, 11 use cases), a design phase in Penpot with 32 W3C design tokens, 18 ADRs, a contract-first API, a quality gate on `main` (five required checks), CodeQL and dependency review, and one use case traced end to end from requirement to release. Every claim links to its evidence in [Verifica la metodología en 2 minutos](#verifica-la-metodología-en-2-minutos) (Spanish table; links and file names are language-neutral).
- **Limitation:** the native iPhone app is not built; some mock-up screens still use front-end sample data, and whether a citation truly supports the text is only measured lexically on 13 cases (10 supported, no threshold).
- **More:** [10-minute architecture tour](docs/core/00-RECORRIDO-DE-ARQUITECTURA.md) · [architecture diagrams](docs/core/ARQUITECTURA_DIAGRAMAS.md) · [ADR index](docs/core/adr/README.md) · run locally with `docker compose up --build`. Product, design and acceptance criteria are the author's; AI agents (Claude Code, Gemini) implement behind the CI gates.

> [!NOTE]
> Aviso de transparencia (art. 50 del Reglamento de IA de la UE), con el texto exacto que muestran la API (`AI_DISCLAIMER`) y la vista móvil: «Generado por IA · Orientación deportiva, no consejo médico». Las sesiones y explicaciones del Coach las genera una inteligencia artificial. En la demo pública se generaron de antemano con un modelo local y se sirven guardadas; si el interruptor del servidor está activado, las genera en el momento Groq (EE. UU.) a partir de cifras inventadas y, ante cualquier fallo, se sirve la guardada. Otros textos de la vista móvil son ejemplos escritos a mano. Es orientación deportiva, **no consejo médico**: no diagnostica, no trata y no sustituye a un profesional sanitario.

## Pruébala en un minuto

Abre **[la demo](https://dailyfitness-sigma.vercel.app)**. A la izquierda eliges el escenario y a la derecha se explica qué probar.

| | Haz esto | Qué verás |
| :---: | :--- | :--- |
| 1 | Elige **Sofía · Veto de seguridad** y pulsa **Briefing de hoy** | Poco sueño y VHR baja: la sesión de series se rebaja a rodaje suave y el plan guardado no cambia |
| 2 | Elige **Carlos · Atleta híbrido**; en **Resumen** desliza la tarjeta **Entrenamiento** a la sesión 2 (punto 2); en **Entreno** → **Empezar entrenamiento** | Vista previa del gimnasio y, en Entreno, las tarjetas de running y gimnasio por separado; gimnasio en vivo: series, pesos y descanso |
| 3 | Pulsa **Onboarding (8 pasos)** | Alta desde cero: objetivo, días disponibles y primer plan |
| 4 | Elige **Atleta Óptimo**, pulsa **Briefing de hoy** → **Ver evidencia utilizada** | El Coach con los fragmentos científicos que cita |

## Verifica la metodología en 2 minutos

Cada fila afirma algo concreto, enlaza la evidencia y dice cómo comprobarlo. Las cifras se contaron el 2026-12-16 con el código de `v0.6.1`; las que dependen de un comando llevan el comando.

| Qué se afirma | Evidencia | Cómo comprobarlo |
| :--- | :--- | :--- |
| **Requisitos y casos de uso** antes del código | [`02-REQUIREMENTS_AND_USE_CASES.md`](docs/core/02-REQUIREMENTS_AND_USE_CASES.md): 16 requisitos funcionales (`RF-01` a `RF-16`; `RF-06` quedó superado por [`ADR-011`](docs/core/adr/ADR-011-maqueta-movil-conectada.md)), 11 no funcionales (`RNF-01` a `RNF-11`) y 11 casos de uso (`CU-01` a `CU-11`). `CU-01` a `CU-10` llevan criterio *Given / When / Then* y tabla `Caso \| Entrada \| Esperado`; `CU-11` es un esbozo | Abrir el documento; `grep -c '^\| \*\*RF-' docs/core/02-REQUIREMENTS_AND_USE_CASES.md` devuelve 16 (`RNF`: 11) |
| **Fase de diseño** previa a la implementación | Diseño en Penpot (archivo `DailyFitness_iOS26_Light`, **no es público**); lo público es [`tokens/dailyfitness.tokens.json`](tokens/dailyfitness.tokens.json) (32 tokens W3C), las especificaciones en [`docs/design/`](docs/design), el [registro de diseño](docs/history/DESIGN_LOG.md), la [hoja de componentes](docs/assets/screenshots/diseno-componentes.webp) de más abajo y la etiqueta [`v0.1.0-design-freeze`](https://github.com/jesusdltjdev/DailyFitness/releases/tag/v0.1.0-design-freeze) (cierre de la fase de diseño, 2026-12-02; *pre-release*, no es una versión de producto) | Contar los `$value` del JSON de tokens (32); abrir la hoja de componentes |
| **Decisiones de arquitectura** registradas | [Índice de ADR](docs/core/adr/README.md): 18 ADR. 14 aceptados (`ADR-003` como diseño sin implementar y `ADR-013` como política con la elección de proveedor diferida), 3 sustituidos (`ADR-001`, `ADR-008` y `ADR-016` en la pestaña Entreno) y 1 propuesto (`ADR-017`, parcialmente aplicado) | Columna «Estado» del índice |
| **Contrato primero**: la API manda y el cliente se genera | [`openapi.json`](openapi.json), exportado desde FastAPI; el job `contracts` de [`ci.yml`](.github/workflows/ci.yml) lo vuelve a exportar, regenera el cliente TypeScript y falla si `git diff` no queda vacío | Pestaña *Checks* de cualquier PR fusionada (por ejemplo [#341](https://github.com/jesusdltjdev/DailyFitness/pull/341)): comprobación `contracts` |
| **Pruebas y cobertura** | 1941 pruebas de la API (410 necesitan base de datos y se omiten en una ejecución local simple; 5 fallos esperados) y 312 de la web; cobertura del dominio puro 99,9 % con mínimo exigido del 90 %; pruebas de mutación del dominio, a demanda y no en la CI ([guía](docs/backend/10-PRUEBAS_DE_MUTACION.md)); *fuzz* de la API con Schemathesis ([guía](docs/backend/09-FUZZING_API.md)) | `cd apps/api && uv run pytest -q` y `cd apps/web && pnpm vitest run` (ver [Pruebas](#pruebas)) |
| **Puerta de calidad** en `main` | Un *ruleset* de `main` exige cinco *checks*: `api`, `web`, `contracts`, `compose` y `privacy`, definidos en [`ci.yml`](.github/workflows/ci.yml) ([`ADR-009`](docs/core/adr/ADR-009-auto-merge-and-shared-worker-postgres.md)). El job `docs` (enlaces y rutas citadas) también corre en cada PR, pero no es obligatorio | El *ruleset* solo lo ve quien administra el repositorio; cualquier PR fusionada muestra en *Checks* las cinco comprobaciones en verde |
| **Seguridad y cadena de suministro** | [CodeQL](.github/workflows/codeql.yml); [revisión de dependencias](.github/workflows/dependency-review.yml) en las PR; [`security.yml`](.github/workflows/security.yml) con `pip-audit`, `pnpm audit` y OpenSSF Scorecard (informativos, no obligatorios); guarda de privacidad [`tools/privacy-guard.sh`](tools/privacy-guard.sh) (job `privacy`); SBOM CycloneDX generados por [`release.yml`](.github/workflows/release.yml); [`SECURITY.md`](SECURITY.md) y [auditoría del despliegue](docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md). No hay certificación ni auditoría externa | Pestaña *Actions*; los dos `.cdx.json` de la [release v0.6.0](https://github.com/jesusdltjdev/DailyFitness/releases/tag/v0.6.0) |
| **Trazabilidad** de requisito a *release* | Un caso de uso seguido de punta a punta: [tabla de abajo](#un-caso-de-uso-de-punta-a-punta-cu-10) | `gh pr view 184`, o seguir los enlaces |
| **Gobernanza y uso de IA** | [`AGENTS.md`](AGENTS.md) (límites de arquitectura, ramas, *Definition of Done*) y [`CONTRIBUTING.md`](CONTRIBUTING.md). Producto, requisitos y decisiones son del autor; el diseño lo dirige el autor con ayuda de agentes de IA; los agentes (Claude Code y Gemini) implementan el código detrás de las puertas de la CI | Leer ambos archivos; ver [Cómo se construyó](#cómo-se-construyó) |
| **Límites honestos** | Bloques «Sin verificar» y «Limitaciones conocidas» de [Estado del proyecto](#estado-del-proyecto): sin verificar la evaluación RAG con el proveedor en vivo, la latencia en la nube ni el respaldo semántico de las citas; la app nativa no existe | Abrir los desplegables de esa sección |

### Un caso de uso de punta a punta: `CU-10`

Recolocación de una sesión de carrera no realizada, con cada eslabón enlazado.

| Eslabón | Evidencia |
| :--- | :--- |
| Caso de uso y criterio de aceptación | [`CU-10`](docs/core/02-REQUIREMENTS_AND_USE_CASES.md#cu-10--recolocación-de-una-sesión-no-realizada), con tabla `Caso \| Entrada \| Esperado` de 6 filas |
| *Issue* | [#162](https://github.com/jesusdltjdev/DailyFitness/issues/162) «CU-10: Re-place a missed session» (cerrado) |
| Decisión | [`ADR-012`](docs/core/adr/ADR-012-objetivo-fecha-y-cadencia-del-plan.md) (objetivo, fecha y cadencia del plan; impacta en `CU-06` a `CU-10`) y [`ADR-011`](docs/core/adr/ADR-011-maqueta-movil-conectada.md) (demo *stateless*) |
| Diseño | Tableros de Penpot `DB_05f_Sesion_No_Realizada` y `DB_05f_Sesion_No_Realizada_Descartada` (verificados el 2026-12-13, según el propio caso de uso); resultado en la demo: [`03-sesion-no-realizada.webp`](docs/assets/demo/03-sesion-no-realizada.webp) |
| PR (fusionadas el 2026-12-13) | [#171](https://github.com/jesusdltjdev/DailyFitness/pull/171) dominio puro · [#184](https://github.com/jesusdltjdev/DailyFitness/pull/184) *endpoint* `POST /api/v1/plans/replace-missed` · [#193](https://github.com/jesusdltjdev/DailyFitness/pull/193) vista móvil |
| Pruebas | [`test_cu10_replace_missed_schema.py`](apps/api/tests/unit/test_cu10_replace_missed_schema.py) · [`test_cu10_replace_missed.py`](apps/api/tests/integration/test_cu10_replace_missed.py) · [`MissedSessionSlide.test.tsx`](apps/web/src/mobile/briefing/MissedSessionSlide.test.tsx) |
| Registro de cambios | [`CHANGELOG.md`](CHANGELOG.md), versión `0.4.0`: «Maqueta móvil conectada a la API (`CU-06` a `CU-10`)» y «Plan de entrenamiento con objetivo de carrera» |
| *Release* | [`v0.4.0`](https://github.com/jesusdltjdev/DailyFitness/releases/tag/v0.4.0) (las tres PR están en esa etiqueta) |

## Una vista, un proyecto

El producto es una app de iPhone y el desarrollo va **primero por la interfaz**: la web es hoy una [**maqueta interactiva**](https://dailyfitness-sigma.vercel.app), diseñada en Penpot y conectada a la API ([`ADR-011`](docs/core/adr/ADR-011-maqueta-movil-conectada.md)). Usa perfiles Demo inventados, de solo lectura: el alta, el plan, la decisión diaria y el descanso reactivo pasan por la API sin guardar nada. La versión de escritorio anterior (`/?legacy=1`) se retiró; su código se conserva fuera del repositorio.

La maqueta se conecta al *back-end* caso de uso a caso de uso ([estado](#estado-del-proyecto)).

### Recorrido en 60 segundos

<p align="center"><img src="docs/assets/demo/demo-movil.webp" alt="Grabación de la maqueta móvil: resumen, salud, entreno (tarjetas de running y gimnasio) y nutrición de Carlos, deslizamiento de la tarjeta Entrenamiento del Resumen a la vista previa de gimnasio y de vuelta, briefing del Coach, hoja de evidencia y sesión no realizada de Elena recolocada" width="270"/></p>

<sub>Grabación de ~60 s con datos inventados, sin audio y sin modelo local: el Coach sirve *snapshots* precalculados. Para volver a grabarla, consulta [«Grabar la demo»](docs/frontend/08-GRABAR_LA_DEMO.md), que incluye el guion de voz.</sub>

### Un mal día: el veto de seguridad

<img src="docs/assets/screenshots/movil-veto.webp" alt="Briefing con veto de seguridad: sueño de 4 horas 45 minutos, variabilidad cardíaca crítica, sobrecarga de entrenamiento y propuesta de rodaje suave en lugar de series" width="100%"/>

### Alta inicial y salud

<img src="docs/assets/screenshots/movil-alta.webp" alt="Pantallas de enfoque, objetivo de carrera y días disponibles del alta inicial, y pestaña Salud con sueño y variabilidad cardíaca" width="100%"/>

<details>
<summary><strong>Ver la demo completa, con el selector de escenarios</strong></summary>
<br/>
<img src="docs/assets/screenshots/movil-demo.webp" alt="Demo móvil: selector de escenarios a la izquierda, iPhone simulado en el centro y guía de prueba a la derecha" width="100%"/>
</details>

Incluye cuatro deportistas **inventados**, de solo lectura, con datos fijos hasta el 5 de diciembre de 2026 (`demo-inicio` se añadió en `v0.4.0`):

| Perfil | Situación | Sesión precalculada |
| :--- | :--- | :--- |
| Atleta Óptimo (`demo-optimo`) | Recuperación y carga en rango | Mantiene el plan: intervalos en Z4 |
| Fatiga / VHR Crítica (`demo-fatiga`) | Poco sueño y pico de carga | Descanso, por los vetos de seguridad |
| Día Doble Sesión (`demo-doble`) | Carrera y fuerza el mismo día | Mantiene el plan: fuerza y carrera suave en Z2 |
| Inicio 5K (`demo-inicio`) | Principiante con objetivo de 5K | Plan de 5K para principiante, con sus sesiones precalculadas |

Las sesiones y los planes de 4 semanas se generaron de antemano con el mismo grafo y un modelo local (`qwen3.5-9b-coach`) y se guardaron como *snapshots* ([`ADR-005`](docs/core/adr/ADR-005-demo-precomputed-local-llm-snapshots.md)). Por defecto la demo pública **no llama a ningún modelo** mientras se usa. Solo con el interruptor del servidor activado (`ENABLE_LIVE_DEMO`, apagado por defecto) la prescripción se genera en vivo con Groq (alojado en EE. UU., plan gratuito), únicamente con cifras inventadas y sin identificadores, con presupuesto diario y respaldo al *snapshot*. Antes de procesar usuarios o datos personales reales habrá que migrar a un proveedor alojado en la UE ([`ADR-013`](docs/core/adr/ADR-013-proveedor-ue-version-oficial.md), política aceptada el 2026-12-16): el proveedor concreto se elegirá entonces y esto no es una afirmación de cumplimiento.

<sub>Capturas de la interfaz de `v0.6.1` con perfiles Demo inventados, tomadas el 16 de diciembre de 2026 contra una pila local con los mismos datos de la demo pública (390×844, sin movimiento). Recorridos, parciales y series también son sintéticos.</sub>

## Índice

- [Verifica la metodología en 2 minutos](#verifica-la-metodología-en-2-minutos)
  - [Un caso de uso de punta a punta: `CU-10`](#un-caso-de-uso-de-punta-a-punta-cu-10)
- [Aspectos destacados](#aspectos-destacados)
- [Funcionalidades](#funcionalidades)
- [Arquitectura](#arquitectura)
  - [Vista general](#vista-general)
  - [Flujo de una petición](#flujo-de-una-petición)
  - [Grafo del Coach (LangGraph)](#grafo-del-coach-langgraph)
  - [Recuperación híbrida (RAG)](#recuperación-híbrida-rag)
  - [Modelo de datos y aislamiento (RLS)](#modelo-de-datos-y-aislamiento-rls)
- [Stack tecnológico](#stack-tecnológico)
- [Calidad, CI y entrega](#calidad-ci-y-entrega)
- [Estado del proyecto](#estado-del-proyecto)
- [Arranque local](#arranque-local)
- [Pruebas](#pruebas)
- [Privacidad y seguridad](#privacidad-y-seguridad)
- [Cómo se construyó](#cómo-se-construyó)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Hoja de ruta](#hoja-de-ruta)
- [Licencia](#licencia)

## Aspectos destacados

| Principio | Qué significa |
| :--- | :--- |
| **El modelo no decide la seguridad** | Los límites de zona, RPE y volumen los calcula el dominio **antes** del *prompt* y se vuelven a comprobar **después** sobre el borrador. Si falla dos veces, se sirve una sesión determinista. |
| **El modelo no calcula** | El LLM elige tipo de sesión, pasos y ejercicios de un catálogo cerrado. Pulsaciones, cargas, duración y nutrición las calcula el código. |
| **Evidencia trazable** | Cada sesión cita los fragmentos del corpus que la respaldan, con su puntuación RRF, visibles en el cajón «Evidencia utilizada». |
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

La vista móvil recorre además el alta de 8 pasos, el *Daily Briefing* con aceptación o rechazo del cambio propuesto, las pestañas Resumen, Salud, Entreno y Nutrición con sus pantallas de detalle, el gimnasio en vivo y los ajustes (código en [`apps/web/src/mobile`](apps/web/src/mobile)).

<details>
<summary><strong>Casos de uso y dónde están en el código</strong></summary>

| ID | Caso de uso | Implementación |
| :--- | :--- | :--- |
| `CU-01` | Demo inmutable y sincronización biométrica local | [`app/api/users.py`](apps/api/app/api/users.py), [`app/garmin/`](apps/api/app/garmin) |
| `CU-02` | Cálculo fisiológico determinista | [`app/domain/`](apps/api/app/domain) |
| `CU-03` | Prescripción diaria con RAG | [`app/agent/`](apps/api/app/agent) |
| `CU-04` | Trazabilidad de la evidencia en la interfaz | [`EvidenceSheet.tsx`](apps/web/src/mobile/briefing/EvidenceSheet.tsx) |
| `CU-05` | Posponer o descansar, con la nutrición recalculada sin escribir nada | `POST /api/v1/nutrition/recalculate` (vista móvil) |
| `CU-06`–`CU-11` | Alta, plan inicial, avance semanal, decisión diaria, sesión no realizada y configuración (vista móvil) | [`app/api/plans.py`](apps/api/app/api/plans.py), [`app/api/daily.py`](apps/api/app/api/daily.py), [`apiDataSource.ts`](apps/web/src/mobile/data/apiDataSource.ts) |

Requisitos y criterios de aceptación: [`docs/core/02-REQUIREMENTS_AND_USE_CASES.md`](docs/core/02-REQUIREMENTS_AND_USE_CASES.md).

</details>

## Arquitectura

Monorepo con dos aplicaciones desplegadas por separado y un contrato OpenAPI entre ellas. Decisiones principales en [`ADR-002`](docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md) (arquitectura) y [`ADR-004`](docs/core/adr/ADR-004-vercel-hobby-neon-free-hosting.md) (alojamiento en Vercel y Neon). Para una lectura guiada de 10 minutos, véase el [recorrido de arquitectura](docs/core/00-RECORRIDO-DE-ARQUITECTURA.md) y el [índice de ADR](docs/core/adr/README.md).

### Vista general

```mermaid
flowchart LR
    U(["Usuario<br/>navegador"])

    subgraph VERCEL["Vercel"]
        direction TB
        WEB["<b>apps/web</b><br/>React 19 · Vite 8 · TS 7<br/>SPA estática con CSP"]
        FW{{"Vercel Firewall<br/>120 req/min por IP en /api"}}
        subgraph API["<b>apps/api</b> · FastAPI en Vercel Functions (fra1)"]
            direction TB
            ROUTES["Routers /api/v1<br/>Pydantic extra=forbid"]
            DOMAIN["app/domain<br/>motor determinista"]
            AGENT["app/agent<br/>grafo LangGraph"]
            ROUTES --> DOMAIN
            ROUTES --> AGENT
            AGENT --> DOMAIN
        end
    end

    subgraph NEON["Neon · UE"]
        DB[("PostgreSQL 17<br/>pgvector HNSW · tsvector<br/>Row Level Security")]
    end

    subgraph LOCAL["Solo en local"]
        direction TB
        LLM["LLM del Modo Live<br/>Ollama, Gemini u OpenAI (BYOK)"]
        GARMIN["Garmin Personal API"]
        LF["Langfuse<br/>trazas opcionales"]
    end

    INGEST["knowledge/ + ingesta offline<br/>multilingual-e5-small · 384d"]
    GROQ["Groq (EE. UU.)<br/>demo en vivo, apagado por defecto<br/>solo cifras inventadas"]

    U --> WEB
    WEB -- "cliente generado<br/>desde openapi.json" --> FW --> ROUTES
    ROUTES -- "rol dailyfitness_app<br/>+ contexto RLS" --> DB
    AGENT -. "solo Modo Live" .-> LLM
    AGENT -. "solo si ENABLE_LIVE_DEMO" .-> GROQ
    AGENT -. "async, fail-open" .-> LF
    ROUTES -. "sincronización" .-> GARMIN
    INGEST -. "corpus y plantillas" .-> DB
```

La vista móvil vive en la misma SPA ([`apps/web/src/mobile`](apps/web/src/mobile)) y usa la misma API a través de [`apiDataSource.ts`](apps/web/src/mobile/data/apiDataSource.ts); el diagrama es la arquitectura vigente; la vista de escritorio anterior se retiró en `v0.5.0`.

**Principios de diseño**

- **Dominio puro.** [`app/domain/`](apps/api/app/domain) es Python determinista: sin FastAPI, SQL, HTTP ni LLM. Se prueba con cobertura `>= 90 %` obligatoria.
- **El modelo propone, el código dispone.** El LLM devuelve un borrador JSON validado por esquema; la sesión final la construye [`session_builder.py`](apps/api/app/agent/session_builder.py) con las zonas y cargas calculadas.
- **Demo sin coste de inferencia.** En producción el Coach sirve *snapshots* precalculados; el Modo Live con clave propia (`POST /api/v1/coach/prescribe`) está desactivado por configuración y responde `403`. La única llamada a un modelo desde producción es `POST /api/v1/coach/prescribe-demo` con Groq (plan gratuito), apagada por defecto (`ENABLE_LIVE_DEMO`), con presupuesto diario y respaldo al *snapshot*.
- **Contrato primero.** El cliente web en `apps/web/src/api/generated` se genera con `@hey-api/openapi-ts`; no hay tipos HTTP escritos a mano.

### Flujo de una petición

El mismo *frontend* habla con la API de dos formas, según el modo del Coach:

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant W as Web (React)
    participant A as API (FastAPI)
    participant D as Dominio
    participant G as Grafo LangGraph
    participant P as PostgreSQL (RLS)
    participant L as LLM

    U->>W: Abre el Resumen
    W->>A: GET /api/v1/users/{id}/prescription
    A->>P: set_config('app.current_user_id', id)
    P-->>A: Snapshot guardado (políticas RLS)
    A-->>W: DailyPrescription con citas

    rect rgba(127, 127, 127, 0.12)
    Note over U,L: Modo Live · solo en local, con ENABLE_LIVE_COACH
    U->>W: Elige proveedor (y su clave, solo en memoria)
    W->>A: POST /api/v1/coach/prescribe<br/>X-LLM-Provider · X-LLM-API-Key
    A->>P: Biometría, cargas, historial
    A->>D: Métricas, zonas, nutrición
    A->>G: invoke(CoachContext)
    G->>P: match_knowledge_chunks_by_template
    G->>L: Prompt con métricas sin identificadores
    L-->>G: Borrador JSON
    G-->>A: Borrador validado o fallback
    A-->>W: DailyPrescription (source_mode = live_byok)
    end
```

### Grafo del Coach (LangGraph)

Cuatro nodos en secuencia ([`app/agent/graph.py`](apps/api/app/agent/graph.py)). Los tres primeros son deterministas; solo el cuarto llama al modelo, y su salida no se sirve sin pasar los *guardrails*.

```mermaid
flowchart TD
    CTX(["CoachContext<br/>métricas numéricas sin identificadores"])

    N1["<b>① evaluate_safety_guardrails</b><br/>app/domain/safety_guardrails.py<br/>flags, zona máxima, RPE máximo, reducción de volumen"]
    N2["<b>② synthesize_queries</b><br/>app/agent/query_synthesizer.py<br/>elige claves de plantilla según contexto y flags"]
    N3["<b>③ retrieve_evidence</b><br/>app/agent/retriever.py<br/>HNSW + texto completo + RRF · hasta 8 fragmentos"]

    subgraph N4["<b>④ coach_and_guardrail</b> · app/agent/coach.py"]
        direction TB
        DRAFT["LLM redacta un borrador JSON<br/>con esquema forzado"]
        CHECK{"check_draft<br/>¿respeta seguridad, catálogo,<br/>nivel y citas?"}
        OK(["accepted / repaired"])
        FB(["fallback determinista<br/>session_plans.fallback_draft"])
        DRAFT --> CHECK
        CHECK -- "sí" --> OK
        CHECK -- "no · 1.er intento:<br/>se reenvían las violaciones" --> DRAFT
        CHECK -- "no · 2.º intento" --> FB
    end

    BUILD["<b>assemble_prescription</b><br/>el código calcula FC, cargas, duración y nutrición"]
    OUT(["DailyPrescription<br/>from_fallback · safety_flags · citations"])

    CTX --> N1 --> N2 --> N3 --> N4 --> BUILD --> OUT
```

Los *flags* del nodo ① son vinculantes y la decisión final aplica el límite más restrictivo:

| *Flag* | Cuándo se activa (resumen) | Límite |
| :--- | :--- | :--- |
| `SEVERE_BIOMETRIC_ANOMALY` | VFC en estado crítico con FC en reposo ≥ +12 lpm, o < 4 h de sueño con la peor valoración de la sesión anterior | Descanso |
| `VETO_Z4_Z5` | < 5 h de sueño, FC en reposo ≥ +10 lpm o última sesión con RPE ≥ 9, entre otras señales de mala recuperación | Z1, RPE ≤ 3 |
| `OVERLOAD_SPIKE` | ACWR > 1,5 con RPE ≥ 9 o monotonía semanal > 2 | Z2, RPE ≤ 6, −20 % volumen |
| `MODULATE_TO_Z2` | VFC moderadamente suprimida o deriva cardíaca, sin vetos más graves | Z2, RPE ≤ 6, −20 % volumen |
| `COLD_START_SAFE` | Menos de 7 días de historial o VFC calibrando | Z3, RPE ≤ 7 |
| `HYBRID_SPACING` | Interferencia alta entre carrera y fuerza | Sin ejercicios de pierna |
| `REDS_FLOOR` | Disponibilidad energética baja | Suelo calórico en nutrición |

Umbrales exactos en [`safety_guardrails.py`](apps/api/app/domain/safety_guardrails.py) y [`docs/core/02-DOMAIN_MATH_ENGINE.md`](docs/core/02-DOMAIN_MATH_ENGINE.md).

### Recuperación híbrida (RAG)

El corpus propio ([`knowledge/`](knowledge)) son 24 documentos científicos resumidos, troceados en 63 fragmentos. En tiempo de petición **no se calcula ningún *embedding***: las consultas salen de plantillas cuyo vector se calculó offline.

```mermaid
flowchart LR
    subgraph OFFLINE["Offline · scripts/ingest_knowledge.py"]
        direction TB
        MD["knowledge/*.md"] --> E5["multilingual-e5-small<br/>384 dimensiones"]
        QT["query_templates.json"] --> E5
    end

    E5 --> KC[("knowledge_chunks<br/>embedding · search_tsv")]
    E5 --> QTE[("query_template_embeddings")]

    subgraph SQL["PostgreSQL · match_knowledge_chunks_by_template(key, 5)"]
        direction TB
        KEY["template_key"] --> VEC["Vectorial<br/>coseno con índice HNSW<br/>top 30"]
        KEY --> LEX["Léxica<br/>websearch_to_tsquery('spanish')<br/>ts_rank_cd · top 30"]
        VEC --> RRF["Reciprocal Rank Fusion<br/>Σ 1 / (60 + rango)"]
        LEX --> RRF
        RRF --> TOP["top 5 por plantilla"]
    end

    QTE --> KEY
    KC --> VEC
    KC --> LEX
    TOP --> MERGE["retrieve_evidence<br/>intercala plantillas, sin duplicados<br/>máx. 8 fragmentos"]
```

- **HNSW** (`vector_cosine_ops`, `ef_search = 100`, `iterative_scan = relaxed_order`); IVFFlat está descartado por diseño.
- **RRF con k = 60** combina rangos, no puntuaciones, así que no hace falta normalizar el coseno frente a `ts_rank_cd`. Empates resueltos por `chunk_id` para que el resultado sea reproducible.
- Detalle y evaluación: [`docs/backend/08-RAG_ARCHITECTURE_EVAL.md`](docs/backend/08-RAG_ARCHITECTURE_EVAL.md).

### Modelo de datos y aislamiento (RLS)

17 migraciones SQL versionadas en [`apps/api/db/migrations`](apps/api/db/migrations). Todas las tablas de usuario cuelgan de `users` y llevan políticas RLS.

```mermaid
erDiagram
    users ||--o{ daily_biometrics : registra
    users ||--o{ workouts : realiza
    workouts ||--o{ strength_sets : contiene
    users ||--o{ daily_nutrition_logs : registra
    users ||--o{ daily_prescriptions : recibe
    users ||--o{ training_plans : sigue
    users ||--o{ weight_logs : registra
    users ||--o{ gym_routines : guarda

    users {
        text user_id PK
        boolean is_demo
        text runner_level
        text strength_level
    }
    daily_prescriptions {
        text user_id FK
        date prescription_date
        jsonb safety_flags
        jsonb citations
        boolean from_fallback
    }
    knowledge_chunks {
        text chunk_id PK
        vector_384 embedding "HNSW"
        tsvector search_tsv "GIN"
        knowledge_domain domain
    }
    query_template_embeddings {
        text template_key PK
        vector_384 embedding
        text lexical_query
    }
```

```mermaid
flowchart LR
    REQ["Petición<br/>user_id"] --> TX["Transacción con rol<br/><b>dailyfitness_app</b><br/>sin BYPASSRLS"]
    TX --> CFG["set_config<br/>app.current_user_id<br/>app.allow_personal_profile<br/>(local a la transacción)"]
    CFG --> POL{"Políticas RLS"}
    POL -- "SELECT" --> R["can_read_user_row<br/>solo filas de ese usuario"]
    POL -- "INSERT · UPDATE · DELETE" --> W["can_write_personal_row<br/>solo perfil personal habilitado<br/>is_demo = false"]
    W -. "perfil Demo" .-> DENY(["rechazado por PostgreSQL"])
```

El esquema completo, los roles y las funciones de búsqueda están en [`docs/backend/03-DATABASE_SCHEMA_RLS.md`](docs/backend/03-DATABASE_SCHEMA_RLS.md).

## Stack tecnológico

| Capa | Tecnología |
| :--- | :--- |
| **Web** | React 19, Vite 8, TypeScript 7 (estricto), Tailwind CSS 4 con 32 *design tokens* W3C, Biome, Vitest, Playwright |
| **API** | Python 3.14, uv, FastAPI, Pydantic 2, LangGraph, Psycopg 3, Ruff, Pytest |
| **Datos** | PostgreSQL 17, `pgvector` (HNSW), búsqueda de texto completo en español, *Row Level Security* |
| **IA** | `intfloat/multilingual-e5-small` (384d, offline) · LLM local por Ollama o BYOK (Gemini, OpenAI) solo en Modo Live · trazas en Langfuse |
| **Infraestructura** | Vercel (web estática y Python Functions en `fra1`), Vercel Firewall, Neon (UE), Docker Compose en local |
| **Entrega** | GitHub Actions, CodeQL, Dependabot, *rulesets* de rama, SemVer con [`CHANGELOG.md`](CHANGELOG.md) y GitHub Releases |

## Calidad, CI y entrega

Ningún cambio llega a `main` sin pasar las cinco comprobaciones obligatorias, y ninguno llega a producción sin una aprobación manual.

```mermaid
flowchart LR
    BR["Rama corta<br/>Conventional Commits"] --> PR["Pull request<br/>con plantilla"]

    subgraph CI["ci.yml · checks obligatorios del ruleset de main"]
        direction TB
        C1["api<br/>Ruff · Pytest · dominio ≥ 90 %"]
        C2["web<br/>Biome · tsc · Vitest · build"]
        C3["contracts<br/>OpenAPI ↔ cliente TS"]
        C4["compose<br/>stack completo + Playwright E2E"]
        C5["privacy<br/>guarda de datos y secretos"]
        C1 ~~~ C2 ~~~ C3 ~~~ C4 ~~~ C5
    end

    PR --> CI
    PR --> CQ["CodeQL"]
    CI --> AM["Auto-merge<br/>squash"]
    AM --> MAIN[("main")]
    MAIN --> TAG["Etiqueta vX.Y.Z"]
    TAG --> REL["release.yml<br/>GitHub Release<br/>desde CHANGELOG"]
    TAG --> DEP

    subgraph DEP["deploy.yml · manual, entorno production con aprobación"]
        direction TB
        D1["Migraciones Neon<br/>+ seed Demo"] --> D2["Deploy API<br/>Vercel"] --> D3["Deploy Web<br/>Vercel"] --> D4["Smoke checks<br/>de producción"]
    end
```

| Comprobación | Qué garantiza |
| :--- | :--- |
| `api` | Lint, tests de la API y **cobertura `>= 90 %` del dominio** (`app/domain`) |
| `web` | Formato y lint, tipado estricto, tests unitarios y *build* de producción |
| `contracts` | El `openapi.json` exportado y el cliente TypeScript generado coinciden con lo versionado |
| `compose` | El *stack* completo arranca en Docker y supera las pruebas extremo a extremo |
| `privacy` | No se versionan exportaciones de salud, volcados, `.env` ni valores con forma de credencial |

Las fusiones a `main` son automáticas una vez superados los *checks* ([`ADR-009`](docs/core/adr/ADR-009-auto-merge-and-shared-worker-postgres.md)). El despliegue **no** es automático: `deploy.yml` se lanza a mano con una etiqueta de versión, requiere aprobación en el entorno `production`, aplica las migraciones y termina con *smoke checks*. Guía de publicación y *rollback*: [`docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md`](docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md).

## Estado del proyecto

Versión actual: **v0.6.1** ([notas](CHANGELOG.md)). Lo último desplegado en producción es `b7e5bc3` (2026-12-14, código de `v0.6.0`), con la migración 017 aplicada en Neon; `v0.6.1` aún no se ha desplegado. Las versiones etiquetadas y publicadas están en [*Releases*](https://github.com/jesusdltjdev/DailyFitness/releases); el despliegue de una versión es siempre manual. Esta sección describe lo que está verificado y lo que no, sin adornos.

**Demo pública en vivo (producción):** el Coach en vivo está **activado** (`LIVE_PROVIDER=groq`, `ENABLE_LIVE_DEMO=true`), con Groq (EE. UU., plan gratuito) y solo datos inventados. Presupuesto diario de 90 llamadas al proveedor (12 por IP; una ejecución reserva hasta 4) y `LIVE_TPM_LIMIT=8000` (valores fijados en el despliegue según el [doc 12](docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md); los de por defecto en el código son 200 y 20; las variables de Vercel no se han vuelto a leer hoy): sale **aproximadamente una respuesta en vivo por minuto**; el resto son *snapshots* guardados **por diseño**, no un fallo. La dirección pública <https://dailyfitness-sigma.vercel.app> es fija (figura en el CV del propietario) y no debe cambiar nunca: pertenece al proyecto de Vercel `dailyfitness`, que no se renombra, no se borra ni se recrea.

**Implementado:** las pantallas anteriores, el motor determinista, el grafo RAG con *guardrails* y *fallback*, el registro de gimnasio y rutinas, la sincronización con Garmin (solo local), el prototipo móvil y la demo pública.

**Conectado a la API (demo *stateless*, sin guardar nada):** el alta con objetivo, fecha y disponibilidad (`CU-06`, `CU-07`), el avance semanal del plan (`CU-08`), la decisión diaria de aceptar o rechazar (`CU-09`) y la recolocación de una sesión no realizada (`CU-10`), con 4 perfiles Demo de objetivo de carrera y periodización (bloques de 3 semanas más 1 de descarga, puesta a punto y día de gimnasio ligero).

**Configuración de entrenamiento (`CU-11`, #182, en `v0.4.0`):** de solo lectura en los perfiles Demo; en el escenario de alta, confirmar un cambio rehace el plan con `POST /api/v1/plans/preview`.

**Añadido en `v0.5.0`:** la vista móvil lee el resumen, la salud y la nutrición de `GET /api/v1/users/{id}/dashboard` (`CU-01`, #210), muestra la prescripción guardada con su evidencia (`CU-04`, #207) y recalcula la nutrición al posponer o descansar (`CU-05`, #208).

<details>
<summary><strong>Sin verificar</strong></summary>

- La evaluación RAG con un modelo real solo se ha hecho con el modelo local; el proveedor en vivo de la demo (Groq, solo con datos inventados) y el futuro proveedor UE (Mistral u otro, elegido al ocurrir un disparador de [`ADR-013`](docs/core/adr/ADR-013-proveedor-ue-version-oficial.md)) aún no se han medido a escala ni con una evaluación `eval-rag` completa (el *runner* para Groq existe, [doc 08 §7.10](docs/backend/08-RAG_ARCHITECTURE_EVAL.md), pero **no se ha ejecutado** y no hay resultados); los modelos por defecto de Gemini y OpenAI no están confirmados.
- Latencia del Modo Live medida solo con el modelo local (2026-12-13, commit `1425b50`, `qwen3.5-9b-coach` por Ollama, equipo local de desarrollo): 1 llamada en frío de 7,4 s y 19 en caliente con mediana 5,1 s, p95 11,1 s (mín. 1,3 s, máx. 11,1 s). Con el modelo local el p95 supera el objetivo de 8 s. Ningún proveedor en la nube se ha medido y el objetivo de 8 s es para la nube: allí, dos intentos de 25 s pueden superarlo con mucho. La llamada «en frío» no lo fue del todo (el modelo ya estaba cargado), así que no mide la primera carga.
- Latencia de los *endpoints* deterministas públicos medida (2026-12-13, commit `6b760ff`, 30 llamadas por *endpoint*, 1 por segundo): mediana de 150 a 263 ms y p95 de 355 a 516 ms, todo 200; solo desde una conexión doméstica y una ejecución, sin comprobar el arranque en frío de Vercel ni de Neon (§7.8 del doc 08). Sin medir desde otras regiones ni con el Modo Live.
- Las trazas a Langfuse solo se han probado con un transporte simulado.
- El respaldo de las citas es solo léxico y sin umbral (10 de 13 casos con el modelo real en dos ejecuciones tras el cambio de *prompt* de 2026-12-14, antes 5-6 de 13); que una cita respalde de verdad el texto en sentido semántico no está medido.
- La precisión de HNSW (*recall@10*) solo se midió con vectores sintéticos (§7.6 del doc 08); con el corpus real y con el hardware de Neon Free no está medida.

</details>

<details>
<summary><strong>Evaluación RAG (<code>eval-rag</code>) y sus límites</strong></summary>

Cinco ejecuciones sobre 10 y luego 14 perfiles sintéticos (los 4 últimos, uno por objetivo de carrera), todas con los cuatro criterios superados (seguridad, esquema JSON, citas existentes y *Hit Rate@5*):

| Ejecución | Seguridad | Esquema | Citas | *Hit Rate@5* | Latencia por prescripción |
| :--- | ---: | ---: | ---: | ---: | :--- |
| LLM falso (CI, 2026-12-07) | 10/10 | 10/10 | 10/10 | 10/10 | — |
| `qwen3.5-9b-coach` local con *embeddings* reales (2026-12-13) | 10/10 | 10/10 | 10/10 | 10/10 | mediana 4,3 s, máx. 10,6 s |
| LLM falso, 14 perfiles con objetivos de carrera, *embeddings* reales (2026-12-13) | 14/14 | 14/14 | 14/14 | 14/14 (13/14 con los de prueba) | — |
| `qwen3.5-9b-coach` local, 14 perfiles, *embeddings* reales (2026-12-13) | 14/14 | 14/14 | 14/14 | 14/14 | mediana 5,3 s, máx. 11,0 s |
| `qwen3.5-9b-coach` local, 14 perfiles, *embeddings* reales, nueva ejecución (2026-12-13, `1e90e2b`) | 14/14 | 14/14 | 14/14 | 14/14 | mediana 5,3 s, máx. 11,0 s |

Con el modelo real y 10 perfiles, 7 borradores se aceptaron a la primera, 3 tras una reparación y ninguno se sustituyó por la sesión determinista; con 14 perfiles, 9, 5 y ninguno, también en la nueva ejecución (reparados `EVAL-05`, `EVAL-06`, `EVAL-07`, `EVAL-08` y `EVAL-14`; el respaldo de las citas coincide: 6 de 13 casos, 21 de 33 términos). El modelo no es determinista: otra ejecución del mismo día dio 4 reparaciones con 10 perfiles. Detalle en [`docs/backend/08-RAG_ARCHITECTURE_EVAL.md`](docs/backend/08-RAG_ARCHITECTURE_EVAL.md) (respaldo de las citas en §7.5). Lo que estos números no demuestran:

- Con el LLM falso, 6 de los 10 borradores se rechazaron y se sirvió la sesión determinista: la seguridad mide en buena parte los *guardrails*.
- Las citas existen, pero no siempre respaldan el texto. Una comprobación léxica sin umbral (cifras, zonas y tipos de sesión de la explicación frente al texto de los fragmentos citados) daba con el modelo real 5-6 de 13 casos respaldados, casi siempre porque la explicación describía la sesión con zonas que el fragmento no nombra. Tras pedir al modelo que no repita la sesión y comprobar sus cifras (doc 08 §7.9) da 10 de 13 en dos ejecuciones; siguen fallando `EVAL-05`, `EVAL-08` y `EVAL-11`. No entiende negaciones ni frases sin cifras.
- *Hit Rate@5* discrimina poco: con *embeddings* sin significado también pasa.
- Con 63 filas (47 antes de los objetivos de carrera), PostgreSQL recorre la tabla sin usar HNSW. Con vectores sintéticos de 384 dimensiones (el peor caso) el *recall@10* con `ef_search` 100 fue 1,000 con 47 filas, 0,998 con 1 000, 0,589 con 10 000 y 0,237 con 50 000; el índice solo se usa a partir de unas 10 000 filas. Con el corpus real y el hardware de Neon no está medido ([§7.6](docs/backend/08-RAG_ARCHITECTURE_EVAL.md)).

</details>

<details>
<summary><strong>Limitaciones conocidas</strong></summary>

- El plan de 4 semanas del modelo local periodiza mal (repite el patrón de la primera semana). Las reglas del plan ya impiden que el día de hoy contradiga la decisión de seguridad; los planes guardados antes no se corrigen hasta generar otro.
- En los perfiles Demo, la configuración de entrenamiento de la vista móvil (`CU-11`) es de solo lectura; solo el escenario de alta la recalcula.
- Algunas cifras de la vista móvil (rachas, hipnograma, miniatura del recorrido) siguen siendo de ejemplo porque la API no las sirve.

</details>

**No implementado:** cuentas de usuario, Apple Salud, Health Connect, app móvil nativa, modo oscuro, envío de sesiones al reloj y edición manual del plan.

## Arranque local

Requisitos: Docker (Docker Desktop en Windows y macOS, abierto y en marcha) con Compose v2; nada más. Probado con Docker 29 en Windows 11 (PowerShell): clonar y arrancar desde cero tarda unos 5 minutos, casi todo en la primera construcción de las imágenes; los arranques siguientes tardan segundos.

```bash
git clone https://github.com/jesusdltjdev/DailyFitness.git
cd DailyFitness
docker compose up --build
```

Espera a ver `Uvicorn running` y `VITE ready`; para arrancar en segundo plano usa `docker compose up --build -d --wait`.

| Servicio | URL | Variable para cambiar el puerto |
| :--- | :--- | :--- |
| Web (maqueta móvil) | <http://localhost:5173> | `WEB_PORT` |
| API (documentación interactiva) | <http://localhost:8000/docs> | `API_PORT` |
| PostgreSQL | `localhost:5432` | `DB_PORT` |

La base se crea con los cuatro perfiles Demo y sus sesiones precalculadas; no hacen falta claves. Para cambiar puertos o activar opciones, copia [`.env.example`](.env.example) a `.env` (nunca se versiona) o define la variable en el entorno (`$env:WEB_PORT = "15173"` en PowerShell, `WEB_PORT=15173` en Bash). Para convivir con otro proyecto de Compose, define también `COMPOSE_PROJECT_NAME`.

Comprueba que responde (en PowerShell usa `curl.exe`):

```bash
curl http://localhost:8000/api/v1/users
curl -X POST http://localhost:8000/api/v1/coach/prescribe-demo -H "content-type: application/json" -d '{"user_id":"demo-optimo"}'
```

La primera lista los cuatro perfiles Demo; la segunda devuelve el *snapshot* precalculado de la sesión del día. En la web, el selector de escenarios (ventana ancha) cambia entre ellos.

Para parar y borrar contenedores, volumen de datos e imágenes construidas: `docker compose down -v --rmi local`.

En local, Compose activa además el **Modo Live**. Para verlo como la demo pública, arranca con `ENABLE_LIVE_COACH=false`.

<details>
<summary><strong>Modo Live (opcional)</strong></summary>

1. Carga el corpus y las plantillas. Necesita [uv](https://docs.astral.sh/uv/) y descarga el modelo de *embeddings*:

   ```bash
   cd apps/api
   DATABASE_OWNER_URL=postgresql://dailyfitness_owner:local_owner_only@localhost:5432/dailyfitness \
     uv run --group ingest python scripts/ingest_knowledge.py
   ```

   La contraseña es el valor local desechable de `compose.yaml`.

2. Elige el modelo en el selector **Live** de la web:
   - **Local:** por defecto se usa Ollama en el equipo anfitrión. Indica en `COMPOSE_LLM_LOCAL_MODEL` un modelo que tengas instalado.
   - **Gemini u OpenAI:** introduce tu propia clave. Se mantiene solo en la memoria de la pestaña.

</details>

<details>
<summary><strong>Perfil personal con Garmin (opcional, solo local)</strong></summary>

Define `ENABLE_PERSONAL_PROFILE=true` y `GARMIN_PERSONAL_API_TOKEN` en `.env`. Contrato y limitaciones: [`docs/backend/05-HEALTH_SYNC_CONTRACTS.md`](docs/backend/05-HEALTH_SYNC_CONTRACTS.md).

</details>

## Pruebas

Fuera de Docker hacen falta Node `>= 22.18`, `pnpm` (versión fijada en `package.json`) y `uv`. Instala primero las dependencias web con `pnpm install` en la raíz.

```bash
# API (en apps/api)
uv run ruff check . && uv run pytest --cov=app/domain --cov-fail-under=90

# Web (en apps/web)
pnpm biome check . && pnpm tsc --noEmit && pnpm vitest run && pnpm build

# Extremo a extremo, con el stack arrancado con ENABLE_LIVE_COACH=false (en apps/web)
pnpm exec playwright install chromium   # solo la primera vez
pnpm test:e2e

# Contrato OpenAPI (desde la raíz)
(cd apps/api && uv run python scripts/export_openapi.py)
pnpm --filter web generate:api
git diff --exit-code

# Guarda de privacidad (desde la raíz)
bash tools/privacy-guard.sh
```

Las pruebas de base de datos y `eval-rag` necesitan `DATABASE_OWNER_URL` apuntando a una base **desechable** y migrada; sin la variable se omiten en local. Más detalle en [`docs/infra/07-TESTING_AND_CI.md`](docs/infra/07-TESTING_AND_CI.md).

## Privacidad y seguridad

- **Datos sintéticos en público.** La demo desplegada solo contiene perfiles inventados; el *seed* de la base alojada excluye el perfil personal.
- **Solo lectura por diseño.** La API usa un rol sin privilegios con *Row Level Security*: los perfiles Demo no se pueden modificar.
- **Sin claves en reposo.** La demo no admite claves ni Modo Live. En local, la clave BYOK no se guarda en el navegador, la base de datos, los registros ni las trazas.
- **Minimización.** El *prompt* lleva métricas sin identificadores. Siguen siendo datos de salud: quitar el nombre no los anonimiza.
- **Perfil personal solo en local.** Si su propietario elige un proveedor en la nube, esas métricas salen del equipo; no se envían a Langfuse. Que datos de Garmin salgan del equipo es uno de los disparadores de [`ADR-013`](docs/core/adr/ADR-013-proveedor-ue-version-oficial.md): antes habría que migrar a un proveedor alojado en la UE.
- **Superficie pública acotada.** CSP estricta en la web, CORS cerrado, límite de tamaño de cuerpo y *rate limit* por IP en la API ([`ADR-006`](docs/core/adr/ADR-006-public-api-traffic-protection.md)).
- **Almacenamiento del navegador.** la maqueta móvil no guarda nada en el navegador.

Política de divulgación responsable: [`SECURITY.md`](SECURITY.md). Análisis de cumplimiento en la UE (borrador): [`docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md`](docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md).

## Cómo se construyó

DailyFitness se desarrolla con una metodología de **ingeniería dirigida por especificación y asistida por IA**: las personas definen el producto y las restricciones, y los agentes de IA (**Claude Code** y **Gemini**) implementan dentro de ellas.

El orden de trabajo es **diseño en Penpot → prototipo navegable → casos de uso aprobados → *back-end***: la interfaz se valida con la demo antes de escribir la lógica.

| Fase | Responsable | Resultado |
| :--- | :--- | :--- |
| Producto y arquitectura | Autor del proyecto | Requisitos, criterios de aceptación, modelo de datos y decisiones registradas como [ADR](docs/core/adr) |
| Diseño | Autor del proyecto con agentes de IA | Pantallas y componentes en Penpot, con *design tokens* W3C |
| Gobernanza | Autor del proyecto | Reglas de trabajo de los agentes en [`AGENTS.md`](AGENTS.md): límites de arquitectura, flujo de ramas, *Definition of Done* |
| Implementación | Agentes de IA | Código y pruebas en ramas cortas, con *Conventional Commits* y una PR por cambio |
| Verificación | CI automatizada | Cinco *checks* obligatorios, análisis estático con CodeQL y cobertura mínima del dominio |
| Publicación | Autor del proyecto | Aprobación manual de cada despliegue a producción |

Los controles críticos se imponen por código y verificación automática, no por instrucciones a un modelo:

- **Contratos explícitos:** dominio 100 % determinista, `openapi.json` sincronizado con el cliente TypeScript y cero entradas de texto libre.
- **Seguridad y privacidad por construcción:** límites fisiológicos calculados por el dominio, aislamiento con RLS, datos sintéticos en público y guarda de secretos en CI.
- **Puerta de calidad en `main`:** un *ruleset* exige los cinco *checks* antes de fusionar ([`ADR-009`](docs/core/adr/ADR-009-auto-merge-and-shared-worker-postgres.md)).
- **Trazabilidad:** cada cambio va de *issue* a PR y a *release* ([GitHub Releases](https://github.com/jesusdltjdev/DailyFitness/releases)). Guía de contribución en [`CONTRIBUTING.md`](CONTRIBUTING.md).

<img src="docs/assets/screenshots/diseno-componentes.webp" alt="Hoja de componentes del sistema de diseño en Penpot: casillas de métricas, calendario semanal, instrumentos biométricos e iconos" width="100%"/>

<sub>Hoja de componentes del sistema de diseño en Penpot.</sub>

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

## Hoja de ruta

- **Siguiente:** medir el Coach en vivo (Groq en la demo) a escala (sin medir todavía). Cada versión se etiqueta y publica con `release.yml`; las publicadas están en [*Releases*](https://github.com/jesusdltjdev/DailyFitness/releases).
- **Antes del uso real:** migrar el proveedor de IA a uno alojado en la UE cuando ocurra el primer disparador (primer usuario real, cuentas [#311](https://github.com/jesusdltjdev/DailyFitness/issues/311) o datos de Garmin fuera del equipo); la elección del proveedor está diferida ([`ADR-013`](docs/core/adr/ADR-013-proveedor-ue-version-oficial.md)).
- **Corto plazo:** respaldo semántico de las citas, *recall* de HNSW con el corpus real y la latencia del Modo Live y de la base en el hardware de Neon (la de los *endpoints* deterministas ya está medida, §7.8 del doc 08).
- **App móvil:** React Native (Expo) sobre este mismo *back-end*, con Apple Salud y Health Connect. Su interfaz ya se puede probar en el prototipo web; la app nativa **no está implementada**: [`ADR-003`](docs/core/adr/ADR-003-mobile-react-native-final-app.md).

## Licencia

Copyright © 2026 jesusdltjdev. Todos los derechos reservados: el código se publica para su lectura y evaluación, no es software de código abierto ([`LICENSE`](LICENSE)). Las versiones hasta `v0.3.0` se publicaron bajo Apache-2.0. Consulta [`NOTICE`](NOTICE), [`SECURITY.md`](SECURITY.md) y [`CONTRIBUTING.md`](CONTRIBUTING.md).
