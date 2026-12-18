# Plan de entrenamiento estructurado — DailyFitness (`RF-14`)

- **Estado:** Vigente
- **Versión:** 1.2
- **Última revisión:** 2026-12-08
- **Responsable:** `jesusdltjdev`

* **Nota de estado:** Aprobado e implementado (sesión, plan de 4 semanas y niveles).
* **Alcance:** sesión del día y plan del mes, en `apps/api` y `apps/web`

## 1. Regla principal

El Coach no entrega un mensaje para mostrar. Entrega **datos estructurados que la aplicación ejecuta**: con ellos se construye la sesión de gimnasio o de carrera y el calendario del mes. El texto (`coach_rationale`) solo explica la decisión; ninguna pantalla extrae datos de él.

## 2. Reparto de responsabilidades

| Lo decide el modelo (con la evidencia del RAG) | Lo calcula el código determinista |
| :--- | :--- |
| Tipo de sesión y enfoque de cada semana | Fechas del calendario, progresión y descarga |
| Ejercicios, **solo del catálogo cerrado** | Carga en kg a partir del `e1RM` propio (vacía si no hay historial) |
| Series, rango de repeticiones, `RPE` objetivo, descanso | Rango de pulsaciones de cada zona (Karvonen) |
| Pasos de carrera: tipo, repeticiones, duración o distancia, zona | Duración total, nutrición y límites de seguridad |

Los *guardrails* validan la estructura completa (zona y `RPE` máximos, volumen, ejercicio existente, texto no contradictorio). Si el modelo falla, el *fallback* determinista devuelve **la misma estructura**, nunca una más pobre.

## 3. Contrato de la sesión

`DailyPrescription.training_session` (`TrainingSession` en `openapi.json`). Los contratos son Pydantic estrictos (`extra="forbid"`) y el cliente web se genera desde `openapi.json`.

* **Común:** `session_date`, `discipline` (`running`, `strength`, `hybrid`, `rest`), `session_kind` (los tipos del plan más `mobility`), `title`, `decision_status`, `safety_flags` (motivos de seguridad), `parts` (orden de ejecución: fuerza, carrera, movilidad), `duration_min` y `mobility_min`.
* **Carrera:** `run_segments`, lista ordenada de segmentos `{repeat_count, steps}`. Cada segmento repite sus pasos `repeat_count` veces (por ejemplo, 5 × [trabajo + recuperación]); un paso suelto es un segmento con `repeat_count = 1`. Paso: `{step_type: warmup|work|recovery|steady|cooldown, duration_s o distance_m (exactamente uno), zone, target_rpe, hr_min_bpm, hr_max_bpm}`.
* **Fuerza:** `strength_exercises`, lista ordenada `{exercise_id, approach_sets, sets, reps_min, reps_max, target_rpe, rest_s, load_kg}`. `exercise_id` es un enumerado cerrado del catálogo; `approach_sets` son las series de aproximación.
* **Híbrida:** ambas listas; `parts` indica el orden (fuerza antes que carrera, convención DailyFitness).

Lo escribe el código, nunca el modelo: `hr_min_bpm`/`hr_max_bpm` (zona de Karvonen del atleta), `load_kg` (`e1RM` de Epley invertido con repeticiones en reserva = 10 − `RPE`, redondeado hacia abajo a 2,5 kg o 1 kg por mano; `null` sin historial), `duration_min` (pasos por distancia al ritmo medio reciente del atleta), `discipline`, `parts`, `safety_flags` y, en la prescripción, `target_intensity`, `duration_min` y `workout_blocks` (resumen para las barras, derivado de la sesión).

Convenciones DailyFitness (no son cifras de la literatura): sesiones tipo por clase de día en `app/agent/session_plans.py` (en calidad y series, calentamiento de hasta 15 min —máximo el 30 % de la sesión— y vuelta a la calma de hasta 10 min —máximo el 20 %—; repeticiones de 8 min en Z4 con 2 min de recuperación o de 3 min en Z5 con 3 min; los minutos que no completan una repetición se suman a la vuelta a la calma, así la sesión dura exactamente los minutos planificados), 40 s por serie de trabajo y 60 s por serie de aproximación, 10 km/h si no hay carreras registradas. El orden de los ejercicios sigue la posición del ACSM (`knowledge/progresion-fuerza-acsm.md`): multiarticulares primero.

