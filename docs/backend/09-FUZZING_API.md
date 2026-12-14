# Fuzzing de la API con Schemathesis

Herramienta solo de desarrollo (grupo `dev` de `apps/api`). No se ejecuta en CI: el subconjunto de regresión se activa con `RUN_FUZZ=1`.

## Subconjunto de regresión (rápido y determinista)

Semilla fija (`derandomize`), 25 ejemplos por operación, app en modo `production` y datos de demo sintéticos.

```bash
scripts/dev/worker-db.sh create fuzz        # imprime DATABASE_OWNER_URL
cd apps/api
RUN_FUZZ=1 DATABASE_OWNER_URL=<url> uv run pytest tests/integration/test_api_fuzz.py -q
```

Operaciones cubiertas: `/health`, `/ready`, tableros demo, `prescribe-demo`, `plans/preview|advance|replace-missed`, `daily/decision`, `nutrition/recalculate` y los GET de rutinas, historial y progresión. Las escrituras sobre usuarios demo no se fuzzean.

| Caso | Entrada | Esperado |
|---|---|---|
| Errores de servidor | Datos válidos e inválidos (modo positivo y negativo) | 0 respuestas 5xx |
| Conformidad con el esquema | Cualquier respuesta | 100 % válida contra `openapi.json` (estado documentado, cuerpo, tipo de contenido) |
| Cuerpos de error | Cualquier 4xx | `application/problem+json` (RFC 9457), sin trazas, SQL ni rutas |
| Tiempo de respuesta | Endpoints solo CPU | < 2 s por petición (p95 medido: 20 ms) |
| Perfil personal | `personal-garmin` en producción | siempre 404 |

## Ejecución completa contra un servidor local

```bash
APP_ENV=production DATABASE_URL=<app url> uv run uvicorn app.main:app --port 18765
uv run schemathesis run ../../openapi.json --url http://127.0.0.1:18765 \
  --phases examples,fuzzing,stateful --mode all --max-examples 100 --seed 1 \
  --exclude-checks ignored_auth,positive_data_acceptance
```

`positive_data_acceptance` se excluye a propósito: reglas semánticas (rangos de fechas, validación cruzada de campos) rechazan con 422 datos que cumplen el esquema JSON.
