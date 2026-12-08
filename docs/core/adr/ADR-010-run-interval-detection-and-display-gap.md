# ADR-010: Detección de intervalos (vueltas + velocidad + marca manual) y GAP solo informativo

- **Estado:** Aceptado
- **Fecha:** 2026-12-08
- **Responsable:** `jesusdltjdev`
- **Referencias:** PR #88 (`fix(api): mark synced Garmin runs as intervals from their FIT laps`), PR #104 (`feat(api): speed-based interval detection, manual interval flag, intervals+gym hard day and GAP`), PR #106 (`feat: intervals switch and grade-adjusted pace on the run detail`), `docs/core/13-RUN_ANALYSIS_RESEARCH.md` (§3 y §6), `docs/backend/05-HEALTH_SYNC_CONTRACTS.md`, migraciones `013` y `014`.

## Contexto

La sincronización Garmin dejaba `is_interval` sin calcular, impidiendo que el planificador y el Coach reconocieran las sesiones de series como días duros en las reglas de espaciado (`RF-14`). Asimismo, muchas sesiones de series o *fartlek* se graban con *autolap* por kilómetro (sin vueltas de recuperación en el fichero FIT), y era necesario decidir si el ritmo ajustado por pendiente (GAP) debía influir en las métricas fisiológicas del motor matemático (`doc 02`) o limitarse a la visualización. El propietario fijó los criterios el 2026-12-08 (`doc 13` §6).

## Decisión

1. **Detección de intervalos en dos niveles con anulación manual reversible:**
   - **Nivel 1 — vueltas FIT (preferente, PR #88):** marca `is_interval = true` cuando hay ≥ 3 vueltas `active`/`interval` separadas por vueltas `rest`/`recovery`.
   - **Nivel 2 — velocidad (PR #104):** si la carrera no contiene ninguna vuelta de recuperación, evalúa bloques de 10 s de `timer_s` (descartando tramos `< 0,5 m/s` y usando distancia equivalente en llano cuando hay altitud completa), calcula el umbral de Otsu y marca `true` si `media rápida / media lenta ≥ 1,25` con ≥ 3 rachas de 30 a 600 s.
   - **Marca manual y vuelta a automático (PR #104, PR #106):** en el perfil personal, `PUT /api/v1/users/{id}/runs/{run_id}/interval` fija `is_interval` con `interval_origin = 'manual'` (prevalece frente a futuras resincronizaciones; Demo responde `403`); `DELETE .../interval` elimina la marca manual y restaura el resultado automático conservado en `workouts.auto_is_interval` (migraciones aditivas `013` y `014`, con CORS ampliado a `DELETE` y conmutador + «Volver a automático» en `Carreras`).
2. **Espaciado de días duros:** las sesiones de series registradas —incluyendo series y gimnasio en el mismo día— cuentan como día duro en el plan, el contexto del Coach y el *fallback*, evitando programar otro día duro al día siguiente.
3. **GAP estrictamente informativo (solo visualización):** se calcula al leer sobre `workouts.run_detail.series` (tramos de 100 m, polinomio de Minetti et al. 2002, pendiente recortada a `[−0,10 ; +0,30]` con crédito máximo en bajada del −10 %, `null` sin altitud o `< 200 m`). Se presenta como estimación en el detalle de carrera y el *Evidence Drawer* indica expresamente que queda fuera de `EF`, `Pa:Hr`, carga y *guardrails*.

## Alternativas

| Alternativa | Motivo de descarte |
| :--- | :--- |
| **Depender únicamente de las vueltas FIT** | Deja sin detectar *fartleks* y series grabadas con *autolap* por kilómetro. |
| **Integrar el GAP en `EF`, `Pa:Hr` o *guardrails*** | El modelo de Minetti en cinta no recoge terreno técnico ni bajadas reales y pequeños errores de altitud del reloj alteran sensiblemente el ajuste. |
| **No ofrecer marca manual ni vuelta a automático** | Ninguna heurística sin etiquetas cubre series de < 30 s, > 10 min o recuperaciones parado sin vuelta FIT. |

## Consecuencias

- **Positivas:** el espaciado de días duros reconoce tanto series estructuradas como sesiones detectadas por ritmo o marcadas a mano, y el usuario obtiene una referencia visual de ritmo equivalente en llano sin comprometer la estabilidad del motor determinista (`doc 02`).
- **Compromisos:** los umbrales de velocidad son propuestas `[P]` sin calibración contra un conjunto amplio de *fartleks* etiquetados; las carreras sincronizadas antes del cambio solo recalculan `auto_is_interval` al resincronizar; y el GAP por parcial queda fuera del alcance actual.
