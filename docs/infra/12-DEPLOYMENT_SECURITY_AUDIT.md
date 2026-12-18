# 12 — Auditoría de seguridad y privacidad del despliegue público

- **Estado:** Vigente
- **Versión:** 1.2
- **Última revisión:** 2026-12-18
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
| 10 | Coste por abuso sin autenticación | Sin límite de frecuencia ni caché ante Neon | **Corregido** (caché y límite de frecuencia aplicado el 2026-12-08, ver 4.1 y 5) |

## 2. Comprobaciones superadas

* **Solo lectura Demo.** `PUT …/runner-level` y `POST …/strength-sessions` sobre un perfil Demo devuelven `403 DEMO_READ_ONLY`. `POST /coach/prescribe` y `POST /training-plan/generate` devuelven `403 LIVE_COACH_DISABLED`: (a fecha 2026-12-08) en producción no se llamaba a ningún proveedor de IA ni se aceptaban claves. Desde el 2026-12-14, `POST /coach/prescribe-demo` puede llamar a Groq con la clave del servidor (§6.5); las claves del visitante siguen sin aceptarse. `POST /nutrition/recalculate`, `POST …/strength-summary` (`CU-05`), `POST /plans/preview` (`CU-07`), `POST /plans/advance` (`CU-08`), `POST /daily/decision` (`CU-09`) y `POST /plans/replace-missed` (`CU-10`) son *stateless* por diseño: calculan y no escriben.
* **Privacidad.** `personal-garmin` responde `404` y `POST /api/v1/garmin/sync` no está montado (`404`); el `openapi.json` publicado en la fecha de la auditoría no lo incluía. La lista de perfiles solo devuelve los perfiles Demo (tres en la fecha de la auditoría; cuatro desde `v0.4.0`, con `demo-inicio`).
* **Configuración de Vercel.** La API solo tiene dos variables de entorno (orígenes CORS y la URL del rol de ejecución con RLS); sin claves de IA ni de Langfuse, `APP_ENV` queda en `production` y el Coach en vivo, apagado. Es el estado a 2026-12-08: para activar el Coach en vivo de la demo hay que añadir la clave del proveedor y las variables de §6.5, y el estado actual de esas variables en Vercel no se ha verificado aquí (Sin verificar). Las *preview deployments* de ambos proyectos están protegidas por Vercel Authentication.
* **Web estática.** Sin *source maps* públicos ni ficheros sensibles (`.env`, `.git/`, `package.json`). El *bundle* solo contacta con la API de producción; ya no carga teselas ni ningún recurso de terceros. HSTS con `preload` lo pone Vercel en ambos hosts.
* **CORS.** Un origen ajeno no recibe `Access-Control-Allow-Origin` y su *preflight* se rechaza.

## 3. Correcciones aplicadas

