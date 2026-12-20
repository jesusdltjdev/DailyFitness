<div align="center">

# DailyFitness

**A hybrid running and strength coach with explainable AI.**<br/>
A deterministic Python engine sets the safety limits; a LangGraph RAG workflow drafts the day's session and cites its evidence.

<a href="https://dailyfitness-sigma.vercel.app"><img src="docs/assets/badges/demo.svg" alt="Open the live demo" width="360"/></a>

### [dailyfitness-sigma.vercel.app](https://dailyfitness-sigma.vercel.app)

Live now · no sign-up, nothing to install · invented demo data only · the app UI is in Spanish

[![CI](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/ci.yml/badge.svg)](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/ci.yml)
[![CodeQL](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/codeql.yml/badge.svg)](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/codeql.yml)
[![Synthetic monitoring](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/synthetic-monitoring.yml/badge.svg)](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/synthetic-monitoring.yml)
[![Release](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/release.yml/badge.svg)](https://github.com/jesusdltjdev/DailyFitness/releases)
[![License: All rights reserved](docs/assets/badges/license-proprietary.svg)](LICENSE)

</div>

<table>
<tr>
<td width="300" valign="top" align="center">

<a href="https://dailyfitness-sigma.vercel.app"><img src="docs/assets/demo/demo-corto.gif" alt="21-second recording of the live demo on an iPhone mock-up: Resumen tab, daily briefing, Coach recommendation, the Evidence drawer with cited studies, and the Entreno tab with the running and gym cards" width="280"/></a>

<sub>21 s, invented data · 18 diciembre 2026</sub>

</td>
<td valign="top">

**Try it in 30 seconds**

1. Open the **[live demo](https://dailyfitness-sigma.vercel.app)** (Carlos, a hybrid athlete, is pre-selected).
2. Tap **Briefing de hoy** and step to the Coach slide, then **Ver evidencia utilizada**: the studies behind the advice.
3. Pick **Sofía · Veto de seguridad** and open the briefing: a 4 h 28 m night and a 32 % HRV drop force a rest day, and the AI cannot override it.

**What I built**

- **Role:** I own the product, requirements, ADRs, design and quality gates; AI coding agents (Claude Code, Gemini) implement inside them, and I review each change before its PR is opened ([how it was built](#cómo-se-construyó)).
- **Safety by construction:** a pure-Python domain engine (99.9 % coverage, 90 % enforced) bounds every session; the model proposes, the code re-checks.
- **Tested and gated:** 2,500+ API tests, 400+ web unit tests and Playwright end-to-end tests with accessibility checks; five required CI checks on `main`, CodeQL and a generated, contract-first API client.
- **Evidence-backed RAG:** `pgvector` HNSW plus full-text search fused with RRF; every session cites its sources. Groq eval (2026-12-16 to 18): 11/11 profiles pass the safety guardrails (p95 2.2 s); only 2/11 cite text that truly supports the claim, measured before the fix in #400 and being re-measured ([#403](https://github.com/jesusdltjdev/DailyFitness/issues/403)).
- **Spec-driven delivery:** 16 functional and 11 non-functional requirements, 11 use cases, 18 ADRs, 32 W3C design tokens, 13 SemVer releases (`v0.1.0` to `v0.6.6`).

**Stack:** `React 19` · `TypeScript 7` · `Vite 8` · `Tailwind 4` · `FastAPI` · `Python 3.14` · `Pydantic 2` · `PostgreSQL 17` · `pgvector` · `LangGraph` · `Vercel` · `Neon` · `GitHub Actions` · `Playwright` · `Docker Compose`

</td>
</tr>
</table>

<p align="center"><a href="https://dailyfitness-sigma.vercel.app"><img src="docs/assets/screenshots/movil-vistazo.webp" alt="Three DailyFitness screens on a simulated iPhone: Resumen with the Estado físico score and the day's training, a safety-veto briefing that turns the day into mandatory rest, and the Evidence drawer with cited studies and DOIs" width="100%"/></a></p>

<sub>DailyFitness screens on a local stack with the public demo's invented data (390×844) · 18 diciembre 2026</sub>

**For a technical review:** [10-minute architecture tour](docs/core/00-RECORRIDO-DE-ARQUITECTURA.md) · [claims with their evidence](docs/core/15-EVIDENCIA-Y-ESTADO.md#verifica-la-metodología-en-2-minutos) · [diagrams](docs/core/ARQUITECTURA_DIAGRAMAS.md) · [18 ADRs](docs/core/adr/README.md) · [tests and `eval-rag` tables](docs/core/14-DETALLE-TECNICO.md) · [CI runs on `main`](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/ci.yml?query=branch%3Amain) · [changelog](CHANGELOG.md) · run it locally with `docker compose up --build`.

> [!NOTE]
> **Limits, stated up front.** The native iPhone app is not built; the web app is an interactive mock-up on a real API. There are no user accounts: the public demo only serves invented, read-only profiles. The live Coach runs on Groq (US-hosted) with invented data only; an EU-hosted provider is required before any real personal data ([ADR-013](docs/core/adr/ADR-013-proveedor-ue-version-oficial.md)). Sports guidance, **not medical advice**.

## English summary

**DailyFitness** is a hybrid running, strength, recovery and nutrition coach. It builds a rolling 4-week plan toward a race date, gives a safety-aware suggestion for each day, and re-places a missed session instead of dropping it.

- **Architecture:** a pure, deterministic Python domain engine sets the binding safety limits; stateless FastAPI endpoints serve it to a React iPhone mock-up through a typed client generated from `openapi.json`. The Coach is a LangGraph RAG workflow over Neon Postgres (`pgvector` HNSW + full-text search fused with RRF). If a draft breaks a safety rule twice, a deterministic session is served instead.
- **Live or stored?** In the public demo the Coach is generated live by Groq within a daily budget (roughly one live answer per minute); every other request, and any provider error, gets a stored snapshot made earlier with a local model. Both pass the same safety checks.
- **Verified:** five required CI checks gate `main` (`api`, `web`, `contracts`, `compose`, `privacy`); mutation testing of the safety-critical domain modules scores 90-100 % ([doc 10](docs/backend/10-PRUEBAS_DE_MUTACION.md)); every claim links to its evidence in [this table](docs/core/15-EVIDENCIA-Y-ESTADO.md#verifica-la-metodología-en-2-minutos).
- **Weak spot:** whether a citation truly supports the text is only checked lexically today (2/11 with Groq before #400, 9/14 with a local model after it); a semantic check is in progress ([#403](https://github.com/jesusdltjdev/DailyFitness/issues/403)).

> [!NOTE]
> Aviso de transparencia (art. 50 del Reglamento de IA de la UE), con el texto exacto que muestran la API (`AI_DISCLAIMER`) y la vista móvil: «Generado por IA · Orientación deportiva, no consejo médico». Las sesiones y explicaciones del Coach las genera una inteligencia artificial: en la demo pública, Groq (EE. UU.) en el momento a partir de cifras inventadas, o una sesión guardada generada antes con un modelo local. Es orientación deportiva, **no consejo médico**: no diagnostica, no trata y no sustituye a un profesional sanitario.

## Índice

- [Pruébala en un minuto](#pruébala-en-un-minuto) · [Arquitectura](#arquitectura) · [Cómo se construyó](#cómo-se-construyó) · [Stack tecnológico](#stack-tecnológico)
- [Calidad, CI y entrega](#calidad-ci-y-entrega) · [Estado del proyecto](#estado-del-proyecto) · [Arranque local](#arranque-local) · [Pruebas](#pruebas)
- [Privacidad y seguridad](#privacidad-y-seguridad) · [Hoja de ruta](#hoja-de-ruta) · [Licencia](#licencia)
- Ampliación: [evidencia y estado detallado](docs/core/15-EVIDENCIA-Y-ESTADO.md) (metodología, `CU-10` de punta a punta, funcionalidades, límites) · [detalle técnico](docs/core/14-DETALLE-TECNICO.md) (flujos, grafo, RAG, datos, `eval-rag`)

## Pruébala en un minuto

Abre **[la demo](https://dailyfitness-sigma.vercel.app)**. A la izquierda eliges el escenario y a la derecha se explica qué probar.

| | Haz esto | Qué verás |
| :---: | :--- | :--- |
| 1 | Elige **Sofía · Veto de seguridad** y pulsa **Briefing de hoy** | Poco sueño y VHR baja: el veto confirma el descanso obligatorio y el plan guardado no cambia |
| 2 | Elige **Carlos · Atleta híbrido**; en **Resumen** desliza la tarjeta **Entrenamiento** a la sesión 2 (punto 2); en **Entreno** → **Empezar entrenamiento** | Vista previa del gimnasio y, en Entreno, las tarjetas de running y gimnasio por separado; gimnasio en vivo: series, pesos y descanso |
| 3 | Pulsa **Onboarding (8 pasos)** | Alta desde cero: objetivo, días disponibles y primer plan |
| 4 | Elige **Carlos · Atleta híbrido**, pulsa **Briefing de hoy** → **Ver evidencia utilizada** | El Coach con los fragmentos científicos que cita |

## Arquitectura

Monorepo con dos aplicaciones desplegadas por separado y un contrato OpenAPI entre ellas ([`ADR-002`](docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md), [`ADR-004`](docs/core/adr/ADR-004-vercel-hobby-neon-free-hosting.md)). Lectura guiada: [recorrido de arquitectura](docs/core/00-RECORRIDO-DE-ARQUITECTURA.md).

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
    GROQ["Groq (EE. UU.)<br/>demo en vivo con presupuesto diario<br/>solo cifras inventadas"]

    U --> WEB
    WEB -- "cliente generado<br/>desde openapi.json" --> FW --> ROUTES
    ROUTES -- "rol dailyfitness_app<br/>+ contexto RLS" --> DB
    AGENT -. "solo Modo Live" .-> LLM
    AGENT -. "si ENABLE_LIVE_DEMO" .-> GROQ
    AGENT -. "async, fail-open" .-> LF
    ROUTES -. "sincronización" .-> GARMIN
    INGEST -. "corpus y plantillas" .-> DB
```

- **El modelo no decide la seguridad.** Los límites de zona, RPE y volumen los calcula [`app/domain/`](apps/api/app/domain) (Python determinista, sin FastAPI, SQL, HTTP ni LLM) **antes** del *prompt* y se vuelven a comprobar **después** sobre el borrador; si falla dos veces, se sirve una sesión determinista.
- **El modelo no calcula.** El LLM elige tipo de sesión, pasos y ejercicios de un catálogo cerrado; pulsaciones, cargas, duración y nutrición las calcula el código ([`session_builder.py`](apps/api/app/agent/session_builder.py)).
- **RAG híbrido sin *embeddings* en caliente.** Consultas por plantilla vectorizadas offline; búsqueda HNSW y de texto completo fusionadas con *Reciprocal Rank Fusion* dentro de PostgreSQL.
- **Aislamiento en la base de datos.** Rol sin privilegios y *Row Level Security*: los perfiles Demo son de solo lectura por política SQL, no por convención.
- **Contrato primero y cero texto libre.** El cliente TypeScript se genera de `openapi.json` (la CI falla si divergen) y la API rechaza campos no declarados (`extra="forbid"`).

Flujo de una petición, grafo del Coach, RAG y modelo de datos: [detalle técnico](docs/core/14-DETALLE-TECNICO.md).

## Cómo se construyó

Ingeniería **dirigida por especificación y asistida por IA**: el autor define el producto y las restricciones, y los agentes de IA (**Claude Code** y **Gemini**) implementan dentro de ellas. Orden de trabajo: **diseño en Penpot → prototipo navegable → casos de uso aprobados → *back-end***.

| Fase | Responsable | Resultado |
| :--- | :--- | :--- |
| Producto y arquitectura | Autor | Requisitos, criterios de aceptación, modelo de datos y [ADR](docs/core/adr) |
| Diseño | Autor con agentes de IA | Pantallas y componentes en Penpot, con *design tokens* W3C |
| Gobernanza | Autor | Reglas de los agentes en [`AGENTS.md`](AGENTS.md): límites de arquitectura, ramas, *Definition of Done* |
| Implementación | Agentes de IA | Código y pruebas en ramas cortas, una PR por cambio |
| Revisión | Autor | Revisa cada cambio antes de que el agente abra la PR |
| Verificación | CI automatizada | Cinco *checks* obligatorios, CodeQL y cobertura mínima del dominio |
| Publicación | Autor | Aprobación manual de cada despliegue a producción |

La revisión del autor ocurre antes de abrir la PR, así que no aparece como aprobación en GitHub. Los controles críticos se imponen por código y verificación automática, no por instrucciones a un modelo. Ejemplo completo de requisito a *release*: [`CU-10` de punta a punta](docs/core/15-EVIDENCIA-Y-ESTADO.md#un-caso-de-uso-de-punta-a-punta-cu-10).

## Stack tecnológico

| Capa | Tecnología |
| :--- | :--- |
| **Web** | React 19, Vite 8, TypeScript 7 (estricto), Tailwind CSS 4 con 32 *design tokens* W3C, Biome, Vitest, Playwright |
| **API** | Python 3.14, uv, FastAPI, Pydantic 2, LangGraph, Psycopg 3, Ruff, Pytest |
| **Datos** | PostgreSQL 17, `pgvector` (HNSW), búsqueda de texto completo en español, *Row Level Security* |
| **IA** | `intfloat/multilingual-e5-small` (384d, offline) · Groq en la demo pública · LLM local por Ollama o BYOK (Gemini, OpenAI) solo en Modo Live · trazas en Langfuse |
| **Infraestructura** | Vercel (web estática y Python Functions en `fra1`), Vercel Firewall, Neon (UE), Docker Compose en local |
| **Entrega** | GitHub Actions, CodeQL, Dependabot, *rulesets* de rama, SemVer con [`CHANGELOG.md`](CHANGELOG.md) y GitHub Releases |

## Calidad, CI y entrega

Ningún cambio llega a `main` sin pasar las cinco comprobaciones obligatorias, y ninguno llega a producción sin una aprobación manual.

| Comprobación | Qué garantiza |
| :--- | :--- |
| `api` | Lint, tests de la API y **cobertura `>= 90 %` del dominio** (`app/domain`) |
| `web` | Formato y lint, tipado estricto, tests unitarios y *build* de producción |
| `contracts` | El `openapi.json` exportado y el cliente TypeScript generado coinciden con lo versionado |
| `compose` | El *stack* completo arranca en Docker y supera las pruebas extremo a extremo (Playwright, con comprobaciones de accesibilidad) |
| `privacy` | No se versionan exportaciones de salud, volcados, `.env` ni valores con forma de credencial |

Las fusiones a `main` son automáticas una vez superados los *checks* ([`ADR-009`](docs/core/adr/ADR-009-auto-merge-and-shared-worker-postgres.md)). El despliegue **no** es automático: `deploy.yml` se lanza a mano con una etiqueta de versión, requiere aprobación en el entorno `production`, aplica las migraciones y termina con *smoke checks*; un flujo programado vigila la demo publicada. Canal completo en el [detalle técnico §5](docs/core/14-DETALLE-TECNICO.md#5-canal-de-calidad-y-entrega); publicación y *rollback* en [`docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md`](docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md).

## Estado del proyecto

Versión actual: **v0.6.6** ([notas](CHANGELOG.md), [*Releases*](https://github.com/jesusdltjdev/DailyFitness/releases)), desplegada el 2026-12-18.

- **Funciona:** el motor determinista, el grafo RAG con *guardrails* y *fallback*, la maqueta móvil conectada a la API (alta, plan, avance semanal, decisión diaria, sesión no realizada, resumen, salud y nutrición, `CU-01` a `CU-11`), el gimnasio en vivo y la demo pública con cuatro perfiles inventados.
- **Sin verificar:** el respaldo semántico de las citas ([#403](https://github.com/jesusdltjdev/DailyFitness/issues/403)); el *recall* de HNSW con el corpus real (solo con vectores sintéticos); la latencia en la nube a escala (los *endpoints* deterministas dieron un p95 de 355-516 ms el 2026-12-13, una conexión doméstica, sin arranque en frío); las trazas a Langfuse, solo con un transporte simulado.
- **No implementado:** cuentas de usuario, app móvil nativa, Apple Salud, Health Connect, modo oscuro y edición manual del plan.

Cifras de `eval-rag`, limitaciones conocidas y el resto de lo no verificado: [estado detallado](docs/core/15-EVIDENCIA-Y-ESTADO.md#estado-detallado).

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

La base se crea con los cuatro perfiles Demo y sus sesiones precalculadas; no hacen falta claves. Para cambiar puertos o activar opciones, copia [`.env.example`](.env.example) a `.env` (nunca se versiona). Comprobaciones con `curl`, el **Modo Live** y el perfil personal con Garmin: [detalle técnico §7](docs/core/14-DETALLE-TECNICO.md#7-arranque-local-comprobaciones-y-opciones).

## Pruebas

Fuera de Docker hacen falta Node `>= 22.18`, `pnpm` (versión fijada en `package.json`) y `uv`. Instala primero las dependencias web con `pnpm install` en la raíz.

```bash
# API (en apps/api)
uv run ruff check . && uv run pytest --cov=app/domain --cov-fail-under=90

# Web (en apps/web)
pnpm biome check . && pnpm tsc --noEmit && pnpm vitest run && pnpm build
```

Las pruebas de base de datos y `eval-rag` necesitan `DATABASE_OWNER_URL` apuntando a una base **desechable** y migrada; sin la variable se omiten en local. Extremo a extremo, contrato OpenAPI y guarda de privacidad: [detalle técnico §8](docs/core/14-DETALLE-TECNICO.md#8-todas-las-pruebas).

## Privacidad y seguridad

- **Datos sintéticos en público y solo lectura.** La demo solo contiene perfiles inventados, protegidos contra escritura en la API, por *Row Level Security* y por un *trigger* de la base.
- **Sin claves de usuario.** La demo no admite claves propias (BYOK); la clave de Groq es del servidor, vive solo como variable sensible en Vercel y nunca llega al navegador, al repositorio, a los registros ni a las trazas.
- **Minimización.** El *prompt* lleva métricas sin identificadores. Siguen siendo datos de salud: quitar el nombre no los anonimiza.
- **Superficie pública acotada.** CSP estricta, CORS cerrado, límite de tamaño de cuerpo y *rate limit* por IP ([`ADR-006`](docs/core/adr/ADR-006-public-api-traffic-protection.md)).

Divulgación responsable: [`SECURITY.md`](SECURITY.md). Análisis de cumplimiento en la UE (borrador): [`docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md`](docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md).

## Hoja de ruta

- **Siguiente (`v1.0.0`):** respaldo semántico de las citas y nueva medición con Groq ([#403](https://github.com/jesusdltjdev/DailyFitness/issues/403)), alerta si el Coach en vivo deja de responder y revisión final de las cifras publicadas.
- **Antes del uso real:** migrar a un proveedor de IA alojado en la UE cuando ocurra el primer disparador (primer usuario real, cuentas [#311](https://github.com/jesusdltjdev/DailyFitness/issues/311) o datos de Garmin fuera del equipo) ([`ADR-013`](docs/core/adr/ADR-013-proveedor-ue-version-oficial.md)).
- **App móvil:** React Native (Expo) sobre este mismo *back-end*, con Apple Salud y Health Connect; **no está implementada** ([`ADR-003`](docs/core/adr/ADR-003-mobile-react-native-final-app.md)).

## Licencia

Copyright © 2026 jesusdltjdev. Todos los derechos reservados: el código se publica para su lectura y evaluación, no es software de código abierto ([`LICENSE`](LICENSE)). Las versiones hasta `v0.3.0` se publicaron bajo Apache-2.0. Consulta [`NOTICE`](NOTICE), [`SECURITY.md`](SECURITY.md) y [`CONTRIBUTING.md`](CONTRIBUTING.md).
