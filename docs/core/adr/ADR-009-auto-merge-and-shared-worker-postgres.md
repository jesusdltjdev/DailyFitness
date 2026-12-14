# ADR-009: Auto-merge con checks obligatorios y un único PostgreSQL compartido de pruebas para agentes

- **Estado:** Aceptado
- **Fecha:** 2026-12-08
- **Responsable:** `jesusdltjdev`
- **Referencias:** PR #102 (`docs: cut agent token use...`), PR #103 (`chore(dev): share one test Postgres between workers`), `AGENTS.md` (§3 y §4), `docs/infra/07-TESTING_AND_CI.md` (§2), `scripts/dev/worker-db.sh`, `scripts/dev/worker-db.ps1`, `.github/workflows/ci.yml`, `docs/history/GLOBAL_LOG.md`.

## Contexto

El flujo multiagente original combinaba dos cuellos de botella: (1) cada *worker* en worktrees paralelos levantaba su propio *stack* de `docker compose` (Postgres, migración, API y web, unos 455 MiB por *worker*), agotando la memoria de Docker Desktop al ejecutar dos *workers* en paralelo junto al *stack* local `daily`; y (2) exigir revisión cruzada entre pares de agentes y vigilar manualmente el cierre de CI consumía cuota y retrasaba la integración de cambios pequeños.

## Decisión

Adoptar dos reglas operativas complementarias para el desarrollo asistido por agentes:

1. **Auto-merge protegido por *ruleset* en `main` (PR #102):** se suspende temporalmente la revisión cruzada entre agentes; tras superar el DoD local, el agente asignado abre la PR, ejecuta `gh pr merge <n> --auto --squash --delete-branch --author-email 245175258+jesusdltjdev@users.noreply.github.com` y termina sin esperar a CI. Un *ruleset* en `main` bloquea la fusión hasta que pasen los cinco *checks* obligatorios (`api`, `web`, `contracts`, `compose`, `privacy`), con freno de seguridad hacia `.ai-bus/alerts/` ante dos fallos consecutivos, cambios en secretos o SQL destructivo.
2. **Un único PostgreSQL compartido para *workers* (PR #103):** los *workers* comparten un contenedor PostgreSQL (`dfshared`, `127.0.0.1:15600`, ~56–92 MiB en reposo) operado mediante `scripts/dev/worker-db.{sh,ps1}` (`up`, `create <name>`, `drop <name>`, `list`, `down`). Cada *worker* clona una base desechable desde `df_template` (reconstruida automáticamente al cambiar migraciones o *seeds*, excluyendo siempre `personal_profile.local.sql`) y ejecuta `uvicorn` y `vite` de forma nativa en sus propios puertos. El *stack* completo de `compose.yaml` queda reservado a tareas que modifiquen `Dockerfile` o `compose.yaml` y al job `compose` de CI.

## Alternativas

| Alternativa | Motivo de descarte |
| :--- | :--- |
| **Un `docker compose` completo por worktree** | Saturaba la memoria de Docker Desktop con dos *workers* paralelos y el entorno `daily`. |
| **Usar ramas remotas de Neon para pruebas de *workers*** | Introduce latencia de red, dependencia externa y riesgo de mezclar pruebas de desarrollo con la base en la nube. |
| **Fusión manual o *push* directo a `main`** | El *push* directo elude los cinco *checks* de CI; esperar fusión manual bloquea el paralelismo y consume tokens. |

## Consecuencias

- **Positivas:** reduce drásticamente el consumo de RAM en Docker Desktop, aísla las pruebas de cada *worker* con bases rápidas y reproducibles, y elimina esperas ociosas en CI manteniendo la protección automática de `main`.
- **Compromisos:** al suspender la revisión cruzada previa al *merge*, la detección de regresiones descansa completamente en el DoD local, la cobertura de dominio (`>= 90 %`), los cinco *checks* de CI y CodeQL.
