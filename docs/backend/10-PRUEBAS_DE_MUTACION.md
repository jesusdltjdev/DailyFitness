# Pruebas de mutación del dominio puro

> **Alcance:** `apps/api/app/domain/` (Python determinista). Herramienta de desarrollo bajo demanda, **no** forma parte de la CI. No añade dependencias.

## Pruebas de mutación

`apps/api/scripts/mutation_domain.py` muta un módulo en memoria a partir de su AST (cambia comparaciones, operadores aritméticos, `and`/`or`, negaciones, condiciones `if`/`while`, constantes numéricas, booleanos y cadenas) y ejecuta las pruebas indicadas contra cada mutante. El fichero en disco no se modifica.

```bash
cd apps/api
uv run python scripts/mutation_domain.py <modulo> <pruebas...> [--workers N]
```

Un mutante está **muerto** si alguna prueba falla; **vivo** si todas pasan. Un mutante vivo es *equivalente* cuando su comportamiento observable no cambia (p. ej. una constante que otro `min` ya acota); el resto son huecos de prueba y se cubren con un test que nombra el mutante que mata. Si un mutante revela un fallo real del código, no se corrige en silencio: se anota en el bus privado para decidir.

### Resultados

Medidas del 2026-12-14 (primera pasada en #281 y segunda en #290) y del 2026-12-15 (tercera pasada en #327), ejecutadas a mano y no en la CI; las dos primeras no se han repetido para `v0.6.0`.

| Módulo | Mutantes | Antes | Después | Vivos (todos equivalentes) |
|---|---|---|---|---|
| `safety_guardrails`, `daily_decision`, `plan_rules`, `replacement`, `periodization`, `weekly_advance`, `hr_zones`, `nutrition_engine` (primera pasada) | 88-357 | 64-84 % | 90-100 % | 0-12 |
| `training_load` | 75 | 78,7 % | 97,3 % | 2 |
| `hrv_recovery` | 93 | 77,4 % | 100 % | 0 |
| `progression` | 59 | 64,4 % | 100 % | 0 |
| `strength_progression` | 47 | 91,5 % | 100 % | 0 |
| `athlete_level` | 207 | 78,7 % | 98,6 % | 3 |
| `session_targets` | 54 | 79,6 % | 98,1 % | 1 |
| `health_trends` | 50 | 68,0 % | 100 % | 0 |
| `fitness_score` | 86 | 93,0 % | 100 % | 0 |
| `plan_skeleton` | 43 | 62,8 % | 97,7 % | 1 |
| `cold_start_plan` | 231 | 74,9 % | 96,5 % | 8 |
| `records` (tercera pasada, 2026-12-15) | 29 | 51,7 % | 100 % | 0 |
| `strength_records` (tercera pasada, 2026-12-15) | 40 | 42,5 % | 95,0 % | 2 |

Las puntuaciones se miden con los ficheros de prueba propios de cada módulo (`tests/unit/domain/test_mutation_*.py` más las pruebas existentes), no con toda la suite. `plan_quality` se midió en la tercera pasada (80,2 %, 96 mutantes) sin añadir pruebas. Quedan sin mutar `run_detail`, `history`, `grade_adjusted_pace`, `interval_detection`, `running_efficiency`, `session_names`, `routine_names`, `body_composition`, `health_bands`, `numeric` y `models`.
