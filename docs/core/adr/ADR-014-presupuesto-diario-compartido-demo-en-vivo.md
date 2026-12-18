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
| Ámbitos | `global` (toda la demo) o una clave de cliente: HMAC-SHA256 de la IP con un secreto y el día. La clave cambia cada día, así que filas de días distintos no se enlazan. Sin IP en claro, sin usuario, sin relación con `users`; sin RLS porque la tabla no guarda datos del atleta. **Actualización 2026-12-18 (auditoría A-3):** una IPv6 se agrupa en su /64 (un abonado suele tener la /64 entera) y una cabecera que no es una dirección cuenta como el par del *socket* (`budget_key` en `apps/api/app/api/coach.py`). **Actualización 2026-12-18 (A-7):** las cabeceras de IP solo cuentan en Vercel (`VERCEL`) o con `TRUST_PROXY_HEADERS=true`; si no, cuenta el par del *socket* |
| Reserva | Cada ejecución reserva su peor caso (`LIVE_MAX_CALLS = 4`, en `app/agent/llm.py`) con un `UPSERT` condicionado al tope y devuelve lo no usado (`refund`). **Actualización 2026-12-18 (Groq `json_validate_failed`):** con Groq, el único reintento de cada borrador cubre también el `400 json_validate_failed` (mismo hueco que el de un `429` o un `5xx`, sin espera y solo si cabe en el plazo de 50 s); cada intento cuenta contra el tope, el peor caso sigue siendo 4 y, si el reintento vuelve a fallar, se sirve el *snapshot* sin segundo borrador |
| Topes coherentes | Si el tope por IP o el global es menor que `LIVE_MAX_CALLS`, ninguna ejecución cabría: el arranque falla en voz alta (`live_config.py`, PR #284) en lugar de degradar siempre a *snapshot* |
| Fallo del almacén | ~~Si la base de datos cae o tarda, se usa el contador en memoria y se registra `budget_store_down`~~. **Actualización 2026-12-18 (auditoría de seguridad A-1):** si el almacén no responde en 300 ms, la ejecución se rechaza con el motivo `budget_store_down` y se sirve el *snapshot* (falla cerrado; ya no hay contador en memoria de respaldo). Motivo: con la base caída la petición ni llega al presupuesto (antes falla `fetch_history`), así que el respaldo solo actuaba con el *pool* ocupado, algo que un atacante provoca con peticiones simultáneas, y cada instancia podía gastar entero el tope global. El presupuesto sigue sin producir nunca un 5xx |
| Retención | Cada escritura borra filas de más de 7 días. El rol de ejecución recibe solo los permisos de esa tabla |

## 3. Consecuencias

- El tope diario deja de depender del número de instancias. El coste máximo en una API de pago lo fija además el límite de gasto de la consola del proveedor (`doc 12`).
- ~~Con la base caída, el tope vuelve a ser por instancia: se acepta sobregasto acotado frente a bloquear la demo.~~ Desde el 2026-12-18 (A-1), con el almacén caído o lento no hay ejecución en vivo: se sirve el *snapshot* y el tope global nunca se supera. Coste: alguna ejecución en vivo menos si el almacén tarda más de 300 ms.
- **Sin verificar:** el comportamiento con carreras reales entre instancias en producción; está cubierto por pruebas de la API, no medido en Vercel.
