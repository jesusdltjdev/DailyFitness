# ADR-015: Gobernador de tokens por minuto y respaldo con snapshot

| Campo | Valor |
| :--- | :--- |
| **Estado** | Aceptado |
| **Fecha** | 2026-12-15 |
| **Responsable** | `jesusdltjdev` |
| **Relación** | `ADR-005`, `ADR-014` |
| **Referencias** | PR #277, #261; `apps/api/app/services/live_budget.py` (`TpmGovernor`); `apps/api/app/api/coach.py` (`log_fallback`); `apps/api/tests/unit/test_live_budget_tpm.py` |

## 1. Contexto

El nivel gratuito de Groq limita los tokens por minuto además de las llamadas diarias. Una ráfaga de ejecuciones devolvía 429 del proveedor y gastaba llamadas del presupuesto (`ADR-014`) sin resultado. La demo debe responder siempre algo útil y verificable.

## 2. Decisión

| Tema | Regla |
| :--- | :--- |
| Gobernador | `TpmGovernor(limit)`: ventana deslizante de 60 s. Admite una ejecución solo si la ventana más su estimación cabe; la estimación es el uso real de la ejecución anterior (por defecto 6000 tokens). `live_tpm_limit = 0` lo desactiva (planes de pago, proveedor UE) |
| 429 del proveedor | Bloquea nuevas ejecuciones hasta su `retry-after` (10 s si no lo indica) |
| Respaldo | Cualquier negativa o error devuelve el *snapshot* guardado de la demo (`ADR-005`) y devuelve la reserva al presupuesto |
| Códigos de motivo | Una línea de registro por respaldo, solo el código, nada del atleta: `budget_ip`, `budget_global`, `budget_store_down`, `tpm_wait`, `provider_429`, `provider_error`, `disabled` |
| Alcance | El gobernador es **por instancia**; compartirlo entre instancias queda como trabajo futuro (así lo dice el código) |

## 3. Consecuencias

- Menos 429 y menos llamadas desperdiciadas; la web enseña el tiempo de espera cuando corresponde (PR #276).
- Con varias instancias el límite real puede superarse; el 429 del proveedor sigue siendo la última barrera y también cae al *snapshot*.
- **Sin verificar:** el valor de 6000 tokens por ejecución es una observación en Groq, no un contrato; no se ha contrastado con el proveedor UE que se elija según `ADR-013`.