* **API (`apps/api/app/main.py`):**
  * Cuerpos de más de 64 KiB se rechazan con `413 REQUEST_TOO_LARGE` antes de analizarlos. La petición válida más grande (80 series) ocupa menos de 5 KiB.
  * Todas las respuestas llevan `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: no-referrer`; las JSON, además, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`. En local, `/docs` y `/redoc` quedan sin CSP para no romper Swagger UI y ReDoc.
  * CORS admite también `DELETE` (2026-12-08): la web lo usa para quitar la marca manual de series de una carrera; Demo sigue en `403`.
  * CORS admite `PUT`: la web lo usa para guardar el nivel como corredor y el *preflight* lo rechazaba (en local, con el perfil personal). Los perfiles Demo siguen devolviendo `403` en el servidor.
* **Web (`apps/web/vercel.json`, nuevo):** CSP que solo permite scripts propios, conexiones a la propia web y a la API de producción, e imágenes propias (`img-src`: `self`, `data:` y `blob:`; la retirada de la vista de escritorio eliminó las teselas de OpenStreetMap), sin *framing* (`frame-ancestors 'none'`, `X-Frame-Options: DENY`), `nosniff`, `Referrer-Policy` (`strict-origin-when-cross-origin`, compatible con la política de uso de OSM), `Permissions-Policy` sin cámara, micrófono ni ubicación, `Cross-Origin-Opener-Policy`, y caché de un año (`immutable`) para `/assets/*`, que llevan *hash* en el nombre.
* **Pruebas:** `tests/unit/test_app.py` cubre cabeceras, límite de tamaño y CORS; `src/deploy/vercelHeaders.test.ts` protege la CSP y la caché de `vercel.json`. Antes de publicar, la CSP se probó sobre la web en producción en un navegador *headless* recorriendo las 11 vistas sin errores ni violaciones.

### 3.1 Segunda tanda: protección frente a tráfico intenso

* **Caché en la CDN (`apps/api/app/caching.py`).** Las respuestas `200` a un `GET` de la lista de perfiles o de un perfil `demo-*` llevan `Cache-Control: public, max-age=0, s-maxage=300`: la CDN de Vercel las guarda 5 minutos y el navegador pregunta siempre. Todo lo demás (errores, `POST`, `PUT`, `/health`, catálogo de ejercicios) lleva `no-store`. Con el perfil personal activo (solo local) no se cachea nada; sin él, RLS solo deja ver filas Demo. Tras volver a sembrar, la demo puede tardar hasta 5 minutos en reflejarlo; un despliegue nuevo estrena caché.
* **CORS con caché.** Todas las respuestas, también las pedidas sin `Origin`, llevan `Vary: Origin`, de modo que la CDN no sirve a la web una copia sin `Access-Control-Allow-Origin`.
* **Documentación de la API.** Con `APP_ENV=production`, `/docs`, `/redoc` y `/openapi.json` responden `404`. En local siguen disponibles y `scripts/export_openapi.py` genera el contrato igual.
* **Pruebas:** `tests/unit/test_cache_control.py`, `tests/integration/test_cdn_cache.py` (todas las lecturas Demo contra la base de datos), `tests/unit/test_app.py` y `tests/unit/test_firewall_rule.py`.

### 3.2 Tercera tanda: plataforma de la API (modelo de errores, trazabilidad y disponibilidad)

* **Errores `application/problem+json` (RFC 9457).** Todo `4xx`/`5xx` (incluidos `404` de ruta, `422` de validación, `413`, `503` y un `500` inesperado) responde con `type`, `title`, `status`, `detail` y `request_id`. `detail` conserva el código estable que ya usa la web (`DEMO_READ_ONLY`, `REQUEST_TOO_LARGE`…); en un `422` de validación es `VALIDATION_ERROR` y `errors` lista solo `loc` y `type` de cada campo, nunca el valor enviado. Un `500` responde `INTERNAL_ERROR` sin traza. Los errores quedan declarados en `openapi.json` (`403, 404, 409, 413, 422, 429, 500, 503`) y el cliente generado los tipa. Código: `apps/api/app/problems.py`.
* **`X-Request-ID`.** Se acepta el de la petición si cumple `[A-Za-z0-9._-]{1,64}` (si no, se descarta) y, si falta, se genera un UUID; siempre se devuelve en la respuesta, en el cuerpo de los errores y en CORS (`Access-Control-Expose-Headers`, junto con `Retry-After`).
* **Registro de acceso JSON** (`logger dailyfitness.access`, salida estándar, `apps/api/app/request_context.py`): una línea por petición con `request_id`, `method`, `route`, `status` y `duration_ms`. `route` es la plantilla (`/api/v1/users/{user_id}/dashboard`), no la ruta real.
* **`/health` y `/ready`.** `/health` es la sonda de vida y no toca la base de datos. `/ready` hace `SELECT 1` con un máximo de 3 s y responde `503 DATABASE_UNAVAILABLE` si no hay base o no contesta; no devuelve cadenas de conexión ni versiones. Ambas quedan fuera de `/api/` y por tanto fuera de la regla de límite de frecuencia (que no cambia: 120 peticiones cada 60 s por IP).
* **Cabeceras y CORS.** Las cabeceras de seguridad y `Cache-Control: no-store` también acompañan a los errores. Desde el 2026-12-18 (auditoría de seguridad A-5) también al `500` inesperado: antes lo construía el manejador de errores de Starlette, que queda fuera de todos los *middlewares*, y salía sin cabeceras de seguridad, sin `X-Request-ID`, sin `no-store` y sin CORS (la web lo veía como error de red). Ahora el *middleware* más interno, `catch_unexpected` en `apps/api/app/main.py`, lo convierte en el `500 INTERNAL_ERROR` y deja la traza solo en el registro del servidor (`unhandled_exception`). Nuevas pruebas de la lista de orígenes: un origen ajeno o una cabecera no permitida (`Authorization`) fallan en el *preflight*, y sin orígenes configurados no se permite ninguno.
* **Pruebas:** `tests/unit/test_platform.py`, `tests/integration/test_ready.py`.

**Qué se verifica y qué no.**

| Se verifica (con pruebas) | No se verifica |
| :--- | :--- |
| Forma `problem+json` en `404`, `413`, `422`, `429` (con `Retry-After`), `500` y `503` | El `429` real del *firewall* de Vercel: lo emite el borde, sin este cuerpo ni cabeceras CORS ni `X-Request-ID` (la aplicación no limita por sí misma) |
| Ni el valor enviado ni la traza aparecen en un error | Ninguna garantía sobre los registros de la plataforma de Vercel, que tienen su propia retención |
| El registro de acceso no contiene identificador de perfil, consulta, cuerpo, cabeceras ni IP | Que el texto de `detail` de las excepciones propias esté libre de datos: son códigos fijos revisados a mano |
| `/ready` responde `200` con base de datos y `503` sin ella | Latencia ni *failover* de Neon (ver §7.6 del doc 08) |
| El *preflight* CORS rechaza orígenes y cabeceras ajenos | Tráfico real de navegadores de terceros |

## 4. Recomendaciones abiertas

1. **Límite de frecuencia:** aplicado el 2026-12-08 (4.1); no se ha vuelto a comprobar desde entonces. El coste de IA lo acotan el plan gratuito de Groq, el presupuesto diario (90/12) y `LIVE_TPM_LIMIT` (§6.5).
2. **Alertas de consumo en Neon y Vercel.** La caché y el límite reducen el riesgo, pero no lo eliminan:
   * La clave de caché incluye la URL completa y el `Origin`: quien añada parámetros aleatorios o cambie esa cabecera se salta la caché y llega a Neon.
   * Con tráfico continuo, cada URL se renueva cada 5 minutos, así que Neon puede no llegar a suspenderse.
   * El límite cuenta por IP y por región: no frena tráfico repartido entre muchas IP, y una sola IP por debajo del límite puede mantener Neon activo.
3. **Errores 422.** Ya no repiten la entrada del cliente: desde la tercera tanda (§3.2) un `422` de validación responde `VALIDATION_ERROR` y `errors` lista solo `loc` y `type` de cada campo, nunca el valor enviado (`validation_problem` en `apps/api/app/problems.py`). Tampoco filtran datos de otros usuarios ni la clave BYOK (esa cabecera no se valida), y el límite de 64 KiB acota el cuerpo. *(Corregido el 2026-12-18 en la auditoría de seguridad: este punto aún describía el comportamiento por defecto de FastAPI, que devolvía el campo `input`.)*
4. **Previews y CSP.** La CSP de la web fija el host de la API de producción. Si una *preview* apuntase a otra API, habría que añadirla a `connect-src`.
5. **Aviso sin corrección en una dependencia transitiva.** `orjson 3.13.0` (PYSEC-2026-4403 a 4406, vía `langgraph` → `langchain-core` → `langsmith`) aún no tiene versión corregida; la API no le pasa entradas de terceros (el trazado de LangSmith está apagado y FastAPI usa el `json` estándar) y `pip-audit` lo acepta hasta el 2027-03-15. Detalle en [`SECURITY.md`](../../SECURITY.md#avisos-conocidos).

### 4.1 Regla de límite de frecuencia (aplicada el 2026-12-08)

Proyecto `dailyfitness-api`, que el 2026-12-08 no tenía configuración propia de *firewall*. El cuerpo exacto está en `apps/api/firewall/api-rate-limit.json` y sirve para `PATCH /v1/security/firewall/config?projectId=…&teamId=…` de la API de Vercel. Equivalente en el panel (*Firewall → Rules → New Rule* y publicar los cambios):

| Campo | Valor |
| :--- | :--- |
| Condición | *Request Path* *starts with* `/` (todas las rutas; hasta el 2026-12-18 era `/api/`) |
| Acción | *Rate Limit*, *Fixed Window* |
| Ventana y límite | 120 peticiones cada 60 s |
| Clave | IP |
| Al superarlo | `429 Too Many Requests` |

**Lo que permite Hobby** (documentación de Vercel consultada el 2026-12-08): 1 regla de límite de frecuencia por proyecto (dentro de 3 reglas propias), solo ventana fija de 10 s a 10 min, claves IP o JA4, sin acciones persistentes, contadores por región y 1.000.000 de peticiones permitidas incluidas ([límites](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting), [precios](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing)).

**Por qué 120/min:** una vista de la web hace como mucho 5 llamadas, así que deja unas 24 vistas por minuto desde una misma IP (varias personas tras una misma red lo comparten). El `429` del *firewall* no lleva cabeceras CORS: la web lo verá como un error de red. Para volver atrás, desactivar la regla.

### 4.2 Lo que añade la aplicación (2026-12-14)

La regla de §4.1 sigue siendo el único límite de frecuencia de borde: cubre todas las rutas del proyecto, incluidas `/health` y `/ready` (que hacen una consulta a la base de datos; desde el 2026-12-18, antes solo cubría `/api/*`), y Hobby solo admite una regla de este tipo, así que no se añade una más estricta para `/api/v1/coach/*`. En la aplicación:

* **Caché del *snapshot*:** `prescribe-demo` guarda en memoria de la instancia el *snapshot* almacenado, 5 minutos y como máximo 16 entradas, con clave `(user_id, plan_variant)`. Una repetición sin ejecución en vivo no vuelve a leer el *snapshot* de la base (la comprobación del perfil demo sigue leyendo). No se guardan resultados en vivo ni respuestas `404`.
* **Cuerpo sin tamaño declarado:** `POST`, `PUT` y `PATCH` sin `Content-Length`, o con `Transfer-Encoding` distinto de `identity`, devuelven `411 LENGTH_REQUIRED` (`problem+json`); antes pasaban sin el límite de 64 KiB. `GET` no cambia.

## 5. Verificación tras el despliegue

Tras fusionar se comprobó en producción que la web y la API responden, que las nuevas cabeceras están presentes y que un cuerpo mayor de 64 KiB recibe `413`; el recorrido *headless* de las 11 vistas se repitió sin errores (ver PR).

**Comprobado el 2026-12-08 en producción (segunda tanda, 3.1):** `HIT` en lecturas repetidas; la copia en caché conserva `Access-Control-Allow-Origin` solo para la web (un origen ajeno no lo recibe); el perfil personal responde `404` con `no-store`; `/docs`, `/redoc` y `/openapi.json` dan `404`; y la regla de *firewall* (aplicada con la CLI) devuelve `429` al superar el límite.

**Lista que se siguió:** repetir dos veces `GET /api/v1/users` y ver `x-vercel-cache: HIT` en la segunda; pedir una lectura Demo primero sin `Origin` y después con el de la web, y comprobar que la segunda trae `Access-Control-Allow-Origin` (la documentación de Vercel dice respetar `Vary`, pero no menciona `Origin`); y confirmar `404` en `/docs` y `/openapi.json`.

**Comprobado el 2026-12-08 en producción (`v0.2.0`, flujo `deploy.yml` #48128503083):** migraciones Neon `012`–`015` y *seed* Demo aplicados, despliegue de `dailyfitness-api` y `dailyfitness` con aprobación manual en entorno `production`, `200` en `/health`, `/api/v1/users`, los 3 perfiles Demo y `/routines`, `404` en `personal-garmin`, `/api/v1/garmin/sync`, `/docs` y `/openapi.json`, caché CDN `HIT`, CORS restringido a `https://dailyfitness-sigma.vercel.app`, y recorrido Playwright por los 3 perfiles Demo sin errores de consola ni botones de escritura en «Mis rutinas».

## 6. Publicación

Vercel permanece desconectado de GitHub: fusionar un PR en `main` **no** publica cambios. El flujo previsto publica a partir de una etiqueta SemVer (`vX.Y.Z`) mediante `.github/workflows/release.yml` y `.github/workflows/deploy.yml`, con aprobación manual obligatoria en el entorno `production` de GitHub. Excepción comprobada el 2026-12-14: `v0.4.0` (`6b760ff`) se publicó en ambos proyectos de Vercel el 2026-12-13 sin pasar por `deploy.yml` (su última ejecución es de `v0.3.1`), así que en esa versión no constan las migraciones en Neon ni los *smoke checks* del flujo.

### 6.1 Configuración inicial (entorno `production` y secretos)

El propietario (`jesusdltjdev`) configura una sola vez el entorno `production` con revisión obligatoria y los cinco secretos del entorno (nunca se guardan en el repositorio ni se imprimen en los *logs*):

```bash
# 1. Obtener el identificador numérico del propietario en GitHub
OWNER_ID=$(gh api users/jesusdltjdev --jq .id)

# 2. Crear el entorno `production` con aprobación manual del propietario
gh api --method PUT repos/jesusdltjdev/DailyFitness/environments/production --input - <<EOF
{
  "prevent_self_review": false,
  "reviewers": [
    { "type": "User", "id": ${OWNER_ID} }
  ]
}
EOF

# 3. Guardar los 5 secretos en el entorno `production` (cada comando pide el valor de forma interactiva)
gh secret set NEON_DATABASE_OWNER_URL --env production --repo jesusdltjdev/DailyFitness
gh secret set VERCEL_TOKEN --env production --repo jesusdltjdev/DailyFitness
gh secret set VERCEL_ORG_ID --env production --repo jesusdltjdev/DailyFitness
gh secret set VERCEL_API_PROJECT_ID --env production --repo jesusdltjdev/DailyFitness
gh secret set VERCEL_WEB_PROJECT_ID --env production --repo jesusdltjdev/DailyFitness
```

| Secreto (`production`) | Propósito | Notas de seguridad |
| :--- | :--- | :--- |
| `NEON_DATABASE_OWNER_URL` | Conexión directa sin *pooler* (`DATABASE_URL_UNPOOLED`) del rol propietario en Neon para migraciones y *seed* Demo. | `deploy.yml` define `APP_DATABASE_URL=managed-in-vercel` para que `setup_database.py` no rote la contraseña de `dailyfitness_app` ya configurada en Vercel. |
| `VERCEL_TOKEN` | Token personal de Vercel con permiso de despliegue en los dos proyectos. | Pasado al CLI fijado (`vercel@68.7.0`, instalado sin *scripts* de instalación) mediante variable de entorno, nunca interpolado ni impreso. |
| `VERCEL_ORG_ID` | Identificador de organización/equipo de Vercel (`team_…` o `user_…`). | Requerido por el CLI en modo no interactivo. |
| `VERCEL_API_PROJECT_ID` | Identificador del proyecto `dailyfitness-api` en Vercel. | Desplegado en primer lugar antes que la web. |
| `VERCEL_WEB_PROJECT_ID` | Identificador del proyecto `dailyfitness` en Vercel (dominio `dailyfitness-sigma.vercel.app`). | Desplegado tras la API. |

### 6.2 Pasos de publicación (`tag → release → deploy → smoke checks`)

1. **Preparar `CHANGELOG.md`:** ejecutar `uv run scripts/release/changelog.py` para agrupar los *commits* convencionales desde la última etiqueta bajo `## [Unreleased]`, revisar y mover el bloque a `## [X.Y.Z] - YYYY-MM-DD`, actualizar los enlaces de comparación al pie y fusionar en `main`.
2. **Etiquetar `main`:** crear y empujar la etiqueta SemVer anotada:
   ```bash
   git checkout main && git pull --ff-only
   git tag -a vX.Y.Z -m "Release vX.Y.Z"
   git push origin vX.Y.Z
   ```
3. **GitHub Release automática:** al empujar una etiqueta `v*.*.*`, `.github/workflows/release.yml` extrae la sección correspondiente de `CHANGELOG.md` (`scripts/release/changelog.py --extract`) y crea la *GitHub Release*.
4. **Despliegue con aprobación manual:** lanzar `.github/workflows/deploy.yml` (`workflow_dispatch`) indicando la etiqueta:
   ```bash
   gh workflow run deploy.yml --repo jesusdltjdev/DailyFitness -f ref=vX.Y.Z
   ```
   Aprobar la ejecución pendiente en GitHub Actions (*Environment: `production`*). El flujo ejecuta en secuencia:
   * *(a)* Checkout de `refs/tags/vX.Y.Z`.
   * *(b)* Migraciones y *seed* Demo en Neon (`cd apps/api && uv run --locked python scripts/setup_database.py`, excluyendo siempre `personal-garmin`).
   * *(c)* Despliegue a producción en Vercel de la API y después de la web (`vercel deploy --prod --yes --token "$VERCEL_TOKEN"`).
   * *(d)* *Smoke checks* automáticos con `curl`: `tools/smoke-prod.sh` (web, `/health`, los 4 perfiles Demo y una sola llamada a `prescribe-demo`, ver §7) y, además, el `dashboard` de 3 perfiles Demo (`demo-optimo`, `demo-fatiga`, `demo-doble`, `200`), `/docs` y `/openapi.json` (`404`), `personal-garmin` (`404`) y CORS permitido únicamente para `https://dailyfitness-sigma.vercel.app` (rechazado para un origen ajeno).

### 6.3 Rollback

* **Reversión inmediata en Vercel (sin reconstruir):** ejecutar `vercel rollback` sobre el proyecto afectado (`dailyfitness-api` y/o `dailyfitness`) o usar *Deployments → Promote to Production* en el panel de Vercel para devolver el alias de producción al despliegue anterior estable.
* **Redespliegue reproducible de una etiqueta previa:** lanzar de nuevo el flujo manual apuntando a la última etiqueta estable (`gh workflow run deploy.yml --repo jesusdltjdev/DailyFitness -f ref=vX.Y.Z-anterior`) y aprobarlo en el entorno `production`.

### 6.4 Política de migraciones

* **Solo cambios aditivos e idempotentes:** toda migración en `apps/api/db/migrations/` debe ser aditiva (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, nuevos índices o restricciones compatibles) y re-ejecutable sin error, de modo que la versión anterior de la API siga funcionando durante un *rollback*.
* **Prohibición de SQL destructivo sin ADR:** `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, borrados masivos o cambios de tipo incompatibles están bloqueados en publicaciones ordinarias y requieren un **ADR aprobado** en `docs/core/adr/` que documente una transición en dos fases (*expand and contract*) y copia de seguridad previa en Neon.
* **Protección de datos y credenciales:** `setup_database.py` aborta si el *seed* no puede eliminar `personal-garmin`, y el despliegue nunca rota la contraseña del rol `dailyfitness_app` mientras `APP_DATABASE_URL` esté gestionada en Vercel.

### 6.5 Proveedor en vivo de la demo pública (pasos del propietario)

**Estado:** la demo usa **Groq** (alojado en EE. UU.), solo porque envía **datos inventados** (sin datos personales, filas Demo de solo lectura, sin claves BYOK) y el plan gratuito no pide tarjeta. Nunca es accesible desde perfiles personales. **Antes de cualquier uso real con datos personales hay que migrar a un proveedor alojado en la UE** ([`ADR-013`](../core/adr/ADR-013-proveedor-ue-version-oficial.md), política aceptada el 2026-12-16): Mistral UE (`api.eu.mistral.ai`, requiere crédito de pago *prepaid*; el plan gratuito **no** permite usar la API, responde HTTP 402) u otro anfitrión UE. **La elección concreta se difiere** hasta el primer disparador (primer usuario real, cuentas o datos de Garmin fuera del equipo local); no es una afirmación de cumplimiento. Diseño y coste en [`08-RAG_ARCHITECTURE_EVAL.md` §5.1.1](../backend/08-RAG_ARCHITECTURE_EVAL.md).

1. **Cuenta de Groq** (plan gratuito, sin tarjeta) en <https://console.groq.com> y una clave solo para `dailyfitness-api`. No guardarla en `.env`, en el repositorio ni en el chat.
2. **Modelo:** `openai/gpt-oss-20b`, que la documentación de Groq lista con `response_format: json_schema` y `strict: true` (decodificación restringida). Se envía `seed`, pero Groq lo trata como mejor esfuerzo. El grafo de *guardrails* valida siempre la salida, con o sin modo estricto. Desde el 2026-12-18 la petición a Groq lleva también `max_completion_tokens = 4096` (auditoría A-4: acota los *tokens* de una ejecución; se observan unos 1500 de salida por borrador) y `reasoning_effort = "low"` (solo en `openai/gpt-oss-*`, los modelos para los que Groq lo documenta): el razonamiento y la respuesta comparten ese tope, y un razonamiento largo puede dejar el JSON cortado. El esquema estricto se genera del modelo Pydantic del borrador (`app/agent/strict_schema.py`); es idéntico al que se enviaba antes.
3. **Límites gratuitos** (página *Rate Limits* de Groq, **sin confirmar en la consola**): 30 peticiones/min, 1000/día, 8000 *tokens*/min y 200 000/día para `gpt-oss-20b`. Un tercero informa de que desde el 2026-12-14 el plan gratuito baja a 10/min y 100/día. Una petición de la demo ronda los 4500 *tokens*, así que 8000 *tokens*/min permiten poco más de una por minuto: lo que exceda devuelve 429 y se sirve el *snapshot*. Comprobar los límites reales en *Settings → Limits*.
   **Observado en producción (2026-12-14, `openai/gpt-oss-20b`):** 100 peticiones/día y 8000 *tokens*/min. Una ejecución en vivo cuesta unos 4000-5500 *tokens*, así que la demo sirve **aproximadamente una respuesta en vivo por minuto**; el resto son *snapshots* **por diseño**, no un fallo. Para no malgastar llamadas, la API lleva un gobernador de *tokens* por minuto (`LIVE_TPM_LIMIT=8000` para Groq gratuito; `0` = apagado, valor por defecto): si la ventana de 60 s no admite otra ejecución, o un 429 pidió esperar (`retry-after`), sirve el *snapshot* al instante y sin llamar al proveedor. Tras un 429 con espera de hasta 5 s hay un único reintento (solo si cabe en el plazo de 50 s de la ejecución); con una espera mayor no se reintenta. Con Groq, el `400 json_validate_failed` (no pudo generar JSON válido) usa ese mismo reintento único, sin espera; si se repite, se sirve el *snapshot* (`provider_error`) y el registro guarda solo `LLM_HTTP_400` con el tipo, el código y el mensaje, nunca `failed_generation`. El presupuesto diario cuenta **llamadas al proveedor**: cada ejecución reserva el peor caso (4: dos borradores × (1 + 1 reintento)) y devuelve las no usadas. El presupuesto diario es ahora **compartido entre instancias**: vive en la tabla `live_budget_usage` (migración 017; `día`, `ámbito`, `llamadas`) y se reserva con un `UPSERT` atómico (`... WHERE llamadas + n <= tope`), de modo que N instancias nunca superan juntas el tope global ni el de cada IP. **Qué se guarda:** solo contadores; el ámbito es `global` o un HMAC-SHA256 de la IP con un secreto y el día (una IPv6 cuenta como su prefijo /64 y un valor que no es una dirección cuenta como el par del *socket*, desde el 2026-12-18, auditoría A-3: rotar direcciones dentro de una misma /64 no da presupuesto nuevo). **De dónde sale la IP** (auditoría A-7, 2026-12-18): `x-real-ip` / `x-forwarded-for` solo cuentan en Vercel, que las escribe él mismo y define `VERCEL=1` en cada despliegue, o con `TRUST_PROXY_HEADERS=true` detrás de un *proxy* que las reescriba; en cualquier otro sitio (`compose.yaml`, la imagen Docker) las escribe quien llama, así que se ignoran y cuenta el par del *socket*. Si la demo en vivo está activa en producción sin confiar en esas cabeceras, el arranque deja la línea `client_ip_headers_untrusted` (todas las visitas compartirían un solo tope por IP). Además, con `VERCEL` definido y `APP_ENV=local` la API **se niega a arrancar** (`APP_ENV_LOCAL_ON_VERCEL`): `local` abre `/docs`, el Modo Live con clave propia y el interruptor del perfil personal. (la clave cambia cada día, así que las filas de días distintos no se pueden enlazar); nunca la IP en claro ni un identificador de usuario. **Retención:** en cada escritura se borran las filas de más de 7 días. **Si la base de datos no responde o tarda más de 300 ms** (espera de conexión del *pool* y `statement_timeout`), la ejecución en vivo se rechaza: la petición sirve el *snapshot*, deja la línea `live_fallback reason=budget_store_down` y nunca devuelve un 5xx por el presupuesto (falla cerrado desde el 2026-12-18, auditoría A-1; antes usaba un contador en memoria por instancia, y un *pool* ocupado bastaba para que cada instancia gastase el tope global entero). **Límite honesto:** el gobernador de *tokens* por minuto (`LIVE_TPM_LIMIT`) sigue siendo **por instancia** (trabajo futuro: compartirlo), así que varias instancias pueden pedir a la vez al proveedor dentro de la misma ventana de 60 s; y sin la clave del proveedor el secreto del HMAC es distinto en cada instancia (el tope por IP deja de compartirse, el global no). **Guarda de configuración:** con la demo en vivo activa, `LIVE_DAILY_BUDGET` y `LIVE_DAILY_BUDGET_PER_IP` deben ser ≥ 4; si no, ninguna ejecución cabría nunca (todas caerían a `budget_ip`/`budget_global`). La API lo comprueba al arrancar, registra **una** línea de error solo con códigos (sin valores ni secretos) y `/ready` informa `live_demo: "misconfigured"`; `/health` no falla y la demo sigue sirviendo *snapshots*. Cada vuelta al *snapshot* deja una línea de registro con solo el código de motivo (`budget_ip`, `budget_global`, `budget_store_down`, `tpm_wait`, `provider_429`, `provider_error`, `disabled`).
