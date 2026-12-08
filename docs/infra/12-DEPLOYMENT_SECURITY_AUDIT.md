# 12 — Auditoría de seguridad y privacidad del despliegue público

- **Estado:** Vigente
- **Versión:** 1.1
- **Última revisión:** 2026-12-08
- **Responsable:** `jesusdltjdev`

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
| 7 | Caché de respuestas | Sin caché compartida de datos; los *assets* no se cacheaban | **Corregido** (*assets* y lecturas Demo) |
| 8 | Mensajes de error | Sin trazas ni datos internos; los 422 repiten la entrada del cliente | Recomendación |
| 9 | Documentación expuesta | `/docs`, `/redoc` y `/openapi.json` públicos | **Corregido** |
| 10 | Coste por abuso sin autenticación | Sin límite de frecuencia ni caché ante Neon | **Caché corregida**; límite de frecuencia preparado, sin aplicar |

## 2. Comprobaciones superadas

* **Solo lectura Demo.** `PUT …/runner-level` y `POST …/strength-sessions` sobre un perfil Demo devuelven `403 DEMO_READ_ONLY`. `POST /coach/prescribe` y `POST /training-plan/generate` devuelven `403 LIVE_COACH_DISABLED`: en producción no se llama a ningún proveedor de IA ni se aceptan claves. `POST /nutrition/recalculate` y `POST …/strength-summary` son *stateless* por diseño (`CU-05`): calculan y no escriben.
* **Privacidad.** `personal-garmin` responde `404` y `POST /api/v1/garmin/sync` no está montado (`404`); el `openapi.json` publicado en la fecha de la auditoría no lo incluía. La lista de perfiles solo devuelve los tres Demo.
* **Configuración de Vercel.** La API solo tiene dos variables de entorno (orígenes CORS y la URL del rol de ejecución con RLS); sin claves de IA ni de Langfuse, `APP_ENV` queda en `production` y el Coach en vivo, apagado. Las *preview deployments* de ambos proyectos están protegidas por Vercel Authentication.
* **Web estática.** Sin *source maps* públicos ni ficheros sensibles (`.env`, `.git/`, `package.json`). El *bundle* solo contacta con la API de producción y, únicamente en el detalle de carreras de los perfiles Demo, carga teselas raster de `https://tile.openstreetmap.org` (el perfil personal nunca pide teselas a terceros). HSTS con `preload` lo pone Vercel en ambos hosts.
* **CORS.** Un origen ajeno no recibe `Access-Control-Allow-Origin` y su *preflight* se rechaza.

## 3. Correcciones aplicadas

* **API (`apps/api/app/main.py`):**
  * Cuerpos de más de 64 KiB se rechazan con `413 REQUEST_TOO_LARGE` antes de analizarlos. La petición válida más grande (80 series) ocupa menos de 5 KiB.
  * Todas las respuestas llevan `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: no-referrer`; las JSON, además, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`. En local, `/docs` y `/redoc` quedan sin CSP para no romper Swagger UI y ReDoc.
  * CORS admite también `DELETE` (2026-12-08): la web lo usa para quitar la marca manual de series de una carrera; Demo sigue en `403`.
  * CORS admite `PUT`: la web lo usa para guardar el nivel como corredor y el *preflight* lo rechazaba (en local, con el perfil personal). Los perfiles Demo siguen devolviendo `403` en el servidor.
* **Web (`apps/web/vercel.json`, nuevo):** CSP que solo permite scripts propios, conexiones a la propia web y a la API de producción, e imágenes propias o teselas de `https://tile.openstreetmap.org` (`img-src` únicamente, usadas solo en el detalle de carreras Demo; el perfil personal dibuja el trazado en local sin contactar con ningún tercero), sin *framing* (`frame-ancestors 'none'`, `X-Frame-Options: DENY`), `nosniff`, `Referrer-Policy` (`strict-origin-when-cross-origin`, compatible con la política de uso de OSM), `Permissions-Policy` sin cámara, micrófono ni ubicación, `Cross-Origin-Opener-Policy`, y caché de un año (`immutable`) para `/assets/*`, que llevan *hash* en el nombre.
* **Pruebas:** `tests/unit/test_app.py` cubre cabeceras, límite de tamaño y CORS; `src/deploy/vercelHeaders.test.ts` protege la CSP y la caché de `vercel.json`. Antes de publicar, la CSP se probó sobre la web en producción en un navegador *headless* recorriendo las 11 vistas sin errores ni violaciones.

### 3.1 Segunda tanda: protección frente a tráfico intenso

