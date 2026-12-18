# 08. Despliegue: Vercel + Neon

Archivos: `.github/workflows/deploy.yml`, `.github/workflows/release.yml`, `apps/api/vercel.json`, `apps/web/vercel.json`, `apps/api/scripts/setup_database.py`, `apps/api/firewall/api-rate-limit.json`, `apps/api/app/caching.py`. Decisiones: [ADR-004](../core/adr/ADR-004-vercel-hobby-neon-free-hosting.md), [ADR-006](../core/adr/ADR-006-public-api-traffic-protection.md). Guía operativa y *rollback*: [doc 12](../infra/12-DEPLOYMENT_SECURITY_AUDIT.md).

## Qué hace

- **Dos proyectos en Vercel Hobby**: la web estática (Vite) y la API como *Vercel Functions* de Python 3.14, ambas en la región `fra1` (`apps/api/vercel.json`), cerca de Neon Free en la UE ([ADR-004](../core/adr/ADR-004-vercel-hobby-neon-free-hosting.md)).
- **Despliegue manual por etiqueta**: `deploy.yml` se lanza con `workflow_dispatch` y una etiqueta de *release* (`vX.Y.Z`), en el entorno `production` de GitHub:
  1. *Checkout* de la etiqueta.
  2. `scripts/setup_database.py`: aplica en Neon las migraciones pendientes y el *seed* Demo con la URL de propietario (secreto `NEON_DATABASE_OWNER_URL`), sin rotar la contraseña de `dailyfitness_app`.
  3. `vercel deploy --prod` de la API y de la web con la CLI fijada (`vercel@68.7.0`; en el *runner* de Linux solo instala ese paquete y su binario nativo, ambos con versión exacta, así que no hace falta *lockfile*).
  4. *Smoke checks*: `200` en `/health`, `/api/v1/users` y los *dashboards* Demo; `404` en `/docs`, `/openapi.json` y el perfil personal; CORS permitido para la web y denegado para otro origen.
- **Protección del tráfico** ([ADR-006](../core/adr/ADR-006-public-api-traffic-protection.md)): caché CDN de 5 minutos para lecturas Demo (`s-maxage=300` en `app/caching.py`), regla de *firewall* de 120 peticiones por 60 s por IP (`firewall/api-rate-limit.json`) y `/docs` oculto.
- **Cabeceras de la web**: `apps/web/vercel.json` fija una CSP cuyo `connect-src` solo permite la propia web y `https://dailyfitness-api.vercel.app`.

## Por qué así

- **Coste cero** y un solo proveedor de despliegue con HTTPS, *previews* y región junto a la base de datos.
- **`main` no despliega solo**: se publica una etiqueta revisada y se aprueba en el entorno `production`. Fusionar no rompe producción.
- **Migraciones solo aditivas e idempotentes** (doc 12 §6.4): la versión anterior de la API sigue funcionando si hay que volver atrás.
- **Neon se suspende** en el plan gratuito: la caché CDN evita despertarlo en cada visita, y el *pool* no bloquea el arranque (`pool.open(wait=False)` en `app/main.py`) ni usa sentencias preparadas (el *pooler* de Neon va en modo transacción).

## Límites honestos

- Arranque en frío de Vercel y de Neon sin medir (README, «Sin verificar»); latencias de los *endpoints* deterministas medidas solo desde una conexión doméstica (doc 08 §7.8).
- La regla de *firewall*: [ADR-006](../core/adr/ADR-006-public-api-traffic-protection.md) la da por aplicada el 2026-12-08, pero el título de doc 12 §4.1 aún dice «preparada, sin aplicar». Si te preguntan, cita el ADR y reconoce que el doc 12 está desfasado en ese punto.
- El `429` del *firewall* no lleva cabeceras CORS: el navegador lo ve como error de red (doc 12 §4.1).

## Qué se rompe si lo quitas

| Si quitas… | Consecuencia |
| :--- | :--- |
| La caché de `app/caching.py` | Cada visita despierta Neon; fallan los tests de `tests/unit/test_cache_control.py` si cambias sus reglas ([ejercicio 5](ejercicios.md)) |
| `regions: ["fra1"]` | La función podría ejecutarse lejos de Neon UE: más latencia por consulta |
| Los *smoke checks* | Un despliegue con `/docs` expuesto o CORS abierto pasaría sin aviso |
| La regla de *firewall* | `tests/unit/test_firewall_rule.py` (cabe en el plan Hobby y cubre todo salvo `/health`) y `test_public_traffic_falls_under_the_rate_limit_rule` en los tests de CU-07 y CU-08. Ojo: prueban el archivo JSON, no el *firewall* en vivo |

## Cómo probarlo

```bash
cd apps/api
uv run pytest tests/unit/test_cache_control.py tests/unit/test_firewall_rule.py tests/unit/test_setup_database.py -q
# solo el propietario, tras crear la release:
gh workflow run deploy.yml -f ref=vX.Y.Z
```
