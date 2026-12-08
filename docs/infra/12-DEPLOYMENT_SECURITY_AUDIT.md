# 12 — Auditoría de seguridad y privacidad del despliegue público

**Fecha:** 2026-12-08  
**Alcance:** solo los dos hosts públicos de la demo: web `https://dailyfitness-sigma.vercel.app` y API `https://dailyfitness-api.vercel.app` (Vercel Hobby, Neon Free UE con datos Demo inventados).  
**Método:** unas 60 peticiones manuales, espaciadas y no destructivas (`curl` y un navegador *headless*), más la lectura del código y de la configuración de ambos proyectos en Vercel. Sin pruebas de carga ni de denegación de servicio. Sin conexión a Neon ni a la base de datos local.

## 1. Resumen

| # | Área | Resultado | Estado |
| :- | :--- | :--- | :--- |
| 1 | Escrituras sobre perfiles Demo | Todas las rutas de escritura se rechazan | Correcto |
| 2 | Perfil personal y Garmin | No accesibles en producción | Correcto |
| 3 | CORS | Solo el origen de la web; faltaba `PUT` | **Corregido** |
| 4 | Cabeceras de seguridad (API) | No había ninguna propia | **Corregido** |
| 5 | Cabeceras de seguridad (web) | Sin CSP ni protección de *framing* | **Corregido** |
| 6 | Tamaño de las peticiones | La API aceptaba hasta el límite de Vercel (4,5 MB) | **Corregido** (64 KiB) |
| 7 | Caché de respuestas | Sin caché compartida de datos; los *assets* no se cacheaban | **Corregido** (*assets*) |
| 8 | Mensajes de error | Sin trazas ni datos internos; los 422 repiten la entrada del cliente | Recomendación |
| 9 | Documentación expuesta | `/docs`, `/redoc` y `/openapi.json` públicos | Recomendación |
| 10 | Coste por abuso sin autenticación | Sin límite de frecuencia ni caché ante Neon | Recomendación (prioritaria) |

## 2. Comprobaciones superadas

* **Solo lectura Demo.** `PUT …/runner-level` y `POST …/strength-sessions` sobre un perfil Demo devuelven `403 DEMO_READ_ONLY`. `POST /coach/prescribe` y `POST /training-plan/generate` devuelven `403 LIVE_COACH_DISABLED`: en producción no se llama a ningún proveedor de IA ni se aceptan claves. `POST /nutrition/recalculate` y `POST …/strength-summary` son *stateless* por diseño (`CU-05`): calculan y no escriben.
* **Privacidad.** `personal-garmin` responde `404` y `POST /api/v1/garmin/sync` no está montado (`404`); el `openapi.json` publicado no lo incluye. La lista de perfiles solo devuelve los tres Demo.
* **Configuración de Vercel.** La API solo tiene dos variables de entorno (orígenes CORS y la URL del rol de ejecución con RLS); sin claves de IA ni de Langfuse, `APP_ENV` queda en `production` y el Coach en vivo, apagado. Las *preview deployments* de ambos proyectos están protegidas por Vercel Authentication.
* **Web estática.** Sin *source maps* públicos ni ficheros sensibles (`.env`, `.git/`, `package.json`). El *bundle* solo contacta con la API de producción. HSTS con `preload` lo pone Vercel en ambos hosts.
* **CORS.** Un origen ajeno no recibe `Access-Control-Allow-Origin` y su *preflight* se rechaza.

## 3. Correcciones aplicadas

* **API (`apps/api/app/main.py`):**
  * Cuerpos de más de 64 KiB se rechazan con `413 REQUEST_TOO_LARGE` antes de analizarlos. La petición válida más grande (80 series) ocupa menos de 5 KiB.
  * Todas las respuestas llevan `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: no-referrer`; las JSON, además, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`. `/docs` y `/redoc` quedan sin CSP para no romper Swagger UI y ReDoc.
  * CORS admite `PUT`: la web lo usa para guardar el nivel como corredor y el *preflight* lo rechazaba (en local, con el perfil personal). Los perfiles Demo siguen devolviendo `403` en el servidor.
* **Web (`apps/web/vercel.json`, nuevo):** CSP que solo permite scripts propios y conexiones a la propia web y a la API de producción, sin *framing* (`frame-ancestors 'none'`, `X-Frame-Options: DENY`), `nosniff`, `Referrer-Policy`, `Permissions-Policy` sin cámara, micrófono ni ubicación, `Cross-Origin-Opener-Policy`, y caché de un año (`immutable`) para `/assets/*`, que llevan *hash* en el nombre.
* **Pruebas:** `tests/unit/test_app.py` cubre cabeceras, límite de tamaño y CORS; `src/deploy/vercelHeaders.test.ts` protege la CSP y la caché de `vercel.json`. Antes de publicar, la CSP se probó sobre la web en producción en un navegador *headless* recorriendo las 11 vistas sin errores ni violaciones.

## 4. Recomendaciones abiertas

1. **Coste por abuso (prioritaria).** La demo no tiene autenticación (por diseño) y cada lectura consulta Neon. Un tráfico automatizado sostenido podría agotar la cuota mensual de cómputo de Neon Free (la demo respondería `503`) o la de funciones de Vercel Hobby. No hay coste de IA, porque el Coach en vivo está apagado. Opciones, de menos a más cambio: activar alertas de consumo en Neon y Vercel; una regla de límite de frecuencia del *firewall* de Vercel sobre `/api/*` (ajuste del propietario en el panel, comprobar disponibilidad en Hobby); y cachear en la CDN las lecturas Demo durante unos minutos (`s-maxage`), ya que sus datos no cambian. Lo último cambia el comportamiento de la API y queda para decisión del propietario.
2. **Documentación interactiva.** `/docs` y `/redoc` cargan Swagger UI y ReDoc desde un CDN con versión mayor sin fijar y sin *Subresource Integrity*. El contrato ya es público en el repositorio, así que el riesgo es bajo; se recomienda desactivarlas en producción (manteniendo `/openapi.json` si se quiere) o fijar la versión.
3. **Errores 422.** Repiten la entrada del cliente (comportamiento por defecto de FastAPI). No filtran datos de otros usuarios ni la clave BYOK (esa cabecera no se valida), y el nuevo límite de 64 KiB acota su tamaño. Se puede eliminar el campo `input` de las respuestas si se quiere un contrato de error más estricto.
4. **Previews y CSP.** La CSP de la web fija el host de la API de producción. Si una *preview* apuntase a otra API, habría que añadirla a `connect-src`.

## 5. Verificación tras el despliegue

Tras fusionar se comprobó en producción que la web y la API responden, que las nuevas cabeceras están presentes y que un cuerpo mayor de 64 KiB recibe `413`; el recorrido *headless* de las 11 vistas se repitió sin errores (ver PR).