## 4. Plan del mes

* Cubre 4 semanas desde el lunes de la semana actual.
* El modelo propone, con opciones cerradas, el tipo de sesión de cada día y el enfoque de cada semana. El código expande las fechas, aplica la progresión y comprueba la seguridad.
* El plan es la fuente del tipo de sesión planificada que ya usan la nutrición y el Coach.
* La sesión de hoy se vuelve a evaluar con la biometría de la mañana: puede mantener, reducir o sustituir lo planificado, sin reescribir el resto del mes.
* **Fecha de carrera (auditoría 2026-12-18, O-1; decisión del responsable):** desde el día de la carrera no hay ningún día duro. El día de la carrera y los 2 siguientes son descanso (la carrera no es un tipo de sesión del plan, así que el contrato sigue cerrado); del 3.º al 7.º día después, como mucho suave: la calidad, las series y la tirada larga pasan a rodaje suave y, en el plan inicial (`CU-07`), un día de gimnasio pesado pasa a la sesión ligera de tren superior. Lo aplican `race_day_kind` (`app/domain/plan_rules.py`) en el plan inicial y en el esqueleto de 4 semanas (`plan_skeleton.py`). **Convención DailyFitness [P].**

**Contrato (`TrainingPlan`)**

* `start_date` (lunes), `end_date` (`start_date` + 27), `source_mode` (`precalculated` | `live_byok`), `from_fallback`, `citations` (al menos 1), `template_keys`, `ai_disclaimer`, `llm_provider`, `llm_model`.
* `weeks`: 4 × `PlanWeek` {`week_index`, `focus` (`aerobic_base` | `threshold` | `intervals` | `strength` | `mixed` | `deload`), `volume_factor`, `days`: 7 × `PlanDay`}.
* `PlanDay`: `plan_date`, `session_kind`, `discipline`, `is_hard`, `run_duration_min`, `planned_workout_kcal`, `fueling_profile`, `from_history`.

**Reparto modelo/código.** El modelo solo devuelve `week_focus` de las semanas 1-3, `weeks` (4 semanas con un campo por día, de `monday` a `sunday`, del enumerado de sesiones planificadas) y `cited_chunk_ids`; el código lo aplana en `PlanDraft` (28 días). La semana 4 es siempre de descarga y la fija el código. Una lista plana de 28 valores no sirve: el modelo local de 9B devolvía 27 y todos los borradores caían al *fallback*. El código calcula fechas, minutos de carrera (base × factor semanal, redondeado a 5 min), kilocalorías (ritmo propio de kcal/min de las sesiones registradas; 10 y 6 kcal/min si no hay historial), perfil de recarga e `is_hard`. Los días ya pasados del mes (`from_history`) salen del registro de nutrición o de las sesiones grabadas y el modelo no puede cambiarlos (`FIXED_DAYS`). Hoy queda fijo si ya hay una sesión grabada, o por el plan anotado en el registro de nutrición salvo que sea un día duro justo después de otro (`keeps_logged_today`); en ese caso hoy lo decide el plan.

**Comprobaciones** (`app/domain/plan_rules.py`; borrador + 1 reparación del modelo; si sigue mal, reparación por código y, si no basta, plan determinista que cumple las reglas):

