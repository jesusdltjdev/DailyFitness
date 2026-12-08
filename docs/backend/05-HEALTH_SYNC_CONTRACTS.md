# 05 — Contratos de sincronización de salud (`RF-03`)

- **Estado:** Vigente
- **Versión:** 1.1
- **Última revisión:** 2026-12-08
- **Responsable:** `jesusdltjdev`

**Nota de estado:** describe el código de `POST /api/v1/garmin/sync` a 2026-12-07; carreras, series de fuerza y sesiones sin RPE revisadas el 2026-12-08.  
**Requisitos relacionados:** `RF-03`, `RF-05`, `RNF-04`.

> **Verificado en vivo el 2026-12-07** (ventana de 28 días, base desechable): respuesta `200`, 26 días biométricos y 4 entrenamientos guardados. Las 5 carreras permitieron calcular `speed_cv`; 3 sesiones quedaron fuera por no tener RPE. Los 4 RPE presentes encajan en la escala de decenas. Solo se revisaron códigos, nombres de campo y recuentos, no valores.

## 1. Disponibilidad y configuración

El endpoint solo existe con `APP_ENV=local` y `ENABLE_PERSONAL_PROFILE=true`. En cualquier otro caso la ruta no se registra y responde `404 Not Found`. El contrato `openapi.json` sí lo incluye.

| Variable | Contenido |
| :--- | :--- |
| `GARMIN_PERSONAL_API_TOKEN` | Clave personal creada en Garmin Connect. Se trata como secreto. |
| `GARMIN_PERSONAL_API_BASE_URL` | Opcional. Vacía: `https://personal.connectapi.garmin.com`. |

La clave se canjea con `POST /personalapitoken-service/personal-api/personal-api-key/token` (`Authorization: ApiKey …`), que devuelve un JWT en texto plano para usar como `Bearer`. El JWT no se guarda: se pide uno en cada sincronización. Ni la clave ni el JWT ni las respuestas de Garmin se registran o devuelven.

## 2. Contrato HTTP

`POST /api/v1/garmin/sync` con `{"days": 7 | 14 | 28}` (por defecto `14`; `{}` es válido). Cualquier otro campo se rechaza. La ventana termina hoy según la fecha del servidor (UTC en Docker).

Respuesta:

| Campo | Significado |
| :--- | :--- |
| `from_date`, `to_date` | Ventana sincronizada. |
| `biometric_days_upserted` | Días con al menos un dato, guardados. |
| `biometric_days_without_data` | Días sin ningún dato; no se crea fila. |
| `workouts_upserted` | Sesiones guardadas. |
| `workouts_skipped` | Sesiones no guardadas por motivo (§4). |
| `hr_max_updated` | Si se actualizó la FC máxima del perfil. |

| Error | Causa |
| :--- | :--- |
| `404 PROFILE_NOT_FOUND` | No existe la fila `personal-garmin`. |
| `422` | Entrada fuera del conjunto cerrado. |
| `502 GARMIN_UPSTREAM_<código>` | Garmin respondió con ese código. |
| `502 GARMIN_UNREACHABLE` / `GARMIN_INVALID_RESPONSE` | Sin conexión o respuesta con forma inesperada. |
| `503 GARMIN_NOT_CONFIGURED` / `DATABASE_UNAVAILABLE` | Falta la clave o la base de datos. |

Si falla cualquier llamada a Garmin no se escribe nada. Las escrituras van en una sola transacción.

## 3. Correspondencia de datos

