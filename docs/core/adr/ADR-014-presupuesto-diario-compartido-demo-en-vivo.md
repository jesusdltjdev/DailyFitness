# ADR-014: Presupuesto diario compartido de la demo en vivo

| Campo | Valor |
| :--- | :--- |
| **Estado** | Aceptado |
| **Fecha** | 2026-12-15 |
| **Responsable** | `jesusdltjdev` |
| **Relación** | `ADR-005`, `ADR-006`, `ADR-013` |
| **Referencias** | PR #289, #284; migración `apps/api/db/migrations/017_live_budget_usage.sql`; `apps/api/app/services/live_budget.py`; `apps/api/app/services/live_config.py` |

## 1. Contexto

La demo en vivo paga al proveedor en el servidor (`ADR-005` la dejó precalculada; `ADR-013` trata el proveedor oficial). El contador de llamadas vivía en memoria de cada instancia de Vercel Functions: con varias instancias, el tope diario real era el tope multiplicado por el número de instancias.

## 2. Decisión

| Tema | Regla |
| :--- | :--- |
| Almacén | Tabla `live_budget_usage (day, scope, calls)` en PostgreSQL (migración 017); un contador por día UTC y ámbito, compartido por todas las instancias |
| Ámbitos | `global` (toda la demo) o una clave de cliente: HMAC-SHA256 de la IP con un secreto y el día. La clave cambia cada día, así que filas de días distintos no se enlazan. Sin IP en claro, sin usuario, sin relación con `users`; sin RLS porque la tabla no guarda datos del atleta |
| Reserva | Cada ejecución reserva su peor caso (`LIVE_MAX_CALLS = 4`, en `app/agent/llm.py`) con un `UPSERT` condicionado al tope y devuelve lo no usado (`refund`) |
| Topes coherentes | Si el tope por IP o el global es menor que `LIVE_MAX_CALLS`, ninguna ejecución cabría: el arranque falla en voz alta (`live_config.py`, PR #284) en lugar de degradar siempre a *snapshot* |
| Fallo del almacén | Si la base de datos cae o tarda, se usa el contador en memoria y se registra `budget_store_down`: el presupuesto nunca bloquea una petición ni produce un 5xx |
| Retención | Cada escritura borra filas de más de 7 días. El rol de ejecución recibe solo los permisos de esa tabla |

## 3. Consecuencias

- El tope diario deja de depender del número de instancias. El coste máximo en una API de pago lo fija además el límite de gasto de la consola del proveedor (`doc 12`).
- Con la base caída, el tope vuelve a ser por instancia: se acepta sobregasto acotado frente a bloquear la demo.
- **Sin verificar:** el comportamiento con carreras reales entre instancias en producción; está cubierto por pruebas de la API, no medido en Vercel.