* `HARD_DAYS_IN_A_ROW`: dos días duros seguidos (calidad, series o tirada larga), también entre el último día del historial y el primero del plan y, si el plan empieza hoy (lunes), con el domingo anterior (`hard_before_start`). Un día grabado con series y gimnasio cuenta como día de series, aunque su tipo sea día doble. El Coach aplica lo mismo a la sesión de hoy: tras un día duro grabado, una sesión dura pasa a rodaje suave.
* Día de gimnasio ligero (ADR-012, aclaración del 2026-12-13): un día de fuerza junto a un día duro (el anterior o el siguiente del plan, o un día duro grabado ayer), o justo después de un día de fuerza pesado, es la sesión ligera de tren superior (`light_gym_days`): no cuenta como día duro y el Coach la sirve sin ejercicios de pierna (`LIGHT_GYM_DAY` si el borrador los incluye) y con el título «Fuerza de tren superior». El patrón semanal (`cold_start_plan`) convierte en ligero, no en descanso, el día pesado que choca con el primer día de calidad, y la vista previa lo devuelve como rutina `upper`.
* `INTENSITY_DAYS`: más días de intensidad por semana de los que permite el nivel (intermedio y con experiencia: 2, y 1 en la descarga; principiante: 0 en la semana 1 y 1 después).
* `LONG_RUNS`: más de 1 tirada larga por semana. `REST_DAYS`: menos de 1 descanso por semana.
* Por nivel (sección 4.1): `RUN_DAYS` (días con carrera por semana), `INTERVAL_RUN` (principiante), `QUALITY_DAYS` (principiante: exactamente 1 día de calidad suave desde la semana 2) y `RETURN_MODE` (ningún día duro en el modo regreso).
* `UNAVAILABLE_DAY` (auditoría 2026-12-18, F-013): una sesión en un día libre de la semana que el deportista no entrena (`training_weekdays` del objetivo guardado, ADR-012); ese día es descanso. Un día del historial no cuenta: ya ocurrió. Sin objetivo guardado, los 7 días están disponibles.
* `CITATIONS_NOT_GROUNDED` y `FIXED_DAYS`. Los pares formados solo por días del historial no cuentan.
* Los avisos nombran la semana y el día (`week 2 friday`), como la respuesta del modelo. Cada borrador rechazado se registra en el log con los códigos de regla, sin datos personales.
* **Reparación por código** (`repair_plan_draft`): sobre el último borrador del modelo se restauran los días del historial, los días libres no disponibles pasan a descanso y se suavizan solo los días que incumplen (`drop_hard_days`). Se acepta si cumple todas las reglas, cita la evidencia y cambia como mucho 4 días (convención DailyFitness: con más, ya no es el plan del modelo). Ese plan no cuenta como *fallback*. El tope de carrera del 110 % lo aplica el código al calcular los minutos, así que ningún plan guardado lo supera.
* El *fallback* parte de la semana tipo del nivel, mueve cada sesión de un día no disponible al día disponible más cercano de la misma semana donde no rompe ninguna regla (en un descanso o, si así se cumple una regla, en lugar de una sesión menos necesaria: calidad, series, tirada larga, día doble, rodaje, fuerza) o la deja en descanso (`move_to_training_days`), y después convierte en carrera suave los días duros libres, y después en descanso (o fuerza, si era día doble) los días de carrera libres, solo cuando eso elimina una regla incumplida (`drop_hard_days`).

Progresión semanal: 1,0 / 1,05 / 1,1 / 0,7 (principiante: 1,0 / 1,0 / 1,05 / 0,7); con `ACWR` en precaución 0,9 / 1,0 / 1,05 / 0,7 y en pico 0,8 / 0,9 / 1,0 / 0,7. Base: distribución polarizada (`knowledge/intensidad-polarizada-ensayo.md`), progresión gradual (`knowledge/gestion-carga-coi.md`) y descarga que recorta volumen manteniendo intensidad (`knowledge/puesta-a-punto-tapering.md`); se usa siempre el factor más bajo entre el del nivel y el del `ACWR`. Las cifras exactas, el umbral de 75 min para contar una carrera grabada como tirada larga y la semana tipo del *fallback* son convenciones DailyFitness.

El *prompt* del plan contiene `plan_request` {`start_date`, `today` y `fixed_days` como semana y día, `day_before_start_hard`, `training_days` (días disponibles), `level_rules`}, `safety_decision`, `metrics`, `strength` y `evidence`: solo números y enumerados, sin identificadores (bloqueado por test). La recuperación usa `training_block_periodization` y, como mucho, una plantilla de la bandera de seguridad.

### 4.1 Nivel del atleta (decisiones del 2026-12-08)

Un nivel por disciplina (`runner_level` para correr, `strength_level` para fuerza): `beginner`, `intermediate` o `experienced`; sin definir equivale a `experienced`. Reglas de cambio, modo regreso y fuentes: `docs/core/11-ATHLETE_LEVELS_RESEARCH.md` y `app/domain/athlete_level.py`. Las cifras son propuestas **[P]**.

