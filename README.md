# DailyFitness

[![CI](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/ci.yml/badge.svg)](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/ci.yml)
[![CodeQL](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/codeql.yml/badge.svg)](https://github.com/jesusdltjdev/DailyFitness/actions/workflows/codeql.yml)
[![License: Apache-2.0](docs/assets/badges/license-apache-2.0.svg)](LICENSE)

Entrenador híbrido (carrera, fuerza, recuperación y nutrición) en versión web. Un motor determinista en Python calcula las métricas y los límites de seguridad; un grafo RAG redacta la sesión del día y cita las fuentes que ha usado.

**Demo:** <https://dailyfitness-sigma.vercel.app>

> Las sesiones y explicaciones del Coach las genera una inteligencia artificial. Es orientación deportiva, no consejo médico: no diagnostica, no trata y no sustituye a un profesional sanitario.

## English summary

**DailyFitness** is a hybrid training web application covering running, strength, recovery, and nutrition.
A deterministic Python domain engine (`>= 90%` unit test coverage) computes physiological metrics and hard safety guardrails, while a 4-node LangGraph RAG workflow prescribes the daily session with cited evidence.
**Stack:** React 19, Vite 8, TypeScript 7, Tailwind CSS 4 · Python 3.14, FastAPI, Pydantic 2, LangGraph · PostgreSQL 17 with `pgvector` (HNSW) and Row Level Security.
**Live demo (read-only synthetic profiles, no login):** <https://dailyfitness-sigma.vercel.app>
**Run locally:** `git clone https://github.com/jesusdltjdev/DailyFitness.git && cd DailyFitness && docker compose up --build` (web at `http://localhost:5173`, API docs at `http://localhost:8000/docs`).
Licensed under [Apache-2.0](LICENSE) · See [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`SECURITY.md`](SECURITY.md).

## La demo

No pide cuenta ni claves. Incluye tres deportistas **inventados**, de solo lectura, con datos fijos hasta el 5 de diciembre de 2026:

| Perfil | Situación | Sesión precalculada |
| :--- | :--- | :--- |
| Atleta Óptimo (`demo-optimo`) | Recuperación y carga en rango | Mantiene el plan: intervalos en Z4 |
| Fatiga / VHR Crítica (`demo-fatiga`) | Poco sueño y pico de carga | Descanso, por los vetos de seguridad |
| Día Doble Sesión (`demo-doble`) | Carrera y fuerza el mismo día | Mantiene el plan: fuerza y carrera suave en Z2 |

Las sesiones y los planes de 4 semanas se generaron de antemano con el grafo del proyecto y un modelo local (`qwen3.5-9b-coach`). La demo no llama a ningún modelo mientras se usa.

## Capturas

Tomadas de la demo pública el 8 de diciembre de 2026 con el perfil inventado `demo-optimo`. El recorrido, los parciales y las series de la carrera también son sintéticos.

**Resumen**

![Pantalla Resumen: Fitness Score de 88, sesión de intervalos en Z4 propuesta por el Coach IA, constancia semanal y última actividad](docs/assets/screenshots/resumen.webp)

**Calendario del plan**

![Calendario del plan de 4 semanas con días de fuerza, series, rodaje, tirada larga y descanso, y el detalle del día seleccionado](docs/assets/screenshots/calendario.webp)

**Detalle de una carrera**

![Detalle de una carrera de 10,59 km: trazado del recorrido sobre mapa de OpenStreetMap (solo en perfiles Demo), ritmo, frecuencia cardíaca, desnivel y parciales por kilómetro](docs/assets/screenshots/carrera.webp)

**Evidencia del Coach**

![Cajón «Evidencia utilizada» del Coach IA con dos fragmentos citados, su puntuación RRF y las referencias bibliográficas](docs/assets/screenshots/coach-evidencia.webp)

## Qué hace

| Pantalla | Contenido |
| :--- | :--- |
| Resumen y Daily Briefing | *Fitness Score* (30 % descanso, 30 % nutrición, 40 % actividad), sesión del Coach, constancia, sueño, VHR y nutrición |
| Coach IA | Sesión del día, aviso de IA y cajón con los fragmentos de evidencia citados |
| Salud | Sueño, VHR, FC en reposo y otras constantes |
| Entreno y Calendario | Sesión estructurada (pasos, ejercicios, series y cargas), progresión y plan de 4 semanas |
| Carreras e Historial | Actividades, resumen semanal y eficiencia aeróbica (`Pa:Hr`) |
| Gimnasio en vivo | Series con peso y repeticiones, descanso y `sRPE`; en la demo no se guardan |
| Nutrición | Presupuesto de energía y macronutrientes del día y balance semanal |
| Perfil y conexiones | Nivel como corredor y, solo en local, sincronización con Garmin |

El usuario no escribe texto libre en ningún momento: solo elige opciones e introduce números. La API rechaza campos no declarados (`extra="forbid"`).

## Casos de uso

| ID | Caso de uso | Dónde está |
| :--- | :--- | :--- |
| `CU-01` | Demo inmutable y sincronización biométrica local | `apps/api/app/api/users.py`, `apps/api/app/garmin/` |
| `CU-02` | Cálculo fisiológico determinista | `apps/api/app/domain/` |
| `CU-03` | Prescripción diaria con RAG | `apps/api/app/agent/` |
| `CU-04` | Trazabilidad de la evidencia en la interfaz | `apps/web/src/components/EvidenceDrawer.tsx` |
| `CU-05` | Posponer o descansar, con la nutrición recalculada sin escribir nada | `POST /api/v1/nutrition/recalculate` |

Requisitos y criterios de aceptación: [`docs/core/02-REQUIREMENTS_AND_USE_CASES.md`](docs/core/02-REQUIREMENTS_AND_USE_CASES.md).

## Arquitectura

```mermaid
flowchart LR
    WEB["apps/web<br/>React + Vite<br/>(Vercel)"] -->|"cliente generado<br/>desde openapi.json"| API

    subgraph API["apps/api · FastAPI (Vercel Functions, Fráncfort)"]
        DOM["app/domain/<br/>cálculo determinista"]
        subgraph LG["LangGraph"]
            N1["1. Seguridad"] --> N2["2. Consultas por plantilla"] --> N3["3. Recuperación híbrida"] --> N4["4. Coach y guardrails"]
        end
        DOM --> N1
    end

    API --> DB[("Neon (UE)<br/>PostgreSQL 17 + pgvector<br/>RLS")]
    N4 -.->|"solo Modo Live (local)"| LLM["Gemini, OpenAI o<br/>modelo local"]
    INGEST["knowledge/<br/>ingesta offline"] -.-> DB
```

* **El modelo no calcula.** Propone tipo de sesión, pasos y ejercicios de un catálogo cerrado; el código calcula pulsaciones, cargas, duración y nutrición.
* **Seguridad antes y después del modelo.** Los límites de zona y esfuerzo se fijan antes de construir el *prompt*; el borrador se valida después. Hay un intento de corrección y, si falla, se sirve una sesión determinista.
* **Recuperación sin *embeddings* en tiempo de petición.** Las consultas salen de plantillas ya vectorizadas y combinan HNSW y búsqueda de texto con RRF sobre un corpus propio de 20 documentos (47 fragmentos).
* **Contrato primero.** `openapi.json` se exporta desde FastAPI, el cliente TypeScript se genera a partir de él y la CI falla si divergen.

| Capa | Tecnología |
| :--- | :--- |
| Web | React 19, Vite 8, TypeScript 7, Tailwind CSS 4, Recharts, Biome, Vitest, Playwright |
| API | Python 3.14, uv, FastAPI, Pydantic 2, LangGraph, Psycopg 3, Ruff, Pytest |
| Datos | PostgreSQL 17 con `pgvector` (índice HNSW) y *Row Level Security*; Neon en producción |
| *Embeddings* | `intfloat/multilingual-e5-small` (384 dimensiones), calculados offline |
| Entrega | GitHub Actions; cada cambio en `main` se despliega en Vercel (las migraciones y los datos de la base, no) |

Decisiones: [`ADR-002`](docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md). Su enmienda sustituye Google Cloud Run por Vercel Functions; las menciones a Cloud Run que quedan en la documentación ya no aplican.

## Estado real

**Implementado:** las pantallas anteriores, el motor determinista, el grafo RAG con *guardrails*, el registro de gimnasio, la sincronización con la Garmin Personal API (solo local) y la demo pública.

**Sin verificar:**

* Ningún proveedor de IA en la nube se ha probado con llamadas reales. Los modelos por defecto de Gemini y OpenAI no están confirmados.
* No se ha medido la latencia del Modo Live. Con un proveedor en la nube, dos intentos de 25 s pueden superar con mucho el objetivo de 8 s.
* Las trazas a Langfuse solo se han probado con un transporte simulado.

**Evaluación RAG (`eval-rag`).** Se ha ejecutado con un **LLM falso**, no con un modelo real. Con 10 perfiles sintéticos superó los cuatro criterios (seguridad, esquema JSON, citas existentes y *Hit Rate@5*), pero eso significa menos de lo que parece:

* La seguridad mide los *guardrails*: en 6 de los 10 casos el borrador falso se rechazó y se sirvió la sesión determinista.
* Las citas se comprueban por existencia, no porque el fragmento respalde el texto.
* *Hit Rate@5* discrimina poco: con *embeddings* sin significado también pasa.
* Con 47 filas, PostgreSQL recorre la tabla sin usar HNSW; la precisión aproximada del índice no está medida.

Detalle: [`docs/backend/08-RAG_ARCHITECTURE_EVAL.md`](docs/backend/08-RAG_ARCHITECTURE_EVAL.md).

**Limitaciones:**

* El plan de 4 semanas del modelo local periodiza mal y sus reglas no comprueban la decisión de seguridad del día: el calendario puede mostrar un día duro con un veto activo.
* La web no tiene pantalla para generar un plan nuevo; solo existe el endpoint.

**No implementado:** cuentas de usuario, Apple Salud, Health Connect, app móvil, modo oscuro, envío de sesiones al reloj y edición manual del plan.

## Arranque local

Requisito: Docker con Compose.

```bash
git clone https://github.com/jesusdltjdev/DailyFitness.git
cd DailyFitness
docker compose up --build
```

| Servicio | URL |
| :--- | :--- |
| Web | <http://localhost:5173> |
| API (documentación interactiva) | <http://localhost:8000/docs> |
| PostgreSQL | `localhost:5432` |

La base se crea con los tres perfiles Demo y sus sesiones precalculadas; no hacen falta claves. Para cambiar puertos o activar opciones, copia [`.env.example`](.env.example) a `.env` (nunca se versiona). Si el puerto 5432 está ocupado, define `DB_PORT`.

En local, Compose activa además el **Modo Live**. Para verlo como la demo pública, arranca con `ENABLE_LIVE_COACH=false` (en `.env` o como variable de entorno).

### Modo Live (opcional)

1. Carga el corpus y las plantillas. Necesita [uv](https://docs.astral.sh/uv/) y descarga el modelo de *embeddings*:

   ```bash
   cd apps/api
   DATABASE_OWNER_URL=postgresql://dailyfitness_owner:local_owner_only@localhost:5432/dailyfitness \
     uv run --group ingest python scripts/ingest_knowledge.py
   ```

   La contraseña es el valor local desechable de `compose.yaml`.

2. Elige el modelo en el selector **Live** de la web:
   * **Local:** por defecto se usa Ollama en el equipo anfitrión. Indica en `COMPOSE_LLM_LOCAL_MODEL` un modelo que tengas instalado.
   * **Gemini u OpenAI:** introduce tu propia clave. Se mantiene solo en la memoria de la pestaña.

### Perfil personal con Garmin (opcional)

Solo funciona en local. Define `ENABLE_PERSONAL_PROFILE=true` y `GARMIN_PERSONAL_API_TOKEN` en `.env`. Contrato y limitaciones: [`docs/backend/05-HEALTH_SYNC_CONTRACTS.md`](docs/backend/05-HEALTH_SYNC_CONTRACTS.md).

## Pruebas

Fuera de Docker hacen falta Node `>= 22.18`, `pnpm` (versión fijada en `package.json`) y `uv`. Instala primero las dependencias web con `pnpm install` en la raíz.

```bash
# API (en apps/api)
uv run ruff check . && uv run pytest --cov=app/domain --cov-fail-under=90

# Web (en apps/web)
pnpm biome check . && pnpm tsc --noEmit && pnpm vitest run && pnpm build

# Extremo a extremo: con el stack arrancado con ENABLE_LIVE_COACH=false (en apps/web)
pnpm exec playwright install chromium   # solo la primera vez
pnpm test:e2e

# Contrato OpenAPI (desde la raíz)
(cd apps/api && uv run python scripts/export_openapi.py)
pnpm --filter web generate:api
git diff --exit-code

# Guarda de privacidad (desde la raíz)
bash tools/privacy-guard.sh
```

Las pruebas de base de datos y `eval-rag` necesitan `DATABASE_OWNER_URL` apuntando a una base **desechable** y migrada; sin la variable se omiten en local. Más detalle: [`docs/infra/07-TESTING_AND_CI.md`](docs/infra/07-TESTING_AND_CI.md).

## Privacidad

* La demo desplegada solo contiene datos inventados; el script que prepara la base alojada excluye el perfil personal.
* La API usa un rol sin privilegios con *Row Level Security*: los perfiles Demo no se pueden modificar.
* La demo no admite claves ni Modo Live. En local, la clave BYOK no se guarda en el navegador, la base de datos, los registros ni las trazas.
* El *prompt* lleva métricas sin identificadores. Siguen siendo datos de salud: quitar el nombre no los anonimiza.
* El perfil personal existe solo en local. Si su propietario elige un proveedor en la nube, esas métricas salen del equipo; no se envían a Langfuse.
* El recorrido de tus carreras (perfil personal) se dibuja en la propia web, sin enviar coordenadas a un servicio de mapas; solo los perfiles Demo cargan teselas de OpenStreetMap bajo sus rutas inventadas.
* El navegador guarda en `localStorage` que se ha cerrado el aviso de la demo y el borrador del gimnasio.
* La CI falla si se versionan exportaciones de salud, volcados de base de datos, `.env` o valores con forma de credencial.

## Cómo se construyó

El propietario del repositorio actúa como *product owner*, arquitecto técnico y revisor: define los requisitos, las decisiones de arquitectura (`ADR-002`, `ADR-003`), el modelo de datos y los criterios de aceptación, y aprueba cada entrega.

La implementación se apoya en desarrollo asistido por IA (**Claude Code** y **Gemini**), acotado por una gobernanza escrita en [`AGENTS.md`](AGENTS.md) y verificada automáticamente en cada *pull request*:

* **Contratos y reglas explícitas:** motor de dominio 100 % determinista en `apps/api/app/domain/`, contrato `openapi.json` sincronizado con el cliente TypeScript y cero entradas de texto libre (`extra="forbid"`).
* **Definition of Done y CI obligatoria en `main`:** ningún cambio entra sin superar las cinco comprobaciones requeridas (`api` con `>= 90 %` de cobertura en dominio, `web`, `contracts`, `compose` extremo a extremo y `privacy`), además del análisis estático de CodeQL.
* **Qué implica para la calidad:** la IA acelera la implementación y las pruebas, pero las decisiones de diseño, los límites de seguridad fisiológica, la privacidad (RLS, datos sintéticos, guarda de secretos) y la coherencia de contratos se imponen por código y verificación automática, no por *prompt*.

## Futuro: app móvil

La app final prevista es **React Native (Expo)** sobre este mismo back-end, con Apple Salud y Health Connect. Está diseñada y **no implementada**: [`ADR-003`](docs/core/adr/ADR-003-mobile-react-native-final-app.md) y [requisitos de privacidad en la UE](docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md).

## Repositorio

| Ruta | Contenido |
| :--- | :--- |
| `apps/web` | Interfaz web |
| `apps/api` | API, dominio, agente, migraciones y *seeds* |
| `knowledge/` | Corpus científico resumido y plantillas de consulta |
| `tokens/` | Tokens de diseño |
| `tools/` | Generador del cliente y guarda de privacidad |
| `docs/` | Especificaciones; empieza por [`MASTER_INDEX.md`](docs/MASTER_INDEX.md) |

## Licencia

Distribuido bajo licencia [Apache-2.0](LICENSE). Consulta [`NOTICE`](NOTICE), [`SECURITY.md`](SECURITY.md) y [`CONTRIBUTING.md`](CONTRIBUTING.md).