4. **Variables en Vercel** (proyecto `dailyfitness-api`, *Production*):
   ```bash
   vercel env add LIVE_PROVIDER production                 # groq
   vercel env add GROQ_API_KEY production --sensitive      # pide el valor de forma interactiva
   vercel env add GROQ_MODEL production                    # openai/gpt-oss-20b (opcional: es el valor por defecto)
   vercel env add ENABLE_LIVE_DEMO production              # true (kill switch; sustituye a ENABLE_MISTRAL_LIVE)
   vercel env add LIVE_DAILY_BUDGET production             # 90 llamadas al proveedor (global y compartido entre instancias, no ejecuciones)
   vercel env add LIVE_DAILY_BUDGET_PER_IP production      # 12 llamadas por IP y día UTC (3 ejecuciones en el peor caso); debe ser >= 4 (LIVE_MAX_CALLS)
   vercel env add LIVE_TPM_LIMIT production                # 8000 (Groq gratuito); 0 o ausente = apagado
   ```
   Si siguen definidas `ENABLE_MISTRAL_LIVE`, `MISTRAL_DAILY_BUDGET` y `MISTRAL_DAILY_BUDGET_PER_IP`, las variables nuevas tienen prioridad; conviene borrar las antiguas. `MISTRAL_API_KEY` ya no se usa con `LIVE_PROVIDER=groq`. Los cambios solo se aplican tras un nuevo despliegue (§6.2).
   **Lecciones del despliegue (2026-12-14):**
   * Los presupuestos cuentan **llamadas al proveedor**, no ejecuciones: `LIVE_DAILY_BUDGET_PER_IP` debe ser ≥ 4 (`LIVE_MAX_CALLS`); se recomienda 12 y 90 el global (el plan gratuito de Groq da 100 peticiones/día). Si es menor, todas las ejecuciones se rechazan con `live_fallback reason=budget_ip`.
   * `LIVE_TPM_LIMIT=8000` para Groq gratuito. La ventana de *tokens* de Groq se comparte entre instancias y despliegues, así que justo tras desplegar la primera llamada puede recibir `provider_429`: esperar cerca de 1 minuto.
   * `vercel env rm` exige la aprobación del propietario (puerta de la CLI): para cambiar un valor, `vercel env add NOMBRE production --force` (valor por la entrada estándar, sin BOM).
   * Los motivos de vuelta al *snapshot* están en los registros: `vercel logs --deployment <URL de producción más reciente>` y buscar `live_fallback reason=`.
   * **Dirección pública fija:** <https://dailyfitness-sigma.vercel.app> figura en el CV del propietario y no debe cambiar nunca. Pertenece al proyecto de Vercel `dailyfitness`, que no se renombra, no se borra ni se recrea.

