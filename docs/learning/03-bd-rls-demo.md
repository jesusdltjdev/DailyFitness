# 03. Base de datos, RLS y Demo de solo lectura

Archivos: `apps/api/db/migrations/` (001 a 017), `apps/api/db/seed_base.sql`, `apps/api/db/seed_demo_prescriptions.sql`, `apps/api/app/db/`. Especificación: [doc 03, esquema y RLS](../backend/03-DATABASE_SCHEMA_RLS.md).

## Qué hace

- **PostgreSQL 17 + `pgvector` 0.8.7** (imagen `pgvector/pgvector:0.8.7-pg17` en `compose.yaml`; Neon en producción).
- **Dos roles**: el propietario de las tablas (migraciones) y `dailyfitness_app` (rol de ejecución, creado en `001_initial_schema.sql`). La API se conecta con el segundo.
- **RLS**: `ENABLE` y `FORCE ROW LEVEL SECURITY` en `users`, `daily_biometrics`, `workouts`, `strength_sets`, `daily_nutrition_logs` y `daily_prescriptions`. Las políticas leen dos ajustes de sesión con `app_current_user_id()` y `app_allow_personal_profile()`.
- **Contexto por transacción**: `rls_transaction` en `app/db/session.py` abre una transacción y llama a `set_config('app.current_user_id', …, true)`. El `true` final hace el ajuste local a la transacción: no se filtra a la siguiente petición que use la misma conexión del *pool*.
- **Demo inmutable, dos capas**: las políticas no dejan modificar filas `is_demo = true`, y el *trigger* `guard_demo_immutability` rechaza cualquier `INSERT`/`UPDATE`/`DELETE` sobre ellas aunque una política fallara (defensa en profundidad).
- **Perfil personal oculto**: solo es visible si `app.allow_personal_profile = 'true'`, que la API activa solo con `APP_ENV=local` (`Settings.personal_profile_enabled` en `app/config.py`). Una fila es Demo o personal, nunca ambas (`chk_users_exclusive_type`).
- **El rol correcto se comprueba al conectar**: `require_rls_role` (`app/db/session.py`) rechaza un usuario superusuario o con `BYPASSRLS` (se saltan RLS incluso con `FORCE`) y también al dueño de las tablas: la API solo debe conectarse como `dailyfitness_app`.

## Por qué así

- La autorización vive **en la base de datos**, no solo en el código: un *bug* en un *router* no puede devolver filas de otro perfil.
- `SET LOCAL` (vía `set_config(…, true)`) encaja con el *pooler* de Neon en modo transacción. Por eso el *pool* desactiva las sentencias preparadas (`prepare_threshold: None` en `create_pool`).
- La demo es pública: aunque alguien encontrara una ruta de escritura, el *trigger* la bloquearía.

## Qué se rompe si lo quitas

| Si quitas… | Falla |
| :--- | :--- |
| El *trigger* o la política de escritura Demo | `tests/integration/test_db_schema_rls.py::test_db01_demo_insert_is_rejected` y `test_db01_demo_rows_are_invisible_to_update_and_delete` |
| La condición del perfil personal | `test_db02_personal_profile_is_hidden` |
| El `true` de `set_config` (ajuste de sesión, no de transacción) | `test_db03_context_does_not_survive_the_transaction` |
| `require_rls_role` | `test_the_api_refuses_a_login_that_bypasses_rls` |

## Cómo probarlo

Necesitas Postgres con las migraciones: el contenedor compartido de *workers* (`scripts/dev/worker-db.sh up` y `create <nombre>`, ver [doc 07 §2](../infra/07-TESTING_AND_CI.md)) o `docker compose up db migrate`.

```bash
cd apps/api
uv run pytest tests/integration/test_db_schema_rls.py -q
```

Sin `DATABASE_OWNER_URL` estos tests se saltan (`pytestmark = pytest.mark.skipif(...)`): un «0 failed» local sin base de datos no prueba nada. En CI los corre el *job* `api` tras aplicar todas las migraciones con `psql`.