| Aspecto | Principiante | Intermedio | Con experiencia |
| :--- | :--- | :--- | :--- |
| Días con carrera / semana | ≤ 3 | ≤ 5 | ≤ 6 (≥ 1 descanso) |
| Intensidad | Semana 1 solo `Z2`; después exactamente 1 `quality_run` suave (`Z3`, `RPE` ≤ 6), nunca `interval_run` | ≤ 2 / semana (1 en la descarga) | Igual, con sesiones más específicas |
| Minutos base (rodaje / tirada / calidad / series / día doble) | 30 / 45 / 30 / — / 20 | 35 / 60 / 45 / 40 / 25 | 40 / 75 / 50 / 45 / 30 |
| Contenido de carrera | Caminar y correr (4 + 1 min) hasta una carrera de 30 min; calidad suave por dosis: 6 × 30 s, 4 × 2 min, 3 × 5 min en `Z3` | Series de 8 min en `Z4` | Series de 10 min en `Z4`; tirada larga con el último quinto (≤ 15 min) en `Z3` |
| Fuerza | 4 ejercicios de cuerpo completo, 8-12 rep., `RPE` 7, 2 series las 4 primeras semanas con fuerza y 3 después | Plantillas anteriores (6-10 rep., `RPE` 7) | Básicos a 3-5 rep. y `RPE` 8 (≈ 81 % del e1RM); ≥ 10 series semanales por grupo principal |

* **Todos los niveles:** ninguna carrera supera el 110 % de la más larga de los 30 días anteriores (en minutos), si hay alguna grabada de 10 min o más (las más cortas no cuentan y el tope nunca baja de 10 min); en el plan cuentan también las carreras ya planificadas antes de ese día.
* **Modo regreso** (4 semanas o más sin la disciplina): 2 semanas sin días duros y con el factor de volumen limitado a 0,7; el nivel no cambia. En la sesión de hoy, un día duro pasa a rodaje suave corto y la fuerza usa la plantilla de 2 series. Las 4 semanas se cuentan en días sin sesión, y hoy cuenta como día sin sesión hasta que se registra una: con la última carrera hace exactamente 28 días el modo regreso se activa, y si hoy se registra una carrera el hueco queda en 27 días sin sesión y se desactiva ese mismo día (comportamiento aceptado, auditoría 2026-12-18, O-5).
* **Coach:** el *payload* lleva `planned_session.level` y `metrics.running_level` / `metrics.strength_level`. Comprobaciones nuevas: `LEVEL_ZONE` (principiante o regreso: ninguna zona por encima de la sesión prevista), `LEVEL_STRENGTH` (principiante: `RPE` ≤ 7 y no más series que la plantilla) y `RUN_PEAK` (tope del 110 %). El *fallback* parte de la sesión prevista del nivel, así que las cumple. Ningún *guardrail* se relaja; la deriva sigue sin limitar solo al principiante.
* **Demo:** nivel fijo en la semilla (`demo-optimo` y `demo-fatiga`: con experiencia; `demo-doble`: intermedio en ambas disciplinas), sin evaluación automática.

**Endpoints**

* `GET /api/v1/users/{user_id}/training-plan` (`getTrainingPlan`): último plan visible; 404 `TRAINING_PLAN_NOT_FOUND`.
* `POST /api/v1/training-plan/generate` (`generateTrainingPlan`): cuerpo `{user_id}`, cabeceras `X-LLM-Provider` y `X-LLM-API-Key`, solo con Coach en vivo. Demo → 403 `DEMO_PLAN_READ_ONLY`. Guarda en `training_plans` (`live_byok`).

## 5. Consumo en la aplicación

**«Descanso total» elegido en un día con entrenamiento** (`plan_variant = total_rest`): el Coach dice que el atleta ha elegido descansar hoy y que el plan continúa mañana. No lo llama descanso programado, no mueve la sesión a mañana ni describe el día siguiente (el modelo no lo recibe), y el título es siempre «Descanso total». La instrucción se añade al *prompt* de sistema solo en ese caso (no cambia la lista de datos enviados), el *guardrail* `CHOSEN_REST` lo comprueba y el *fallback* usa un texto fijo. En un día de descanso del plan el texto no cambia.

* **Resumen / Entreno:** muestran la sesión a partir de los campos, no del texto.
* **Gimnasio en vivo:** «Empezar» precarga ejercicios, series, repeticiones, cargas y descansos. El usuario ajusta con controles numéricos (`RF-05`). También puede empezar una rutina propia (`RF-16`): no cambia el plan ni las reglas.
* **Calendario (`PC_15`):** pinta las 4 semanas del plan.

## 6. Persistencia y modos