5. **Pruebas de humo** (la clave solo en la sesión de la terminal):
   ```bash
   # Tras desplegar: esperar "live_server" y "groq"
   curl -s -X POST https://dailyfitness-api.vercel.app/api/v1/coach/prescribe-demo -H "Content-Type: application/json" -d '{"user_id":"demo-fatiga"}' | jq '.source_mode, .llm_provider'
   ```
6. **Uso real (Mistral UE, si se elige en ese momento):** `LIVE_PROVIDER=mistral`, crédito *prepaid* y límite de gasto mensual en *Billing → Limits* (5 € cubren el peor caso estimado, doc 08 §5.1.1), exclusión del entrenamiento y retención cero por escrito (doc 09). Nunca enviar datos reales a Groq. **Regla:** el uso real usa un proveedor de la UE con límites de pago y `LIVE_TPM_LIMIT` apagado (`0`).
7. **Apagado de emergencia:** `ENABLE_LIVE_DEMO=false` y redespliegue; o revocar la clave en la consola. En ambos casos la demo vuelve a los *snapshots* sin errores. Ante cualquier fallo (402, 429, tiempo agotado o error inesperado) la API sirve el *snapshot* y registra solo el tipo de error y su código seguro.

## 7. Vigilancia

`.github/workflows/synthetic-monitoring.yml` ejecuta `tools/smoke-prod.sh` contra la demo pública cada 6 horas (cron `17 */6 * * *`) y a demanda (`workflow_dispatch`). El mismo guion lo usa el paso de *smoke checks* de `deploy.yml`.

