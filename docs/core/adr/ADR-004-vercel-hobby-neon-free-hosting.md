# ADR-004: Alojamiento en Vercel Hobby y Neon Free para web y API (descarte de Google Cloud)

- **Estado:** Aceptado, enmendado (enmienda el alojamiento de `apps/api` definido en `ADR-002`; despliegue actualizado el 2026-12-18)
- **Fecha:** 2026-12-07
- **Responsable:** `jesusdltjdev`
- **Referencias:** PR #65 (`ci: host the API on Vercel in Frankfurt`), `docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md` (enmienda 2026-12-07), `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md`, `docs/history/GLOBAL_LOG.md`, `apps/api/vercel.json`.

## Contexto

`ADR-002` planteaba desplegar `apps/web` en Vercel y el contenedor Docker de `apps/api` en Google Cloud Run (`europe-southwest1`, Madrid, *Always Free Tier*), conectado a Neon Free UE (`PostgreSQL 17` + `pgvector 0.8.7`). Al preparar la publicación de la demo pública, Google Cloud exigió un prepago para activar la facturación, incompatible con el objetivo de mantener la demo de portafolio a coste cero.

## Decisión

Alojar tanto el front-end (`apps/web`, `https://dailyfitness-sigma.vercel.app`) como la API (`apps/api`, `https://dailyfitness-api.vercel.app`) en **Vercel Hobby**, ejecutando FastAPI como *Vercel Functions* (Python 3.14) en la región `fra1` (Fráncfort), junto a **Neon Free UE**.

- `apps/api/Dockerfile` y `compose.yaml` se conservan exclusivamente para el entorno local y el job `compose` de CI.
- Las *preview deployments* de ambos proyectos quedan protegidas mediante Vercel Authentication.
- Desde el 2026-12-08 Vercel permanece desconectado de GitHub: un *merge* a `main` no publica automáticamente; la demo se despliega por tandas con `vercel deploy --prod` desde un clon limpio de `main` para no agotar el límite diario de despliegues del plan Hobby.
- Las migraciones y *seeds* de Neon se aplican de forma separada mediante `apps/api/scripts/setup_database.py` (conservando el rol de ejecución de mínimos privilegios configurado en `APP_DATABASE_URL`).

## Alternativas

| Alternativa | Motivo de descarte |
| :--- | :--- |
| **Google Cloud Run (`europe-southwest1`)** | Exigía activar facturación mediante prepago antes de permitir el despliegue. |
| **Otro PaaS gratuito basado en contenedores para `apps/api`** | Añadía un proveedor adicional y mayor dispersión operativa frente a consolidar web y API en Vercel (`fra1`) junto a Neon UE. |

## Consecuencias

- **Positivas:** coste cero real en producción, baja latencia entre `fra1` y Neon UE, un único proveedor de despliegue con HTTPS/HSTS y *previews* protegidas, y separación limpia entre `main` y las publicaciones.
- **Compromisos:** el despliegue queda sujeto a los límites del plan Vercel Hobby (tamaño de petición, 1 regla de *rate limit* en *firewall*, límite diario de despliegues) y las actualizaciones de esquema o *seeds* en Neon deben ejecutarse manualmente antes o después de publicar.

## Actualización 2026-12-18

Desde `v0.2.0` el despliegue va por `.github/workflows/deploy.yml` (lanzamiento manual, entorno `production` con aprobación: migraciones y *seed* en Neon, API, web y pruebas de humo); ya no se hace con `vercel deploy --prod` desde un clon local. Procedimiento y *rollback*: `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md` §6.