* Migraciones solo aditivas.
* Perfiles Demo: sesión y plan precalculados, de solo lectura.
* `personal-garmin`: se genera en local. Sus datos nunca llegan al repositorio ni a la demo desplegada.

## 7. Casos de aceptación

| Caso | Entrada | Resultado esperado |
| :--- | :--- | :--- |
| Fuerza con historial | Plan `strength`, métricas en rango | Ejercicios del catálogo con series, reps, `RPE`, descanso y `carga_kg` |
| Fuerza sin historial | Igual, sin series previas | La misma estructura con `carga_kg` vacía |
| Series de carrera | Plan `interval_run` | Calentamiento, grupo repetido y vuelta a la calma con rango de pulsaciones |
| Veto de intensidad | VHR crítica, plan de calidad | Ningún paso supera la zona ni el `RPE` permitidos |
| Ejercicio inventado | El modelo devuelve un `exercise_id` fuera del catálogo | Borrador rechazado; reintento o *fallback* completo |
| Plan del mes | Perfil Demo | 28 días con tipo de sesión; ningún día de intensidad por encima de las reglas de espaciado |
| Descanso | `CU-05` Posponer | Sesión sin pasos ni ejercicios y nutrición recalculada, sin escrituras |
| Descanso elegido | `total_rest` en un día de entrenamiento | El texto dice que el atleta ha elegido descansar; nunca «descanso programado» |
| Descarga con exceso | El modelo pone 2 días de intensidad en la semana 4 | Reparado o descartado; nunca se guarda así |

## 8. Fuera de alcance por ahora

Enviar la sesión al reloj Garmin y editar el plan a mano.

## 9. Resultados del motor matemático que usa el Coach

Todo se calcula en `app/domain/`; el modelo solo los lee. La columna *Prompt* es la ruta en el JSON que recibe el modelo y la comprueba `test_every_listed_domain_result_reaches_the_coach`: si un valor deja de llegar, el test falla.

| Resultado (`app/domain/`) | Recuperación | Prompt | Salida determinista |
| :--- | :--- | :--- | :--- |
| Estado de VFC (`hrv_recovery`) | avisos `VETO_Z4_Z5`, `MODULATE_TO_Z2`, `COLD_START_SAFE` | `metrics.hrv_status` | límites de zona y `RPE` |
| Desviación de VFC hoy y a 7 días | avisos | `metrics.hrv_z_score_today`, `metrics.hrv_z_score_7d` | — |
| `LnRMSSD` de hoy, media y CV a 7 días | — | `metrics.hrv_ln_today`, `metrics.hrv_ln_7d_mean`, `metrics.hrv_cv_7d_pct` | — |
| Línea base y bandas SWC | — | `metrics.hrv_baseline_ln_mean`, `metrics.hrv_baseline_ln_sd`, `metrics.hrv_swc1_range`, `metrics.hrv_swc2_range` | — |
| Cambio de FC en reposo | avisos | `metrics.rhr_delta_bpm` | — |
| Deuda de sueño a 7 días | — | `metrics.sleep_debt_7d_hours` | — |
| `TRIMP` de Edwards y `sRPE` de hoy | — | `metrics.trimp_today`, `metrics.srpe_running_today`, `metrics.srpe_strength_today`, `metrics.daily_load_au` | — |
| `sRPE` de fuerza a 7 días | — | `metrics.srpe_strength_7d` | — |
| `EWMA` 7 y 28, `ACWR` y su estado | aviso `OVERLOAD_SPIKE`; estado `caution` o `spike` añade `overload_acwr_spike` | `metrics.ewma_7`, `metrics.ewma_28`, `metrics.acwr`, `metrics.acwr_status` | — |
| Monotonía y *strain* | aviso `OVERLOAD_SPIKE` | `metrics.monotony_7d`, `metrics.strain_7d` | — |
| Interferencia fuerza-carrera | aviso `HYBRID_SPACING` | `metrics.interference_high` | sin ejercicios de pierna; plantilla de tren superior |
| Deriva `Pa:Hr` y `EF` | aviso `MODULATE_TO_Z2` (salvo con nivel `beginner`) | `metrics.pa_hr_drift_pct`, `metrics.pa_hr_status`, `metrics.running_ef_overall` | — |
| Nivel por disciplina (Perfil o automático; sin definir = `experienced`) | con `beginner` en carrera la deriva no activa avisos | `metrics.running_level`, `metrics.strength_level` | la deriva no limita a un principiante; el plan y la sesión siguen el nivel (sección 4.1) |
| Ritmo medio reciente | — | `metrics.running_speed_m_per_min` | duración de los pasos por distancia |
| Zonas de FC (Karvonen) | — | `heart_rate_zones.zones`, `heart_rate_zones.method`, `heart_rate_zones.hr_max_used` | `hr_min_bpm` y `hr_max_bpm` de cada paso |
| `e1RM` de Epley por ejercicio | — | `strength.e1rm_kg_by_exercise` | `load_kg` |
| Progresión de fuerza por grupo (series fraccionales, tonelaje, progreso) | progreso negativo en día de fuerza añade `strength_progression_dosing` | `strength.progression_7d_by_group` | — |
| Presupuesto nutricional del día | aviso `REDS_FLOOR` | `nutrition_targets.kcal_today`, `nutrition_targets.carbs_g`, `nutrition_targets.protein_g`, `nutrition_targets.fat_g`, `nutrition_targets.pre_workout_cho_g_range`, `nutrition_targets.intra_cho_g_per_h_range`, `nutrition_targets.post_workout_cho_g_range`, `nutrition_targets.post_workout_protein_g` | `nutrition_snapshot` |
| *Fitness Score* | — | `metrics.fitness_score` | — |
| Decisión de seguridad | plantillas por aviso | `safety_decision.flags`, `safety_decision.max_allowed_zone`, `safety_decision.max_allowed_rpe`, `safety_decision.volume_reduction_pct` | *guardrails* y *fallback* |