**Qué se comprueba**

* Web (`/`): `200`, título `DailyFitness` y cabeceras de seguridad (`nosniff`, `X-Frame-Options`, HSTS, CSP).
* API `GET /health`: `ok`, con las mismas cabeceras y `Cache-Control: no-store`.
* API `GET /api/v1/users`: los 4 perfiles Demo y `Cache-Control: public…`.
* API `POST /api/v1/coach/prescribe-demo` (`demo-optimo`): `200`, `source_mode` en `live_server` o `precalculated` y `ai_disclaimer` idéntico al aviso del Art. 50. **Una sola llamada por ejecución**, sin reintentos ni bucles, porque puede consumir el presupuesto del proveedor en vivo (≈ 4 llamadas al día).

Cada petición tiene un tiempo máximo de 20 s y las lecturas reintentan con espera creciente hasta 60 s por el arranque en frío de Neon (escala a cero).

**Avisos.** Si una ejecución falla, el trabajo `report` abre una única incidencia con la etiqueta `monitoring` (paso fallido y enlace a la ejecución); los fallos siguientes comentan en ella y, al recuperarse, se cierra con un comentario. No hay secretos: solo peticiones públicas.

**Límites honestos**

* El *cron* de GitHub Actions puede retrasarse (a veces decenas de minutos) o saltarse ejecuciones en horas de mucha carga; con 6 h de cadencia una caída puede pasar hasta ese tiempo sin detectarse.
* No es un SLA ni una sonda de disponibilidad continua: es una comprobación de humo de un portfolio que corre en capas gratuitas (Vercel Hobby, Neon Free).
* Verifica que la demo responde y respeta sus garantías básicas, no la calidad de la prescripción ni el rendimiento bajo carga.
* GitHub desactiva los flujos programados tras 60 días sin actividad en el repositorio.

## Pasos pendientes del propietario (ajustes de GitHub)

Estos ajustes no se pueden hacer desde el repositorio. `dependency-review.yml` (revisión de dependencias en cada PR) ya existe; necesita el *Dependency graph* activo (paso 1) para funcionar.

1. **Settings → Advanced Security → Dependency graph:** activar.
2. **Dependabot alerts** y **Dependabot security updates:** activar.
3. **Private vulnerability reporting:** activado el 2026-12-18; `SECURITY.md` enlaza el formulario privado.
4. **Settings → Emails:** activar «Keep my email addresses private» y fijar la dirección `noreply` como predeterminada para operaciones web; sin ello las fusiones *squash* publican el correo personal (el *check* `tools/check-commit-emails.sh` avisa tras cada *push* a `main`).
