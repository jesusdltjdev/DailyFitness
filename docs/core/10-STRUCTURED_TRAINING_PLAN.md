# Plan de entrenamiento estructurado — DailyFitness (`RF-14`)

* **Estado:** Aprobado para implementar (decisión del usuario, 2026-12-07)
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

Común: fecha, disciplina (`running`, `strength`, `hybrid`, `rest`), tipo de sesión, título, decisión y motivos de seguridad.

* **Carrera:** lista ordenada de pasos `{tipo: warmup|work|recovery|steady|cooldown, duración_s o distancia_m, zona, rango_ppm, rpe}`, con grupos repetibles (por ejemplo, 5 × [trabajo + recuperación]).
* **Fuerza:** lista ordenada de ejercicios `{exercise_id, series_aproximación, series, reps_min, reps_max, rpe, descanso_s, carga_kg}`.
* **Híbrida:** ambas listas, en orden de ejecución.

Los contratos son Pydantic estrictos y el cliente web se genera desde `openapi.json`.

## 4. Plan del mes

* Cubre 4 semanas desde el lunes de la semana actual.
* El modelo propone, con opciones cerradas, el tipo de sesión de cada día y el enfoque de cada semana. El código expande las fechas, aplica la progresión y comprueba la seguridad.
* El plan es la fuente del tipo de sesión planificada que ya usan la nutrición y el Coach.
* La sesión de hoy se vuelve a evaluar con la biometría de la mañana: puede mantener, reducir o sustituir lo planificado, sin reescribir el resto del mes.

## 5. Consumo en la aplicación

* **Resumen / Entreno:** muestran la sesión a partir de los campos, no del texto.
* **Gimnasio en vivo:** «Empezar» precarga ejercicios, series, repeticiones, cargas y descansos. El usuario ajusta con controles numéricos (`RF-05`).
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

## 8. Fuera de alcance por ahora

Enviar la sesión al reloj Garmin y editar el plan a mano.
