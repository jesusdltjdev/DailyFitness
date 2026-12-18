# ADR-006: Protección de la API pública (límite de frecuencia, caché CDN de 5 min, regla de firewall y `/docs` oculto en producción)

- **Estado:** Aceptado, enmendado (alcance de la regla, nota 2026-12-18)
- **Fecha:** 2026-12-08
- **Responsable:** `jesusdltjdev`
- **Referencias:** PR #79 (`fix: harden the public deployment...`), PR #91 (`fix(api): cache demo reads in the CDN and hide API docs in production`), PR #93, `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md`, `apps/api/app/caching.py`, `apps/api/firewall/api-rate-limit.json`, `docs/history/GLOBAL_LOG.md`.

## Contexto

La auditoría de seguridad y privacidad del despliegue público (`doc 12`, PR #79) verificó que los perfiles Demo son de solo lectura y que el perfil personal y Garmin no son accesibles en producción, pero identificó tres frentes abiertos en una API pública sin autenticación desplegada sobre planes gratuitos (Vercel Hobby + Neon Free): ausencia de caché compartida frente a lecturas repetidas sobre Neon, falta de límite de frecuencia ante ráfagas y exposición pública de `/docs`, `/redoc` y `/openapi.json`.

## Decisión

Proteger la API pública mediante controles combinados en la aplicación y en el borde de Vercel:

1. **Caché compartida de 5 minutos en CDN (`apps/api/app/caching.py`):** las respuestas `200` a `GET` de la lista de perfiles y de perfiles `demo-*` emiten `Cache-Control: public, max-age=0, s-maxage=300`. El resto de rutas (errores, escrituras, `/health`, catálogo y cualquier instancia con perfil personal activo) responde `no-store`. Todas las respuestas incluyen `Vary: Origin` —incluso sin cabecera `Origin`— para impedir copias en caché sin `Access-Control-Allow-Origin`.
2. **Regla de *firewall* y límite de frecuencia (`apps/api/firewall/api-rate-limit.json`):** ventana fija en Vercel WAF sobre `/api/*` de **120 peticiones cada 60 s por IP**, respondiendo `429 Too Many Requests` (aplicada el 2026-12-08 vía `vercel api` y verificada en producción).
3. **Documentación OpenAPI oculta en producción:** con `APP_ENV=production`, `/docs`, `/redoc` y `/openapi.json` devuelven `404` (siguen activos en local y `apps/api/scripts/export_openapi.py` continúa funcionando sin cambios).
4. **Endurecimiento complementario (PR #79):** tope de tamaño de petición de **64 KiB** (`413 REQUEST_TOO_LARGE`) antes de analizar el cuerpo y cabeceras de seguridad (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` y CSP en API y en `apps/web/vercel.json`).

## Alternativas

| Alternativa | Motivo de descarte |
| :--- | :--- |
| **Límite de frecuencia solo en memoria dentro de FastAPI** | En funciones *serverless* no comparte estado fiable entre invocaciones ni evita que cada petición consuma tiempo de cómputo en Vercel. |
| **Mantener `/docs` y `/openapi.json` públicos en producción** | Expone contratos de rutas solo locales (como `/garmin/sync`) y facilita el escaneo automatizado sin aportar valor a la demo. |
| **Cachear lecturas Demo sin `Vary: Origin`** | Riesgo de servir a la web una respuesta cacheada a partir de una petición sin `Origin`, rompiendo CORS en producción. |

## Consecuencias

- **Positivas:** reduce llamadas repetidas a Neon, acota ráfagas desde una misma IP dentro de lo permitido por Vercel Hobby y reduce la superficie pública de la API.
- **Compromisos:** tras resembrar Neon, los cambios pueden tardar hasta 5 minutos en reflejarse salvo nuevo despliegue; el límite de *firewall* cuenta por IP y región (no detiene tráfico distribuido y el `429` del WAF no incluye cabeceras CORS); y parámetros aleatorios en la URL siguen pudiendo eludir la caché.

## Actualización 2026-12-18

La regla de *firewall* (`apps/api/firewall/api-rate-limit.json`) cubre `/` (todas las rutas, también `/health` y `/ready`), no solo `/api/*`. El límite sigue siendo 120 peticiones cada 60 s por IP.