Rutas tomadas de [`garmin/connect-personal-api-python`](https://github.com/garmin/connect-personal-api-python) y nombres de campo de la [documentación Swagger oficial](https://developer.garmin.com/gc-developer-program/personal/swagger-docs/).

| Origen | Campo | Destino |
| :--- | :--- | :--- |
| `GET /sleep-service/sleep/dailySleep?date=` | `sleepTimeSeconds` | `daily_biometrics.sleep_hours` |
| `GET /hrv-service/hrv/daily/{desde}/{hasta}` | `hrvSummaries[].lastNightAvg` | `daily_biometrics.hrv_ms` (solo si el perfil usa `rmssd`) |
| `GET /usersummary-service/v2/dailysummaries` | `data[].heartRate.restingValue` | `daily_biometrics.hr_rest_bpm` |
| `dailySleep` (misma llamada) | `sleepScores.overall.value` | `sleep_score` |
| `dailySleep` | `deepSleepSeconds`, `lightSleepSeconds`, `remSleepSeconds`, `awakeSleepSeconds` | `sleep_{deep,light,rem,awake}_min` (en minutos) |
| `dailySleep` | `sleepStartTimestampLocal`, `sleepEndTimestampLocal` (ms en hora local) | `sleep_start_local`, `sleep_end_local` (sin zona) |
| `dailySleep` | `avgHeartRate`, `averageRespirationValue`, `averageSpO2Value` | `sleep_hr_avg_bpm`, `sleep_respiration`, `sleep_spo2_pct` |
| `v2/dailysummaries` (misma llamada) | `data[].movement.steps.{value,goal,distanceInMeters}` | `steps`, `step_goal`, `steps_distance_m` |
| `GET /fitnessage-service/fitnessage/v2/{fecha}` | `fitnessAge` | `fitness_age` |
| `GET /activitylist-service/activities/search/activities` | `activityId`, `activityType.typeKey`, `startTimeLocal`, `startTimeGMT`, `duration`, `distance`, `calories`, `averageHR`, `maxHR`, `hrTimeInZone_1..5`, `manufacturer` | `workouts` (`external_activity_id = garmin:<id>`) |
| `GET /activity-service/activity/{id}` | `summaryDTO.directWorkoutRpe` | `workouts.srpe` (vacío en fuerza sin RPE) |
| `GET /download-service/files/activity/{id}` (carreras) | `enhanced_speed` (o `speed`) y demás campos de cada registro del FIT | `workouts.speed_cv`, `run_detail`, `half_splits` |
| `GET /download-service/files/activity/{id}` (fuerza) | Mensajes `set` del FIT (ejercicio, repeticiones, peso) | `strength_sets` |
| `GET /biometric-service/heartRateZones/v2` | `maxHeartRateUsed` (`sport = DEFAULT`) | `users.hr_max` |

Reglas:

* **Nada se inventa.** Un valor ausente o fuera del rango del esquema queda `NULL`. `sleep_efficiency_pct` siempre queda `NULL`.
* **UPSERT idempotente**, sin borrados. Un valor que Garmin deja de enviar no borra el ya guardado.
* `workouts.session_adherence_pct` toma el valor por defecto del esquema (`100`).
* **`is_interval`** (solo carreras): `true` si las vueltas del FIT tienen al menos 3 repeticiones de trabajo (`intensity` `active` o `interval`) separadas por vueltas `rest` o `recovery`; vueltas de trabajo seguidas cuentan como una. Sin ninguna vuelta de recuperación decide la velocidad (documento 13 §3.2). Repetir la sincronización recalcula el valor, salvo si se fijó a mano (`workouts.interval_origin = 'manual'`, migración `013`) con `PUT /api/v1/users/{id}/runs/{run_id}/interval` y `{"is_interval": true|false}` (`204`; `403` en Demo; `404` si no existe).
* **`speed_cv`:** se calcula según `docs/core/02-DOMAIN_MATH_ENGINE.md` §2.2. El ZIP se procesa en memoria con `garmin-fit-sdk` y no se guarda.
* `zone_minutes` exige las cinco zonas; `primary_zone` es la zona con más minutos.
* `users.hr_max` solo se actualiza si está entre 120 y 230 y respeta `hr_max - hr_rest >= 40`.
* **`source_device`:** en `workouts` se conserva `manufacturer`; si falta, y en biometría, se guarda `Garmin Personal API`. Estos endpoints no indican el modelo del reloj.

Tipos de actividad admitidos: `strength_training` (`strength`); `yoga`, `pilates`, `mobility` (`mobility`); ciclismo, natación, remo indoor, elíptica, cardio indoor, escaleras, caminar y senderismo (`other_cardio`).

### Valores solo de visualización (migración `007`)

Las columnas de puntuación, fases, horarios, constantes, pasos y edad *fitness* solo se muestran en Salud (`GET /api/v1/users/{id}/biometrics`). No entran en el motor determinista, el *Fitness Score*, los *guardrails* ni la IA. Solo se guardan en días con sueño, VFC o FC en reposo, para no cambiar el historial que cuenta el motor.

Comprobado en vivo el 2026-12-07 (códigos, nombres de campo y recuentos). **No disponibles:** hipnograma (la respuesta no trae la secuencia de fases), predisposición para entrenar y temperatura cutánea (las rutas probadas, no incluidas en el cliente oficial, responden `404`).

## 4. Limitaciones

| Contador | Motivo |
| :--- | :--- |
| `running_without_speed_cv` | Del archivo FIT de la carrera no se puede obtener `speed_cv` (ilegible, menos de 2 muestras, sin movimiento o valor mayor que 1). |
| `without_rpe` | Sin esfuerzo percibido anotado en Garmin, una carrera, movilidad u otro cardio no se guarda. Las de fuerza sí (ver «Sesiones sin valorar»). |
| `unsupported_type` | Tipo de actividad fuera de la lista anterior. |
| `incomplete_data` | Falta la hora de inicio o la duración está fuera de rango (más de 600 min). En carreras, también si falta la distancia, la FC media o las cinco zonas. |

Las carreras se guardan con `half_splits`: lo que sigue a los 10 primeros minutos (calentamiento), partido en dos mitades de igual tiempo, de donde sale la deriva `Pa:Hr`. Queda vacío si no hay nada después de ese tramo o a una mitad le falta distancia o pulso. La detección por velocidad es prudente: un fartlek suave o unas series con descanso parado sin vuelta de recuperación pueden quedar en `false` hasta marcarlas a mano. Las carreras anteriores a la ventana de sincronización (máximo 28 días) no se recalculan.

**Sesiones sin valorar:** una sesión de fuerza sin RPE se guarda con `workouts.srpe` vacío (migración `010`, que solo lo permite en fuerza) y no cuenta en la carga hasta valorarla (`docs/core/02-DOMAIN_MATH_ENGINE.md` §2.3). Se valora en Gimnasio o Historial con `PUT /api/v1/users/{id}/strength-sessions/{workout_id}/rpe` y `{"srpe": 1..10}` (`204`; `403` en Demo; `404` si no existe; `409 SESSION_ALREADY_RATED` si la valoración vino del reloj o del registro de la app). Una valoración dada así se puede corregir por la misma ruta y **ninguna sincronización la sustituye** (`srpe_rated_in_app`). Si no se ha valorado en la app y Garmin trae un RPE después, se toma el de Garmin.

**Series de fuerza:** de una sesión de fuerza se importan del FIT las series activas con equivalente exacto en el catálogo, con repeticiones (1–100) y peso (0–600 kg), hasta 80. Sin peso solo valen los fondos y las dominadas (peso corporal). Se añaden solo si la sesión no tiene series, así que repetir la sincronización no cambia nada.

No se sincronizan nutrición ni peso.

**Fusión con el registro de la app (`RF-13`):** una sesión de fuerza de Garmin que solapa en horario con una registrada en la app no crea otra fila; solo aporta calorías, FC, distancia y zonas (el RPE es el de la app). Si Garmin se sincronizó antes, el registro de la app ocupa esa fila. En una sesión fusionada no se importan las series del reloj: quedan las registradas en la app.

## 5. Pendiente de verificar con la API real

1. Que `dailySleep` devuelva `sleepTimeSeconds` en el nivel raíz, como indica el Swagger.
2. La correspondencia exacta de `directWorkoutRpe`. Los valores reales encajan en decenas (`10`–`100`), pero no se han contrastado con lo anotado en Garmin Connect.
3. Los valores de `typeKey`, que el Swagger no enumera.
4. El formato de `startTimeGMT` / `startTimeLocal` y el valor de `manufacturer`.
5. `restingValue`: según el Swagger, si no hay FC en reposo contiene el mínimo del día.

## 6. Fuera del MVP

Apple Health y Google Health Connect quedan diferidos (`ADR-002`); no hay contrato implementado.

## Detalle de carrera (`run_detail`)

De cada carrera guardada se extraen del FIT los parciales por kilómetro (sin pausas del cronómetro), los totales (desnivel, cadencia, potencia) y una serie de hasta 600 puntos que **incluye coordenadas GPS**. Se guarda en `workouts.run_detail` (mismo RLS que el entrenamiento), solo se sirve en `GET /api/v1/users/{id}/runs/{run_id}` y no forma parte de los datos enviados a la IA. Las carreras ya sincronizadas lo reciben al volver a sincronizar.