Se dejan fuera a propósito: `baseline_window_days` (lo cubre `history_days`), `monotony_zero_variance` (la monotonía ya llega vacía), `EF` por mitades (las resume `Pa:Hr`), `compared_exercises`, los pasos intermedios del presupuesto (`bmr_kcal`, `kcal_base`, `kcal_base_goal`, ajuste del banco semanal, suelo `RED-S`, mezcla glucosa-fructosa) y las subpuntuaciones del *Fitness Score*: el modelo necesita los objetivos y el resultado, no el cálculo.

## 10. Limitaciones conocidas

Cerradas el 2026-12-07: lista plana de 28 días (el modelo local fallaba el esquema), día duro tras otro en el cambio de historial a plan o desde el domingo anterior, *fallback* que convertía días duros que no incumplían nada, avisos sin los días culpables y semilla de `demo-optimo` con tirada larga la víspera de la sesión de calidad. En la regeneración del 2026-12-08 (con la reparación por código y el *prompt* de la descarga ajustado), los tres planes Demo son salida del modelo local y ninguno usa el *fallback*; el de `demo-doble` se aceptó en el segundo borrador.

Abiertas:

* **Calidad del plan con el modelo local.** `qwen3.5-9b-coach` tiende a repetir en las semanas 2-4 el patrón de la semana 1 del historial y apenas corrige en la reparación (con dos días de intensidad en la semana 1 los copiaba a la descarga dos veces seguidas). Cumple las reglas, pero la periodización es pobre: `demo-fatiga` mantiene series y dobles sesiones cada semana, con la carga reducida solo por el factor semanal. Falta compararlo con un proveedor alojado.
* **La decisión de seguridad solo limita el día de hoy.** Desde 2026-12-13 la regla `SAFETY_LIMIT` (`plan_rules.blocked_kinds_today`) impide que hoy, si es un día libre, sea una sesión que la decisión de seguridad va a retirar: con un aviso `P0` (`SEVERE_BIOMETRIC_ANOMALY`, `VETO_Z4_Z5`, `OVERLOAD_SPIKE`) solo cabe descanso, y con otro límite de zona por debajo de Z5 no caben `quality_run` ni `interval_run`. El resto de días no se limitan porque la decisión de seguridad se calcula con los datos de hoy. Un plan ya guardado no se corrige hasta generar otro.
* **El plan guardado no se actualiza.** Los días que pasan después de generarlo no se sustituyen por lo grabado hasta generar otro plan, y `personal-garmin` aún no puede generarlo desde la app (no hay pantalla).
* **Plan anotado para hoy.** Si se descarta por la regla de días duros, el plan decide hoy sin preferencia por lo anotado (el modelo local ignoraba la indicación).