* **Caché en la CDN (`apps/api/app/caching.py`).** Las respuestas `200` a un `GET` de la lista de perfiles o de un perfil `demo-*` llevan `Cache-Control: public, max-age=0, s-maxage=300`: la CDN de Vercel las guarda 5 minutos y el navegador pregunta siempre. Todo lo demás (errores, `POST`, `PUT`, `/health`, catálogo de ejercicios) lleva `no-store`. Con el perfil personal activo (solo local) no se cachea nada; sin él, RLS solo deja ver filas Demo. Tras volver a sembrar, la demo puede tardar hasta 5 minutos en reflejarlo; un despliegue nuevo estrena caché.
* **CORS con caché.** Todas las respuestas, también las pedidas sin `Origin`, llevan `Vary: Origin`, de modo que la CDN no sirve a la web una copia sin `Access-Control-Allow-Origin`.
* **Documentación de la API.** Con `APP_ENV=production`, `/docs`, `/redoc` y `/openapi.json` responden `404`. En local siguen disponibles y `scripts/export_openapi.py` genera el contrato igual.
* **Pruebas:** `tests/unit/test_cache_control.py`, `tests/integration/test_cdn_cache.py` (todas las lecturas Demo contra la base de datos), `tests/unit/test_app.py` y `tests/unit/test_firewall_rule.py`.

## 4. Recomendaciones abiertas

1. **Aplicar el límite de frecuencia (prioritaria, ver 4.1).** No hay coste de IA, porque el Coach en vivo está apagado.
2. **Alertas de consumo en Neon y Vercel.** La caché y el límite reducen el riesgo, pero no lo eliminan:
   * La clave de caché incluye la URL completa y el `Origin`: quien añada parámetros aleatorios o cambie esa cabecera se salta la caché y llega a Neon.
   * Con tráfico continuo, cada URL se renueva cada 5 minutos, así que Neon puede no llegar a suspenderse.
   * El límite cuenta por IP y por región: no frena tráfico repartido entre muchas IP, y una sola IP por debajo del límite puede mantener Neon activo.
3. **Errores 422.** Repiten la entrada del cliente (comportamiento por defecto de FastAPI). No filtran datos de otros usuarios ni la clave BYOK (esa cabecera no se valida), y el límite de 64 KiB acota su tamaño. Se puede eliminar el campo `input` de las respuestas si se quiere un contrato de error más estricto.
4. **Previews y CSP.** La CSP de la web fija el host de la API de producción. Si una *preview* apuntase a otra API, habría que añadirla a `connect-src`.

### 4.1 Regla de límite de frecuencia (preparada, sin aplicar)

Proyecto `dailyfitness-api`, que el 2026-12-08 no tenía configuración propia de *firewall*. El cuerpo exacto está en `apps/api/firewall/api-rate-limit.json` y sirve para `PATCH /v1/security/firewall/config?projectId=…&teamId=…` de la API de Vercel. Equivalente en el panel (*Firewall → Rules → New Rule* y publicar los cambios):

| Campo | Valor |
| :--- | :--- |
| Condición | *Request Path* *starts with* `/api/` |
| Acción | *Rate Limit*, *Fixed Window* |
| Ventana y límite | 120 peticiones cada 60 s |
| Clave | IP |
| Al superarlo | `429 Too Many Requests` |

**Lo que permite Hobby** (documentación de Vercel consultada el 2026-12-08): 1 regla de límite de frecuencia por proyecto (dentro de 3 reglas propias), solo ventana fija de 10 s a 10 min, claves IP o JA4, sin acciones persistentes, contadores por región y 1.000.000 de peticiones permitidas incluidas ([límites](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting), [precios](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing)).

**Por qué 120/min:** una vista de la web hace como mucho 5 llamadas, así que deja unas 24 vistas por minuto desde una misma IP (varias personas tras una misma red lo comparten). El `429` del *firewall* no lleva cabeceras CORS: la web lo verá como un error de red. Para volver atrás, desactivar la regla.

## 5. Verificación tras el despliegue

Tras fusionar se comprobó en producción que la web y la API responden, que las nuevas cabeceras están presentes y que un cuerpo mayor de 64 KiB recibe `413`; el recorrido *headless* de las 11 vistas se repitió sin errores (ver PR).

**Comprobado el 2026-12-08 en producción (segunda tanda, 3.1):** `HIT` en lecturas repetidas; la copia en caché conserva `Access-Control-Allow-Origin` solo para la web (un origen ajeno no lo recibe); el perfil personal responde `404` con `no-store`; `/docs`, `/redoc` y `/openapi.json` dan `404`; y la regla de *firewall* (aplicada con la CLI) devuelve `429` al superar el límite.

**Lista que se siguió:** repetir dos veces `GET /api/v1/users` y ver `x-vercel-cache: HIT` en la segunda; pedir una lectura Demo primero sin `Origin` y después con el de la web, y comprobar que la segunda trae `Access-Control-Allow-Origin` (la documentación de Vercel dice respetar `Vary`, pero no menciona `Origin`); y confirmar `404` en `/docs` y `/openapi.json`.
