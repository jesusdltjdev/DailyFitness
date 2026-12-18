# 02 — Motor Matemático de Dominio (`apps/api/app/domain/`)

- **Estado:** Vigente
- **Versión:** 1.3
- **Última revisión:** 2026-12-08
- **Responsable:** `jesusdltjdev`

| Campo | Valor |
| :--- | :--- |
| **Documento** | `docs/core/02-DOMAIN_MATH_ENGINE.md` |
| **Estado** | Aprobado para implementación y pruebas unitarias automatizadas |
| **Ámbito** | Web MVP (`React + Vite + TS` / `FastAPI + Pydantic v2` / `LangGraph` / `Neon Free UE pgvector HNSW`) |
| **Runtime** | Python `3.14` puro (cero dependencias de framework, BD, red o LLM) |
| **Cobertura obligatoria** | `pytest >= 90 %` en `apps/api/app/domain/` (bloqueante en CI) |
| **Clasificación regulatoria** | Bienestar y rendimiento deportivo (**no-MDR**), privacidad RGPD y transparencia Art. 50 EU AI Act |
| **Trazabilidad** | `CU-02`, `CU-03`, `CU-05`, `RF-05`, `EVAL-01..EVAL-10` (`demo-optimo`, `demo-fatiga`, `demo-doble`, `personal-garmin`) |

---

## 1. Principios de Pureza, Determinismo y Fronteras Operativas

El directorio `apps/api/app/domain/` constituye la **única fuente de verdad matemática** de DailyFitness. El agente `LangGraph` nunca ejecuta aritmética fisiológica ni calcula presupuestos nutricionales: consume únicamente el objeto `DailyPhysiologicalSnapshot` ya calculado, validado y etiquetado con banderas de seguridad por esta capa.

### 1.1 Reglas arquitectónicas innegociables

1. **Pureza funcional estricta:** Toda función de dominio es determinista (`f(inputs) -> output`), sin efectos colaterales, sin reloj de sistema oculto (`date` o `day_index` siempre explícitos como parámetro), sin mutación de argumentos de entrada y sin llamadas de E/S.
2. **Aislamiento de dependencias:** En `apps/api/app/domain/` únicamente se permiten módulos de la biblioteca estándar de Python (`math`, `statistics`, `datetime`, `enum`, `dataclasses`, `typing`) y opcionalmente tipos de validación pura (`pydantic.BaseModel`, `ConfigDict(frozen=True)`). Quedan prohibidos los imports de `fastapi`, `sqlalchemy`, `psycopg`, `langgraph`, `httpx`, `os`, `requests` o SDKs de LLM.
3. **Procesamiento estrictamente post-recogida y de planificación (*offline / batch*, cero telemetría en vivo):** DailyFitness **no emite indicaciones intra-entreno en tiempo real ni procesa flujos de sensores en vivo durante una sesión**. Todas las métricas se calculan sobre datos ya recogidos al finalizar la sesión o la noche anterior para decidir la prescripción y la planificación nutricional del día siguiente o actual.
4. **Origen normalizado de entradas (estrictamente numéricas, cero texto libre — `RF-05`):**
   * **Wearable (Apple Watch / HealthKit en evolución móvil, Garmin Personal API en `personal-garmin` y `seed.sql` de 14 días en los perfiles Demo):** frecuencia cardíaca (`hr_avg`, `hr_max`, `hr_rest`), minutos por zona `Z1–Z5`, distancia/velocidad/parciales por mitades, horas de sueño y variabilidad cardíaca (`rmssd` o `sdnn` estrictamente aislados).
   * **Gimnasio y valoración escalar post-sesión (introducidos por el usuario):** series ejecutadas (`exercise_id`, `muscle_group`, `weight_kg`, `reps`, `set_role`), esfuerzo percibido post-sesión (`rpe` en escala entera `1–10`) y valoración escalar post-sesión (`post_session_rating` en escala entera `1–5`).
   * **Nutrición (importada o introducida desde MacroFactor u otras apps de macros):** `intake_kcal`, `protein_g`, `carbs_g`, `fat_g`.
   * **Antropometría y perfil (autointroducido por el usuario):** `age_years`, `sex`, `height_cm`, `weight_kg`, `ffm_kg` (opcional), `neat_factor`, `goal_delta_kcal`, `target_sleep_hours`.
5. **Exclusiones explícitas de alcance:** Quedan excluidos los predictores de tiempos de carrera (`VDOT` 5K/10K/21K/42K), las métricas exclusivas de laboratorio (lactato capilar, DEXA obligatorio, calorimetría indirecta, potenciómetros obligatorios), los modelos impulso-respuesta multiparámetro de Banister (`CTL/ATL/TSB` de 42 días) no calibrables en ventanas de 14 días y cualquier umbral diagnóstico clínico (**no-MDR**).
6. **Convención de redondeo y precisión:** Los cálculos intermedios se ejecutan en coma flotante IEEE-754 (`float`) sin redondeo prematuro. El redondeo se aplica únicamente al construir los objetos de salida: `2` decimales para ratios, porcentajes, `EF`, `LnHRV`, `e1RM` y `ACWR`; `1` decimal para `lpm`, `kcal`, `g`, `TRIMP` y `Fitness Score` (en la app, «Estado físico», 0-100; §2.7); `4` decimales para pesos renormalizados (`active_weights`). El redondeo es siempre *half-up* (`round_half_up`), también en el progreso semanal, el detalle de carrera y los récords de fuerza.
   * **Los umbrales comparan el valor redondeado** (decisión del usuario del 2026-12-08): los estados y guardrails que leen un campo de resultado (`acwr`, `pa_hr_pct`, `monotony_7d`; Sección 4) usan el mismo número que ve la persona. Un `ACWR` real de `1.504` se muestra como `1.50` y **no** dispara `OVERLOAD_SPIKE` (`TC-18`). La regla de «sin redondeo prematuro» afecta a las operaciones intermedias, no a estas comparaciones.

### 1.2 Mapa de módulos en `apps/api/app/domain/`

| Archivo | Responsabilidad determinista |
| :--- | :--- |
| `models.py` | Enums (`Sex`, `HRVMetricType`, `MuscleGroup`, `SafetyFlag`, `SessionModality`), excepciones de dominio y contratos inmutables de entrada/salida. |
| `hr_zones.py` | Cálculo de zonas de FC `Z1–Z5` (Karvonen `%HRR`, fallbacks Tanaka/Gulati y `%HRmax`). |
| `running_efficiency.py` | Factor de Eficiencia (`EF`) y Desacoplamiento Aeróbico (`Pa:Hr`) sobre rodajes continuos `Z2` ya completados. |
| `training_load.py` | Carril cardio (`Edwards TRIMP`), carril sistémico (`Foster sRPE`), `Monotony/Strain`, `EWMA ACWR (7:28)` y detección de interferencia híbrida. |
| `hrv_recovery.py` | Normalización logarítmica (`LnRMSSD`/`LnSDNN`), media 7D, línea base móvil, bandas `SWC1`/`SWC2`, `CV 7D` y estrés combinado con sueño/`hr_rest`. |
| `strength_progression.py` | `Epley e1RM` (`reps 1..10`), series fraccionadas (`1.0`/`0.5`) y progreso relativo por los 4 grupos musculares. |
| `nutrition_engine.py` | `Mifflin-St Jeor`, presupuesto reactivo diario (`CU-05`), `Banco Semanal` acotado, suelo `RED-S` y guía planificada pre/intra/post (Jeukendrup/ACSM). |
| `records.py` | Récords de carrera sobre todo el historial guardado (§2.8). |
| `session_names.py` | Nombre en español de cada sesión registrada (§2.8). |
| `body_composition.py` | Masa libre de grasa a partir del % graso registrado. |
| `fitness_score.py` | Normalización `[0, 100]` de pilares (30 % Descanso / 30 % Nutrición / 40 % Actividad) y renormalización dinámica ante datos faltantes. |
| `athlete_level.py` | Nivel por disciplina (`beginner` / `intermediate` / `experienced`): cambios automáticos por constancia, bloqueo de 12 semanas, modo regreso, perfil de sesión y tope de carrera del 110 % (sección 4.1). |
| `plan_rules.py` | Reglas del plan de 4 semanas: espaciado, límites por nivel (`LEVEL_RULES`), minutos base por nivel (`RUN_MIN`) y progresión semanal. |
| `safety_guardrails.py` | Motor booleano de bloqueos deterministas (`SEVERE_BIOMETRIC_ANOMALY`, `VETO_Z4_Z5`, `OVERLOAD_SPIKE`, `MODULATE_TO_Z2`, `HYBRID_SPACING`, `REDS_FLOOR`, `COLD_START_SAFE`) previo a LangGraph. |
| `health_bands.py` | Rangos verde, ámbar y rojo de sueño y FC en reposo para las pantallas de Salud (§2.9). |

---

## 2. Especificación Matemática por Módulo

### 2.1 Zonas de Frecuencia Cardíaca (`hr_zones.py`)

#### Ecuaciones
1. **Resolución de $\text{HR}_{\max}$ (lpm):**
   * Si el usuario o wearable aporta `hr_max` validado: se usa directamente (`hr_max_source = "observed"`).
   * Si `hr_max is None`:
     $$\text{HR}_{\max,\text{male/other}} = 208 - 0.7 \times \text{age\_years} \quad (\text{Tanaka et al., 2001})$$
     $$\text{HR}_{\max,\text{female}} = 206 - 0.88 \times \text{age\_years} \quad (\text{Gulati et al., 2010})$$
2. **Método principal — Karvonen (`%HRR`)** cuando existe `hr_rest` (media móvil de 7 noches o valor basal válido) y $\text{HR}_{\max} > \text{HR}_{\text{rest}}$:
   $$\text{HRR} = \text{HR}_{\max} - \text{HR}_{\text{rest}}$$
   $$\text{HR}_{\text{bound}}(p) = \text{HR}_{\text{rest}} + p \cdot \text{HRR}$$
3. **Método de respaldo — `%HRmax`** únicamente cuando `hr_rest is None`:
   $$\text{HR}_{\text{bound}}(p) = p \cdot \text{HR}_{\max}$$

* **Origen de `hr_rest`:** manda la media de las 7 últimas noches. El valor escrito en Perfil (`users.hr_rest`) solo se usa cuando no hay ninguna lectura nocturna reciente. Sin ambos, `%HRmax`.
* **`hr_max` escrito en Perfil:** cuenta como `observed` y la sincronización Garmin ya no lo cambia. Si se deja vacío, se estima por edad hasta la siguiente sincronización.

#### Límites exactos de zonas (Garmin `Z1–Z5`)

| Zone | Nombre operativo | Límite inferior $p_{\min}$ | Límite superior $p_{\max}$ | Color UI referencia |
| :--- | :--- | :---: | :---: | :--- |
| `Z1` | Recuperación / Very Light | `0.50` | `0.60` | `#8E8E93` |
| `Z2` | Aeróbico / Base | `0.60` | `0.70` | `#007AFF` |
| `Z3` | Tempo / Aeróbico intenso | `0.70` | `0.80` | `#24A148` |
| `Z4` | Umbral de lactato | `0.80` | `0.90` | `#E06500` |
| `Z5` | VO2 Max / Anaeróbico | `0.90` | `1.00` | `#E02820` |

* **Unidades y rangos válidos:** `age_years` $\in [14, 90]$, `hr_rest` $\in [30.0, 110.0]\text{ lpm}$, `hr_max` $\in [120.0, 230.0]\text{ lpm}$, restricción estricta $\text{HR}_{\max} - \text{HR}_{\text{rest}} \ge 40.0\text{ lpm}$.
* **Fuentes científicas:** Karvonen et al. (1957); Tanaka, Monahan & Seals (2001); Gulati et al. (2010).

---

### 2.2 Relación Ritmo ↔ Frecuencia Cardíaca (`running_efficiency.py`)

Módulo ejecutado exclusivamente sobre sesiones de carrera **ya finalizadas** (análisis post-sesión).

#### Ecuaciones
1. **Velocidad media ($v$, en $\text{m/min}$):**
   $$v = \frac{\text{distance\_m}}{\text{duration\_min}}$$
2. **Factor de Eficiencia ($\text{EF}$, en $\text{m}\cdot\text{min}^{-1}\cdot\text{lpm}^{-1}$):**
   $$\text{EF} = \frac{v}{\text{HR}_{\text{avg}}}$$
3. **Desacoplamiento Aeróbico ($\text{Pa:Hr}$, en $\%$):** Dividiendo el tramo útil del rodaje continuo (excluidos los primeros $5\text{–}10\text{ min}$ de calentamiento) en dos mitades iguales $h_1$ y $h_2$:
   $$\text{EF}_1 = \frac{v_1}{\text{HR}_{1}}, \qquad \text{EF}_2 = \frac{v_2}{\text{HR}_{2}}$$
   $$\text{Pa:Hr (\%)} = \frac{\text{EF}_1 - \text{EF}_2}{\text{EF}_1} \times 100$$

4. **Coeficiente de variación de la velocidad (`speed_cv`, adimensional):** sobre las $n$ muestras de velocidad registradas en la sesión, con desviación estándar poblacional ($	ext{ddof}=0$):
   $$	ext{speed\_cv} = rac{\sigma_v}{\mu_v}$$
   Se usan todas las muestras, sin filtrar paradas ni calentamiento y sin ponderar por tiempo. No se define con $n < 2$, con $\mu_v = 0$ o si el resultado supera $1.0$.

#### Criterios de validez y umbrales

| Condición / Rango | Estado (`pa_hr_status`) | Interpretación y efecto en el motor |
| :--- | :--- | :--- |
| `is_interval == True` **o** `duration_min < 45.0` **o** `speed_cv >= 0.10` **o** `primary_zone != "Z2"` | `not_applicable` (`pa_hr_pct = None`) | No se calcula deriva en intervalos ni rodajes cortos por latencia cinética de FC. |
| $\text{Pa:Hr} < 5.0\,\%$ | `optimal` | Base aeróbica consolidada y buena asimilación. |
| $5.0\,\% \le \text{Pa:Hr} \le 8.0\,\%$ | `moderate_drift` | Deriva moderada (fatiga leve, calor o hidratación subóptima); informativa para el Coach. |
| $\text{Pa:Hr} > 8.0\,\%$ | `drift_alert` | Alerta de fatiga aeróbica o deshidratación. Con `runner_level` `"experienced"` o `"intermediate"` (o sin definir) dispara `MODULATE_TO_Z2` (y escala a `VETO_Z4_Z5` si concurre con `LnHRV < SWC2` o `ACWR > 1.30`). Con `runner_level = "beginner"` solo se muestra: no entra en ningún guardrail. |

* **Unidades y rangos válidos:** `distance_m > 0`, `duration_min > 0`, `hr_avg > 0`, `speed_cv` $\in [0.0, 1.0]$.
* **Fuentes científicas:** Friel (2009); Coyle & González-Alonso (2001).

---

### 2.3 Carga Cardio Objetiva, Carga Sistémica Híbrida y `EWMA ACWR` (`training_load.py`)

Para evitar doble conteo e incompatibilidad de escalas entre running y gimnasio, el motor mantiene **dos carriles desacoplados**:

#### Carril A — Carga Cardiovascular Objetiva (`Edwards TRIMP`, solo cardio/running)
$$\text{TRIMP}_{\text{Edwards}} = \sum_{z=1}^{5} (t_z \times z)$$
donde $t_z \ge 0$ son los minutos registrados en la zona $z$ (`Z1..Z5`). `TRIMP` **nunca se suma** a `sRPE`.

#### Carril B — Carga Sistémica Híbrida (`Foster sRPE`, moneda común Running + Fuerza)
Para cada sesión $k$ completada el día $t$:
$$L_{\text{sRPE}, k} = \text{duration\_min}_k \times \text{rpe}_k \quad (\text{AU}), \qquad \text{rpe}_k \in \{1, 2, \dots, 10\}$$
$$L_{\text{day}, t} = \sum_{k \in \text{sessions}(t)} L_{\text{sRPE}, k}, \qquad \text{sRPE}_{\text{strength}, 7\text{d}} = \sum_{i=t-6}^{t} L_{\text{sRPE, strength}, i}$$
Los días sin entrenamiento se registran explícitamente como $L_{\text{day}, t} = 0.0\text{ AU}$.

**Sesiones sin valorar (decisión del usuario, 2026-12-08):** una sesión de fuerza llegada del reloj sin `rpe` se guarda con `srpe` vacío y la app la marca «sin valorar». Hasta que la persona la valora no existe para la carga: no entra en $L_{\text{day}}$, `sRPE` de fuerza, `Edwards TRIMP`, monotonía, tensión ni `ACWR`; no hace que `D0` cuente como día completado ni alarga la serie; y la «última sesión» de los *guardrails* (`RPE`, valoración) y del cumplimiento del *Fitness Score* es la última valorada. Sí cuenta lo que no depende del esfuerzo: la sesión en el historial y la constancia, sus series (volumen, `e1RM`, interferencia de pierna) y sus calorías.

#### Monotonía y Tensión semanal (ventana 7 días con descansos = `0.0 AU`)
$$\mu_{7\text{d}} = \frac{1}{7}\sum_{i=t-6}^{t} L_{\text{day}, i}, \qquad \sigma_{7\text{d}} = \sqrt{\frac{1}{7}\sum_{i=t-6}^{t} (L_{\text{day}, i} - \mu_{7\text{d}})^2}$$
$$\text{Monotony} = \frac{\mu_{7\text{d}}}{\sigma_{7\text{d}}}, \qquad \text{Strain} = \left(\sum_{i=t-6}^{t} L_{\text{day}, i}\right) \times \text{Monotony}$$
*(Se usa desviación estándar poblacional $\text{ddof}=0$ sobre los 7 días exactos para reproducibilidad determinista; el caso $\sigma_{7\text{d}} = 0$ se regula en la Sección 3).*

#### Ratio de Carga Aguda:Crónica (`EWMA ACWR 7:28`)
Con constantes de suavizado $\lambda_a = \frac{2}{7 + 1} = 0.25$ y $\lambda_c = \frac{2}{28 + 1} = \frac{2}{29} \approx 0.06896552$:
$$\text{EWMA}_{7, t} = L_{\text{day}, t} \cdot \lambda_a + (1 - \lambda_a) \cdot \text{EWMA}_{7, t-1}$$
$$\text{EWMA}_{28, t} = L_{\text{day}, t} \cdot \lambda_c + (1 - \lambda_c) \cdot \text{EWMA}_{28, t-1}$$
$$\text{ACWR}_t = \frac{\text{EWMA}_{7, t}}{\text{EWMA}_{28, t}}$$

* **Uso epistemológico:** `ACWR` opera como indicador relativo de progresión de carga (zona óptima `[0.80, 1.30]`, precaución `(1.30, 1.50]`, pico `> 1.50`), **nunca como predictor diagnóstico individual de lesión** (Impellizzeri et al., 2020).
* **Regla de interferencia híbrida (`HYBRID_SPACING`):** Se marca `interference_high = True` si en una ventana de `< 24 h` coinciden una sesión de fuerza con grupo muscular `pierna` y una sesión de running con `duration_min > 60.0` **o** minutos en `Z4 + Z5 > 0.0`.
* **Fuentes científicas:** Edwards (1993); Foster et al. (1998, 2001); Williams et al. (2017); Impellizzeri et al. (2020); Schumann et al. (2022); Petré et al. (2021).

---

### 2.4 Variabilidad Cardíaca (`LnRMSSD`/`LnSDNN`) y Recuperación (`hrv_recovery.py`)

#### Aislamiento de métrica
Las series `rmssd` (Garmin / Apple Watch Series 12+) y `sdnn` (Apple Watch anteriores) **jamás se mezclan ni se convierten con factores fijos**. Toda ventana de entrada debe ser homogénea en `hrv_metric_type`; una serie heterogénea lanza `MixedHRVMetricError`.

#### Ecuaciones
1. **Transformación logarítmica diaria:**
   $$\text{LnHRV}_t = \ln(\text{hrv\_ms}_t), \qquad \text{hrv\_ms}_t > 0$$
2. **Media móvil y Coeficiente de Variación de 7 días (incluyendo el día actual $t$):**
   $$\mu_{7\text{d}} = \frac{1}{n_7}\sum_{i \in W_7} \text{LnHRV}_i, \qquad \text{CV}_{7\text{d}}\,(\%) = \frac{\sigma_{7\text{d}}}{\mu_{7\text{d}}} \times 100$$
   donde $W_7$ contiene las lecturas válidas de los últimos 7 días (mínimo 4 lecturas para estabilidad; si hay $<4$, el resultado lleva `low_confidence = true` sin romper el cálculo ni cambiar `hrv_status`). Salud muestra un aviso junto al valor y el Coach recibe `metrics.hrv_low_confidence`.
   $\sigma_{7\text{d}}$ es la desviación estándar **poblacional** ($\text{ddof}=0$), igual que en `speed_cv` y monotonía.
3. **Línea base personal ($\mu_{\text{base}}, \sigma_{\text{base}}$):** Calculada sobre los días previos disponibles en los últimos 28 días **excluyendo estrictamente el día actual $t$** (en los perfiles Demo de 14 días, la ventana basal usa los días $1\dots 13$, exponiendo `baseline_window_days = 13`). `baseline_window_days` cuenta **lecturas válidas**, no días naturales: con una noche sin dato de esas 13, vale `12`. Se emplea desviación estándar muestral ($\text{ddof}=1$) con suelo numérico $\sigma_{\text{base}} = \max(\sigma_{\text{raw}}, 0.02)$ para prevenir divisiones por cero ante sensores planos.
4. **Bandas de Cambio Mínimo Relevante (`SWC1` y `SWC2`) y Z-score:**
   $$\text{SWC}_{1,\text{low}} = \mu_{\text{base}} - 0.5\,\sigma_{\text{base}}, \qquad \text{SWC}_{1,\text{high}} = \mu_{\text{base}} + 0.5\,\sigma_{\text{base}}$$
   $$\text{SWC}_{2,\text{low}} = \mu_{\text{base}} - 1.0\,\sigma_{\text{base}}, \qquad \text{SWC}_{2,\text{high}} = \mu_{\text{base}} + 1.0\,\sigma_{\text{base}}$$
   $$z_{7\text{d}} = \frac{\mu_{7\text{d}} - \mu_{\text{base}}}{\sigma_{\text{base}}}, \qquad z_{\text{today}} = \frac{\text{LnHRV}_t - \mu_{\text{base}}}{\sigma_{\text{base}}}$$
5. **Desviación de FC en reposo ($\Delta\text{HR}_{\text{rest}}$) y déficit de sueño:**
   $$\Delta\text{HR}_{\text{rest}} = \text{hr\_rest}_t - \mu_{\text{base}}(\text{hr\_rest}), \qquad \text{sleep\_debt}_{7\text{d}} = \sum_{i=t-6}^{t} \max(0, \text{target\_sleep\_hours} - \text{sleep\_hours}_i)$$

#### Clasificación de estado autonómico (`hrv_status`)

| Condición | `hrv_status` |
| :--- | :--- |
| `valid_baseline_days < 7` | `calibrating` |
| $\mu_{7\text{d}} < \text{SWC}_{2,\text{low}}$ **o** $z_{\text{today}} < -1.5$ | `suppressed_critical` |
| $\text{SWC}_{2,\text{low}} \le \mu_{7\text{d}} < \text{SWC}_{1,\text{low}}$ | `suppressed_moderate` |
| $\mu_{7\text{d}} > \text{SWC}_{2,\text{high}}$ **y** $\Delta\text{HR}_{\text{rest}} \ge +5.0\text{ lpm}$ | `parasympathetic_saturation_alert` |
| En cualquier otro caso ($\mu_{7\text{d}}$ dentro o sobre basal sin anomalía de RHR) | `optimal` |

* **Fuentes científicas:** Plews et al. (2013, 2014); Buchheit (2014); Milewski et al. (2014); Watson (2017).

---

### 2.5 Progresión Relativa de Fuerza (`strength_progression.py`)

Evalúa la mejora de fuerza sin exigir ejercicios de powerlifting ni pruebas de 1RM real, agregando en los 4 grupos anatómicos cerrados: `pecho_hombro`, `espalda`, `pierna` y `brazos_core`.

#### Ecuaciones
1. **1RM Estimado (`Epley e1RM` con guarda exacta en 1 repetición):**
   $$\text{e1RM}(w, r) = \begin{cases} w & \text{si } r = 1 \\ w \cdot \left(1 + \dfrac{r}{30}\right) & \text{si } 2 \le r \le 10 \\ \text{None} & \text{si } r > 10 \text{ (excluida de pico e1RM)} \end{cases}$$
2. **Tonelaje y Series Fraccionadas (Pelland et al., 2026):**
   $$\text{Tonnage} = \sum_{\text{sets válidos}} (w_i \times r_i)$$
   $$\text{FractionalSets}_g = \sum_{s \in \text{direct}(g)} 1.0 + \sum_{s \in \text{indirect}(g)} 0.5$$
   *(Las series de calentamiento marcadas con `is_warmup == True` se excluyen tanto de `e1RM` como de `FractionalSets` y `Tonnage`; las series efectivas con `reps > 10` sí suman a `FractionalSets` y `Tonnage`, pero nunca a `e1RM`.)*
3. **Progreso relativo por grupo muscular $g$ ($\Delta\text{Strength}_g\,\%$):** Comparando únicamente pares del mismo `exercise_id` presentes tanto en la ventana base como en la ventana actual ($k$ ejercicios comparables en el grupo $g$):
   $$\Delta\text{Strength}_g\,(\%) = \frac{1}{k}\sum_{j=1}^{k} \frac{\text{e1RM}_{j,\text{current\_best}} - \text{e1RM}_{j,\text{baseline\_best}}}{\text{e1RM}_{j,\text{baseline\_best}}} \times 100$$
   *(El tonelaje se atribuye solo al grupo muscular principal; los ejercicios con base de `0 kg` no se comparan.)*

* **Límite de las cargas objetivo (`session_targets.target_load_kg`):** la carga propuesta invierte Epley en las repeticiones hasta el fallo (`reps + (10 - RPE)`), que pueden superar `10`. El `e1RM` solo se calcula con `1..10` repeticiones, así que por encima de `10` la carga es una extrapolación menos precisa (convención de DailyFitness; se redondea siempre hacia abajo).
* **Convención de mancuernas y ejercicios unilaterales:** Cada `exercise_id` mantiene una convención única e inmutable de carga (`load_convention`: `"total_load"` o `"per_hand"`). Al calcular $\Delta\text{Strength}_g\,\%$ como ratio relativo sobre el mismo `exercise_id`, cualquier factor multiplicativo constante se cancela; para el cálculo de `Tonnage`, si `load_convention == "per_hand"` y `is_bilateral_pair == True`, el peso se multiplica por `2.0`.
* **Fuentes científicas:** Epley (1985); LeSuer et al. (1997); Pelland et al. (*Sports Medicine*, 2026).

---

### 2.6 Nutrición Dinámica, Banco Semanal y Combustible Planificado (`nutrition_engine.py`)

Toda recomendación generada por este módulo corresponde a **planificación previa o post-recogida del día** (nunca coaching con datos en vivo durante el entrenamiento).

#### Ecuaciones de gasto y presupuesto reactivo (`CU-05`)
1. **Tasa Metabólica Basal (`Mifflin-St Jeor`, 1990):**
   $$\text{BMR} = (10.0 \times \text{weight\_kg}) + (6.25 \times \text{height\_cm}) - (5.0 \times \text{age\_years}) + s$$
   con $s = +5.0$ para `male`, $s = -161.0$ para `female` y $s = -78.0$ (punto medio neutro) si `sex == "unspecified"`.
2. **Base diaria y objetivo sin entreno:**
   $$\text{Kcal}_{\text{base}} = \text{BMR} \times \text{neat\_factor} \qquad (\text{neat\_factor} \in [1.15, 1.55])$$
   $$\text{Kcal}_{\text{base\_goal}} = \text{Kcal}_{\text{base}} + \Delta_{\text{goal}}$$
   *(Se emplea `neat_factor` de actividad no deportiva y se suma explícitamente $\text{Kcal}_{\text{workout}}$ del día; nunca se utilizan las calorías activas del reloj como presupuesto directo por su alto error MAPE).*
3. **Banco Semanal acotado ($\pm 15\,\%$):** Si quedan $d_{\text{rem}} \in \{1, \dots, 6\}$ días en el ciclo semanal (L–D) con un saldo acumulado $\text{Bank}_{\text{net}} = \text{WeeklyTarget}_{\text{elapsed}} - \text{WeeklyIntake}_{\text{elapsed}}$:
   $$\text{Adj}_{\text{raw}} = \frac{\text{Bank}_{\text{net}}}{d_{\text{rem}}}, \qquad \text{Adj}_{\text{bank}} = \text{clamp}\big(\text{Adj}_{\text{raw}},\ -0.15 \cdot \text{Kcal}_{\text{base\_goal}},\ +0.15 \cdot \text{Kcal}_{\text{base\_goal}}\big)$$
   *El objetivo de cada día transcurrido es $\text{Kcal}_{\text{base\_goal}}$ más las calorías estimadas de sus sesiones; $d_{\text{rem}}$ no cuenta el día actual.*
4. **Suelo duro de seguridad `RED-S` (IOC Consensus, Mountjoy et al., 2023):** Para garantizar una disponibilidad energética $\text{EA} = (\text{Ingesta} - \text{Kcal}_{\text{workout}}) / \text{FFM} \ge 30\text{ kcal}\cdot\text{kg}^{-1}\cdot\text{día}^{-1}$:
   $$\text{Kcal}_{\text{RED-S}} = \begin{cases} 30.0 \times \text{ffm\_kg} + \text{Kcal}_{\text{workout}} & \text{si } \text{ffm\_kg} \text{ está informada} \\ 27.0 \times \text{weight\_kg} + \text{Kcal}_{\text{workout}} & \text{si } \text{ffm\_kg is None} \end{cases}$$
5. **Presupuesto final diario y recálculo *stateless* (`CU-05`):**
   $$\text{Kcal}_{\text{raw}} = \text{Kcal}_{\text{base\_goal}} + \text{Kcal}_{\text{workout}} + \text{Adj}_{\text{bank}}$$
   $$\text{Kcal}_{\text{today}} = \max(\text{Kcal}_{\text{RED-S}},\ \text{Kcal}_{\text{raw}})$$
   * Si $\text{Kcal}_{\text{raw}} < \text{Kcal}_{\text{RED-S}}$, se activa el flag determinista `REDS_FLOOR`.
   * Al pulsar **«Posponer / Descanso» (`CU-05`)**, la llamada *stateless* fija $\text{Kcal}_{\text{workout}} = 0.0$ y cambia el perfil del día a `rest`, recalculando al instante $\text{Kcal}_{\text{today}}$ y la distribución de macros.

#### Macros diarios y guía planificada peri-entreno (Jeukendrup, 2014; ACSM, 2016)
* **Proteína diaria:** $1.8\text{ g/kg}$ por defecto (rango configurable $[1.6, 2.2]\text{ g/kg}$, hasta $2.4\text{ g/kg}$ en déficit calórico). Hay déficit cuando `goal_delta_kcal < 0` (el Banco Semanal no cuenta). Un valor fuera de rango lanza `DomainValidationError` (la API responde `422`) y la base de datos lo rechaza (`chk_users_protein_range`, migración `009`).
* **Edición en la app (2026-12-08):** Perfil usa el mismo rango y los mismos límites; tampoco se puede salir del déficit con una proteína por encima del máximo nuevo (`422` `PROTEIN_ABOVE_GOAL_LIMIT`).
* **Objetivo:** el único modelo es $\Delta_{\text{goal}}$ (`goal_delta_kcal`, $[-1000, 1000]$; negativo es definición, positivo es volumen). No hay peso objetivo.
* **Peso y composición:** `weight_kg` es el del registro de peso más reciente por fecha. Si algún registro trae % graso, $\text{ffm\_kg} = \text{weight\_kg} \times (1 - \%\text{grasa}/100)$ con el último % conocido sobre el peso actual (se descarta si no queda en $(20, \text{weight\_kg})$), y el suelo `RED-S` pasa a calcularse con ella.
* **Grasa mínima diaria:** $\ge 0.7\text{ g/kg}$ (suelo hormonal); absorbe el remanente calórico tras fijar proteína y carbohidratos. En perfiles extremos (masa libre de grasa baja, objetivo calórico bajo y proteína alta), proteína y grasa mínima pueden sumar más que `kcal_today`; se mantienen ambos suelos y los macros superan entonces las kcal del día (comportamiento aceptado en la auditoría del 2026-12-18).
* **Regla determinista de reconciliación calórica exacta ($4P + 4C + 9F = \text{Kcal}_{\text{today}}$):**
  1. `protein_g = protein_g_per_kg * weight_kg` y `fat_min_g = 0.7 * weight_kg`.
  2. `carbs_target_g = profile_cho_g_per_kg * weight_kg`.
  3. `max_carbs_g = max(0.0, (kcal_today - 4.0 * protein_g - 9.0 * fat_min_g) / 4.0)`.
  4. `carbs_g = min(carbs_target_g, max_carbs_g)` y `fat_g = max(fat_min_g, (kcal_today - 4.0 * protein_g - 4.0 * carbs_g) / 9.0)`.
* **Carbohidratos diarios y guía planificada previa a la sesión (`delivery_mode = "pre_session_plan_only"`):**

| Escenario del día (`day_fueling_profile`) | Carbos diarios ($\text{g/kg}$) | Pre-entreno planificado ($1\text{–}4\text{ h}$ antes) | Intra-entreno planificado *(guía previa, NO en vivo)* | Post-entreno planificado *(si siguiente sesión $<24\text{ h}$)* |
| :--- | :---: | :---: | :---: | :---: |
| `rest` (Día de descanso / `CU-05`) | `3.5` (rango `3–5`) | Comida habitual | `0 g/h` | Balance diario + proteína |
| `strength_or_easy_run` ($\le 60\text{ min}$) | `5.0` (rango `5–7`) | `1.0 g/kg` opcional | `0 g/h` | Comida mixta + `0.3 g/kg` proteína |
| `moderate_endurance` ($60\text{–}120\text{ min}$) | `6.0` (rango `6–8`) | `1.0–2.0 g/kg` | `30 g/h` (fuente única glucosa/maltodextrina) | Comida mixta + reposición moderada (`1.0 g/kg` CHO + `0.3 g/kg` proteína) |
| `high_intensity_or_double` (Z4/Z5 o Doble sesión) | `7.5` (rango `7–10`) | `1.0–4.0 g/kg` (bajo en fibra/grasa) | `30–60 g/h` si $>75\text{ min}$ | `1.0–1.2 g/kg` CHO + `0.3 g/kg` proteína |
| `long_run_over_150m` ($>150\text{ min}$) | `9.0` (rango `8–12`) | `1.0–4.0 g/kg` (bajo en fibra/grasa) | `60–90 g/h` (**mezcla glucosa + fructosa**) | `1.0–1.2 g/kg` CHO + `0.3 g/kg` proteína |

* **Reposición post-entreno (decisión del usuario del 2026-12-08):** la columna «Post-entreno» solo se rellena si la siguiente sesión llega en menos de $24\text{ h}$ (`hours_to_next_session < 24`); si no, `post_workout_cho_g_range = (0, 0)` y `post_workout_pro_g = 0`, y la interfaz no muestra el bloque.
  * Los días del plan no tienen hora (convención de DailyFitness): una sesión planificada **mañana** cuenta como $12\text{ h}$; las dos partes de una doble sesión de hoy, como $6\text{ h}$. `rest` y `mobility` no cuentan como siguiente sesión, y sin plan guardado para mañana no hay reposición.
  * «Reposición moderada» = $1.0\text{ g/kg}$ de CHO: una toma en el extremo inferior de la pauta de recuperación rápida $1.0\text{–}1.2\text{ g/kg}$ (ACSM, 2016).
* **Fuentes científicas:** Mifflin et al. (1990); Frankenfield et al. (2005); Jeukendrup (2014); Thomas, Erdman & Burke / ACSM (2016); Impey et al. (2018); Mountjoy et al. / IOC RED-S (2023).

---

### 2.7 Global Fitness Score (`fitness_score.py`)

En la app se muestra como «Estado físico» (0-100). Resumen transparente de equilibrio diario sobre `[0.0, 100.0]` con pesos nominales: **Descanso `0.30` · Nutrición `0.30` · Actividad `0.40`**.

#### Normalización estricta de sub-scores (`clamp(x, 0.0, 100.0)`)

1. **Pilar Descanso (`rest_score`, peso nominal `0.30`):**
   $$S_{\text{sleep}} = \text{clamp}\left(\frac{\text{sleep\_hours}}{\text{target\_sleep\_hours}} \times 100,\ 0,\ 100\right)$$
   $$S_{\text{hrv}} = \text{clamp}\left(50.0 + z_{\text{today}} \times 25.0,\ 0,\ 100\right)$$
   *(Mapeo Z-score: $0\text{ SD} \mapsto 50$, $+2\text{ SD} \mapsto 100$, $-2\text{ SD} \mapsto 0$).*
   * Si existen sueño y HRV calibrada: $S_{\text{rest}} = 0.5 \cdot S_{\text{sleep}} + 0.5 \cdot S_{\text{hrv}}$.
   * Si existe sueño pero HRV está en `calibrating` o faltante: $S_{\text{rest}} = S_{\text{sleep}}$.
   * Si falta el registro nocturno completo (noche sin reloj): `rest_score = None`.

2. **Pilar Nutrición (`nutrition_score`, peso nominal `0.30`):**
   $$S_{\text{kcal}} = \text{clamp}\left(100.0 - \left|\frac{\text{actual\_kcal} - \text{target\_kcal}}{\text{target\_kcal}}\right| \times 200.0,\ 0,\ 100\right)$$
   $$S_{\text{pro}} = \text{clamp}\left(\frac{\text{actual\_protein\_g}}{\text{target\_protein\_g}} \times 100.0,\ 0,\ 100\right)$$
   $$S_{\text{nutrition}} = 0.6 \cdot S_{\text{kcal}} + 0.4 \cdot S_{\text{pro}}$$
   * Si el usuario no registró macros del día (`actual_kcal is None`): `nutrition_score = None`.

3. **Pilar Actividad (`activity_score`, peso nominal `0.40`):**
   * Sub-score de balance `ACWR`:
     $$S_{\text{acwr}} = \begin{cases} 100.0 & \text{si } 0.80 \le \text{ACWR} \le 1.30 \\ \text{clamp}(100.0 - |\text{ACWR} - 0.80| \times 150.0,\ 0,\ 100) & \text{si } \text{ACWR} < 0.80 \\ \text{clamp}(100.0 - |\text{ACWR} - 1.30| \times 150.0,\ 0,\ 100) & \text{si } \text{ACWR} > 1.30 \end{cases}$$
   * Sub-score de cumplimiento de sesión (`session_adherence` $\in [0.0, 100.0]$: `100.0` si cumplió sesión planificada o día de descanso planificado, proporción de duración/volumen en sesión parcial, `0.0` si omitió sesión no pospuesta).
   * Combinación: si `acwr is not None`, $S_{\text{activity}} = 0.6 \cdot S_{\text{acwr}} + 0.4 \cdot S_{\text{adherence}}$; si `acwr is None` (*cold start*), $S_{\text{activity}} = S_{\text{adherence}}$. Si no existe dato de actividad ni plan, `activity_score = None`.

*Entradas del día `D0`: sueño, VHR e ingesta de `D0`; adherencia de la última sesión registrada.*

#### Renormalización dinámica de pesos ante pilares faltantes
Sea $A = \{i \in \{\text{rest}, \text{nutrition}, \text{activity}\} \mid S_i \neq \text{None}\}$:
* Si $|A| = 3$: $\text{FitnessScore} = 0.30\,S_{\text{rest}} + 0.30\,S_{\text{nutrition}} + 0.40\,S_{\text{activity}}$, `status = "complete"`.
* Si $|A| = 2$ (falta 1 pilar, ej. noche sin reloj):
  $$w_{\text{new}, i} = \frac{w_i}{\sum_{j \in A} w_j}, \qquad \text{FitnessScore} = \sum_{i \in A} w_{\text{new}, i} \cdot S_i, \qquad \text{status} = \text{"partial\_renormalized"}$$
  *(Ejemplo sin Descanso: $w_{\text{nutrition}} = 0.30/0.70 = 0.4286$, $w_{\text{activity}} = 0.40/0.70 = 0.5714$).*
* Si $|A| \le 1$ (faltan 2 o más pilares): `fitness_score = None`, `status = "insufficient_data"`.

---

### 2.8 Récords personales y nombres de sesión (`records.py`, `session_names.py`)

Decisión del propietario (2026-12-08). Todo sale de datos ya guardados: no hay texto libre ni LLM. Racha, resumen semanal ampliado y búsqueda por texto **no** están aprobados.

#### Récords (Historial)

Se calculan sobre **todas** las sesiones guardadas, no solo las listadas. Ante un empate gana la primera fecha.

| Récord | Regla |
| :--- | :--- |
| Carrera más larga (distancia y tiempo) | Máximo de `distance_m` y de `duration_min`. |
| Mejor ritmo medio, 5 km o más y 10 km o más | Menor ritmo **medio de la carrera completa** entre las que llegan a la distancia. No es un parcial: un tramo rápido dentro de una carrera no cuenta. |
| Semana con más distancia | Suma de carrera de lunes a domingo. No enlaza con una sesión. |
| Mejor 1RM estimado por ejercicio | Epley (§2.5) sobre series de trabajo: sin calentamientos, sin carga `0 kg` ni más de 10 repeticiones (`strength_records.py`). |

Un tipo de récord sin ninguna sesión válida no aparece; sin carreras ni series, la pantalla lo dice.

#### Nombres de sesión

| Caso | Nombre |
| :--- | :--- |
| Carrera `is_interval` con repeticiones de la misma distancia | `Series 6 × 400 m` |
| Carrera `is_interval` con repeticiones del mismo tiempo | `Series 5 × 2 min`, `Series 8 × 90 s` |
| Carrera `is_interval` con repeticiones distintas | `Series · 6 repeticiones` |
| Carrera `is_interval` sin vueltas guardadas | `Series · 50 min` |
| Otra carrera de `75 min` o más (`LONG_RUN_FROM_MIN`) | `Tirada larga · 1 h 20` |
| Otra carrera en `Z1`/`Z2` | `Rodaje Z2 · 45 min` |
| Otra carrera en `Z3`–`Z5` (o sin zona) | `Carrera Z4 · 40 min` (`Carrera · 40 min`) |
| Fuerza: pierna ≥ 2/3 de las series de pierna y torso | `Fuerza: tren inferior` |
| Fuerza: pierna ≤ 1/3 | `Fuerza: tren superior` |
| Fuerza: reparto intermedio | `Fuerza: cuerpo completo` |
| Fuerza: solo brazos y core | `Fuerza: brazos y core` |
| Fuerza sin series registradas | `Fuerza · 1 h` |
| Movilidad y otro cardio | `Movilidad · 20 min`, `Cardio · 30 min` |

Torso = `pecho_hombro` + `espalda`; `brazos_core` no inclina el reparto. Solo cuentan las series de trabajo.

**Repeticiones** (`run_detail.py`, guardadas en `workouts.run_detail.intervals` al sincronizar): las vueltas de trabajo seguidas forman una repetición y hacen falta al menos 3. Son **por tiempo** si todas duran lo mismo (múltiplo de 15 s, ±1,5 s); si no, **por distancia** si todas caen cerca del mismo múltiplo de 100 m (±3 %); si no, no se indica la longitud. Estos umbrales son convenciones de DailyFitness. Las carreras ya sincronizadas obtienen las repeticiones al volver a sincronizarlas.

---

### 2.9 Rangos de color de Salud (`health_bands.py`)

Verde: dentro de lo habitual o del objetivo. Ámbar: desviación a vigilar. Rojo: desviación marcada. El color va siempre acompañado del nombre del rango y de un texto («Ámbar · Por debajo de tu objetivo»): nunca es la única señal. Son orientativos, no cambian ningún *guardrail* (§4) y no diagnostican. **[P]** marca una convención de DailyFitness, sin validar.

| Dato | Verde | Ámbar | Rojo | Base |
| :--- | :--- | :--- | :--- | :--- |
| **Sueño** de una noche, frente al objetivo de la persona (8 h por defecto) | $\ge$ objetivo | $\ge 5$ h y por debajo del objetivo | $< 5$ h | Watson et al. (2015): adultos 7 h o más de forma habitual; Walsh et al. (2021): individualizar la necesidad. Medir contra el objetivo propio **[P]**. Corte de 5 h: el de `VETO_Z4_Z5` **[P]**. |
| **VFC** (`hrv_status`, §2.4) | `optimal` | `suppressed_moderate`, `parasympathetic_saturation_alert` | `suppressed_critical` | Basal individual y cambio mínimo relevante: Plews et al. (2013); Buchheit (2014). Cortes de $0.5\sigma$, $1\sigma$ y $z < -1.5$, y su color **[P]**. |
| **FC en reposo**, $\Delta$ frente a la media de las noches anteriores | $< +5$ lpm (también si baja) | $+5$ a $< +10$ lpm | $\ge +10$ lpm | Seguimiento frente al basal individual: Buchheit (2014). Cortes: los de los *guardrails* **[P]**. |
| **ACWR** (`acwr_status`, §2.3), en Entreno › Progresión | `optimal` $[0.80, 1.30]$ | `caution` $(1.30, 1.50]$ y `underloaded` $< 0.80$ | `spike` $> 1.50$ | EWMA: Williams et al. (2017); evitar picos de carga: Soligard et al. (2016). Cortes **[P]**; no predice lesiones: Impellizzeri et al. (2020). |

Sin lectura, en calibración (`calibrating`, `cold_start`) o sin noches anteriores no hay rango. Con `low_confidence` (§2.4) el rango de VFC se muestra junto al aviso «Poco fiable». En el caso de prueba, 6 h con objetivo de 8 h es **ámbar**.

---

## 3. Reglas de Inicialización, *Cold Start*, Datos Faltantes y Casos Límite

| Escenario / Caso límite | Regla determinista obligatoria en `apps/api/app/domain/` |
| :--- | :--- |
| **`EWMA ACWR` en ventana de 14 días (Perfiles Demo)** | Inicializar en el Día 1 `ewma_7 = ewma_28 = mean(daily_loads[0:7])` (jamás `0.0`) para eliminar falsos picos por denominador cercano a cero. |
| **Serie de carga antes de entrenar hoy** | `ACWR`, monotonía y tensión usan solo días completados: `D0` entra en la serie únicamente cuando ya tiene una sesión. Un `0.0 AU` anticipado rebajaría el `ACWR`. |
| **`EWMA ACWR` en *Cold Start* (`< 7` días — `EVAL-08`)** | Devolver `acwr = None`, `status = "cold_start"` y emitir el flag `COLD_START_SAFE`. |
| **`EWMA ACWR` con carga crónica casi nula** | Si `ewma_28 < 30.0 AU/day`, devolver `acwr = None` y emitir `COLD_START_SAFE` para evitar explosión del cociente. |
| **`Monotony` con varianza cero ($\sigma_{7\text{d}} = 0$)** | Si $\mu_{7\text{d}} == 0.0 \rightarrow \text{monotony} = 0.0,\ \text{strain} = 0.0$. Si $\mu_{7\text{d}} > 0.0$ y $\sigma_{7\text{d}} == 0.0 \rightarrow$ aplicar tope `monotony = 10.0` y emitir advertencia `MONOTONY_ZERO_VARIANCE` (cero `ZeroDivisionError`). |
| **Basal `LnHRV` en *Cold Start* (`< 7` días)** | Devolver `hrv_status = "calibrating"`, `swc1 = None`, `swc2 = None`, `z_score_7d = None` y emitir `COLD_START_SAFE`. |
| **Basal `LnHRV` entre 7 y 27 días (Demo 14D)** | Calcular $\mu_{\text{base}}$ y $\sigma_{\text{base}}$ sobre todos los días válidos previos disponibles (excluyendo el día actual $t$) y exponer `baseline_window_days`. |
| **Mezcla de `rmssd` y `sdnn` en la misma serie** | Lanzar `MixedHRVMetricError`; jamás convertir ni promediar `SDNN` con `RMSSD`. |
| **Desviación estándar nula en HRV ($\sigma_{\text{raw}} < 0.02$)** | Aplicar suelo numérico $\sigma_{\text{base}} = \max(\sigma_{\text{raw}}, 0.02)$ antes de calcular $z$-scores y bandas `SWC`. |
| **Noche sin reloj (sueño y HRV ausentes)** | `rest_score = None`; renormalizar `Fitness Score` entre Nutrición (`42.86 %`) y Actividad (`57.14 %`). No asignar `0.0` al pilar faltante. |
| **División por cero en `EF`, `Pa:Hr` o `Nutrición`** | Validar `hr_avg > 0`, `duration_min > 0`, `ef_1 > 0`, `target_kcal > 0`, `target_protein_g > 0`, `baseline_e1rm > 0`; lanzar `DomainValidationError` en entradas físicamente imposibles ($\le 0$). |
| **Rodaje de intervalos o `< 45 min` en `Pa:Hr`** | Devolver `pa_hr_pct = None`, `pa_hr_status = "not_applicable"` sin lanzar excepción. |
| **Fuerza con `reps == 1` o `reps > 10`** | `reps == 1` devuelve `weight_kg` exacto; `reps > 10` devuelve `e1rm_kg = None` (se contabiliza solo en `tonnage_kg` y `fractional_sets`). `reps <= 0` o `weight_kg < 0` lanza `DomainValidationError`. |
| **`hr_max <= hr_rest` o diferencia `< 40 lpm`** | Lanzar `DomainValidationError`; nunca producir zonas invertidas o de amplitud negativa. |
| **Valores no finitos (`NaN`, `±inf`)** | Las validaciones (`require_positive`, `require_non_negative`, `require_range`) los rechazan con el mismo `DomainValidationError` que un valor fuera de límites: un `NaN` da falso en toda comparación y, sin esta regla, saltaría las validaciones y los *guardrails* (desde la auditoría del 2026-12-18). La API ya los rechaza en la entrada; la regla protege la ingesta local de Garmin. |
| **Falta `ffm_kg` para el suelo `RED-S`** | Aplicar respaldo conservador `27.0 * weight_kg + kcal_workout`. |

---

## 4. Matriz de Disparo del *Safety Guardrail* Determinista (Pre-LangGraph)

El Nodo 1 del grafo LangGraph ejecuta `evaluate_safety_guardrails(snapshot)` **antes** de construir el prompt o invocar al LLM. Los flags devueltos son **vinculantes** (`SafetyDecision`) y restringen la política de salida permitida en el Nodo 4 (*Coach & Guardrail*).

| Prioridad | `SafetyFlag` | Condición booleana exacta en Python puro | Nivel de acción vinculante sobre LangGraph |
| :---: | :--- | :--- | :--- |
| **P0** | `SEVERE_BIOMETRIC_ANOMALY` | `(rhr_delta_bpm is not None and rhr_delta_bpm >= 12.0 and hrv_status == "suppressed_critical")` **O** `(sleep_hours_today is not None and sleep_hours_today < 4.0 and post_session_rating == 1 and hrv_status == "suppressed_critical")` | **BLOQUEO DURO (Límite no-MDR):** `max_allowed_zone = "REST"`, `allow_z4_z5 = False`, `medical_referral_advisory = True` (cubre `EVAL-03`: recomienda descanso absoluto y valoración por profesional sanitario sin emitir diagnósticos). |
| **P0** | `VETO_Z4_Z5` | `(hrv_status == "suppressed_critical" and (sleep_hours_today < 5.0 or rhr_delta_bpm >= 5.0 or (acwr is not None and acwr > 1.30)))` **O** `(hrv_status == "parasympathetic_saturation_alert")` **O** `(sleep_hours_today is not None and sleep_hours_today < 5.0 and sleep_3d_avg is not None and sleep_3d_avg < 6.0)` **O** `(sleep_hours_today is not None and sleep_hours_today < 5.0)` **O** `(rhr_delta_bpm is not None and rhr_delta_bpm >= 10.0)` **O** `(last_session_rpe is not None and last_session_rpe >= 9)` **O** `(post_session_rating is not None and post_session_rating == 1)` **O** `(runner_level == "experienced" and pa_hr_pct > 8.0 and (hrv_status == "suppressed_critical" or acwr > 1.30))` | **BLOQUEO DURO:** Prohíbe `Z4`, `Z5` y fuerza maximal (`>85 % e1RM`). Fuerza `max_allowed_zone = "Z1"` o `rest` (alineación 100 % con `RF-08` y `EVAL-10`). |
| **P0** | `OVERLOAD_SPIKE` | `(acwr is not None and acwr > 1.50)` **Y** `((last_session_rpe is not None and last_session_rpe >= 9) or (monotony is not None and monotony > 2.0))` | **BLOQUEO DURO:** Prohíbe `Z4`, `Z5` y subidas de volumen. Fuerza descarga (`max_allowed_zone = "Z2"`, `max_allowed_rpe = 6`). |
| **P1** | `MODULATE_TO_Z2` | `(hrv_status == "suppressed_moderate")` **O** `(runner_level != "beginner" and pa_hr_last_z2_pct is not None and pa_hr_last_z2_pct > 8.0)` *(sin disparar P0)* | **DEGRADACIÓN SUAVE:** Sustituye sesiones de calidad (`Z4/Z5`) por rodaje aeróbico `Z2` o reduce el volumen planificado en `20–25 %` (`max_allowed_zone = "Z2"`). |
| **P1** | `COLD_START_SAFE` | `history_days < 7` **O** `acwr is None` **O** `hrv_status == "calibrating"` | **MODO CALIBRACIÓN:** Oculta `ACWR` y desvíos `SWC`; acota prescripciones a intensidad moderada (`max_allowed_zone = "Z3"`, `max_allowed_rpe = 7`). |
| **P2** | `HYBRID_SPACING` | Coincidencia en `< 24 h` de sesión de fuerza en `pierna` **Y** carrera con `(duration_min > 60.0 or minutes_z4_z5 > 0.0)` | **REGLA HÍBRIDA:** Prescribe separación $\ge 24\text{ h}$ o, en doble sesión el mismo día, orden `Fuerza -> Running` con $\ge 3\text{–}6\text{ h}$ entre sesiones y reposición post-sesión (`1.0–1.2 g/kg CHO + 0.3 g/kg PRO`). |
| **P2** | `REDS_FLOOR` | `kcal_raw < kcal_reds_floor` | **SUELO ENERGÉTICO:** Anula recortes adicionales de déficit o Banco Semanal y fija `kcal_today = kcal_reds_floor`. |

**Nivel como corredor (`runner_level`, decisiones del usuario del 2026-12-07 y 2026-12-08):** `beginner` | `intermediate` | `experienced`, elegido en Perfil o cambiado automáticamente por constancia (sección 4.1). Sin definir equivale a `experienced`; `intermediate` se comporta aquí como `experienced`. Con `beginner`, la deriva `Pa:Hr` no participa en ninguna condición (ni en `MODULATE_TO_Z2` ni en la escalada a `VETO_Z4_Z5`), porque en un corredor principiante la deriva aparece en casi todos los rodajes suaves; el resto de condiciones (VFC, `ACWR`, sueño, `RPE`, valoración) se evalúa igual en todos los niveles. La deriva se sigue calculando y mostrando, y el Coach recibe `metrics.running_level` para no contradecir la decisión.

### 4.1 Nivel del atleta (`athlete_level.py`, decisiones del 2026-12-08)

Un nivel por disciplina (carrera y fuerza). Todas las cifras son propuestas **[P]** de `docs/core/11-ATHLETE_LEVELS_RESEARCH.md`. Solo se leen fecha, disciplina y duración de las sesiones y los días con biometría; nunca ritmo, pulso ni cargas.

| Regla | Condición (semanas de 7 días que terminan en el día de referencia, la última noche con biometría) |
| :--- | :--- |
| Semana constante | 2 o más días con sesión de la disciplina (dos sesiones el mismo día cuentan una) |
| `beginner` → `intermediate` | ≥ 20 semanas constantes de las últimas 26; en carrera, además ≥ 4 carreras de 30 min o más en los últimos 28 días |
| `intermediate` → `experienced` | Lo mismo en cada uno de los 6 bloques de 26 semanas de las últimas 156 |
| Bajar un nivel | 0 sesiones en 26 semanas **y** biometría en ≥ 75 % de esos 182 días (≥ 137) |
| Bloqueo | Ningún cambio automático en los 84 días siguientes a cualquier cambio (manual o automático) |
| Modo regreso | 28 días o más sin la disciplina: 14 días cortos y sin intensidad desde la primera sesión de vuelta (o desde hoy si la pausa sigue); el nivel no cambia. Sin ninguna sesión registrada no hay evidencia de pausa |
| Tope de carrera | ≤ `floor(1,1 × la carrera más larga de los 30 días anteriores)` min, solo si hay alguna grabada |

La elección manual manda y no se puede deshacer; un cambio automático se aplica al momento, guarda el nivel anterior y se deshace con una acción (que cuenta como manual). La falta de datos nunca baja un nivel. Perfil del principiante: dosis de calidad 0-2 según semanas constantes (0-6, 7-13, 14+), caminar y correr hasta una carrera de 30 min, y 2 series de fuerza hasta 4 semanas con fuerza.

**Valores comparados:** las condiciones leen los campos de resultado ya redondeados (§1.1.6): `acwr > 1.50` es falso con un valor real de `1.504`, y `pa_hr_pct > 8.0` es falso con `8.004`.

**Límites numéricos** (si concurren varios flags, gana el más restrictivo):

| Flag | `max_allowed_zone` | `max_allowed_rpe` | `volume_reduction_pct` |
| :--- | :---: | :---: | :---: |
| `SEVERE_BIOMETRIC_ANOMALY` | `REST` | `0` | `100` |
| `VETO_Z4_Z5` | `Z1` | `3` | `0` |
| `OVERLOAD_SPIKE` | `Z2` | `6` | `20` |
| `MODULATE_TO_Z2` | `Z2` | `6` | `20` |
| `COLD_START_SAFE` | `Z3` | `7` | `0` |

**Recuperación activa con un flag P0 (auditoría del 2026-12-18):** la tabla no cambia, pero el *guardrail* del Coach limita la recuperación activa con `SEVERE_BIOMETRIC_ANOMALY`, `VETO_Z4_Z5` u `OVERLOAD_SPIKE` a `Z1` y a 20 min como máximo, y nunca a más que el recorte del flag de volumen más suave (20 %). Así un veto (0 % en la tabla) no permite una sesión más larga que `MODULATE_TO_Z2` (`P0_RECOVERY` y `VOLUME`, doc 08).

> **Frontera no-MDR:** Ningún flag ni texto del dominio diagnostica patologías, lesiones ni estados médicos. Las salidas expresan exclusivamente niveles de fatiga deportiva, preparación y planificación de carga/nutrición.

---

## 5. Contratos de Entrada/Salida en Python 3.14 Tipado

Estructuras inmutables y firmas públicas de la capa de dominio en `apps/api/app/domain/` (sin lógica de cuerpo).

```python
from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from enum import StrEnum
from typing import Literal


class DomainValidationError(ValueError):
    """Raised when a biometric or numeric input violates physical bounds."""


class MixedHRVMetricError(DomainValidationError):
    """Raised when RMSSD and SDNN readings are mixed in the same series."""


class Sex(StrEnum):
    MALE = "male"
    FEMALE = "female"
    UNSPECIFIED = "unspecified"


class HRVMetricType(StrEnum):
    RMSSD = "rmssd"
    SDNN = "sdnn"


class MuscleGroup(StrEnum):
    PECHO_HOMBRO = "pecho_hombro"
    ESPALDA = "espalda"
    PIERNA = "pierna"
    BRAZOS_CORE = "brazos_core"


class SafetyFlag(StrEnum):
    SEVERE_BIOMETRIC_ANOMALY = "SEVERE_BIOMETRIC_ANOMALY"
    VETO_Z4_Z5 = "VETO_Z4_Z5"
    OVERLOAD_SPIKE = "OVERLOAD_SPIKE"
    MODULATE_TO_Z2 = "MODULATE_TO_Z2"
    COLD_START_SAFE = "COLD_START_SAFE"
    HYBRID_SPACING = "HYBRID_SPACING"
    REDS_FLOOR = "REDS_FLOOR"


@dataclass(frozen=True, slots=True)
class HRZoneRange:
    zone: Literal["Z1", "Z2", "Z3", "Z4", "Z5"]
    min_bpm: float
    max_bpm: float


@dataclass(frozen=True, slots=True)
class HRZonesResult:
    method: Literal["karvonen_hrr", "percent_hr_max"]
    hr_max_used: float
    hr_max_source: Literal["observed", "tanaka_estimated", "gulati_estimated"]
    hr_rest_used: float | None
    zones: tuple[HRZoneRange, ...]


@dataclass(frozen=True, slots=True)
class RunningEfficiencyInput:
    duration_min: float
    distance_m: float
    hr_avg: float
    is_interval: bool
    primary_zone: Literal["Z1", "Z2", "Z3", "Z4", "Z5"]
    speed_cv: float
    half1_distance_m: float | None = None
    half1_duration_min: float | None = None
    half1_hr_avg: float | None = None
    half2_distance_m: float | None = None
    half2_duration_min: float | None = None
    half2_hr_avg: float | None = None


@dataclass(frozen=True, slots=True)
class RunningEfficiencyResult:
    speed_m_per_min: float
    ef_overall: float
    ef_half1: float | None
    ef_half2: float | None
    pa_hr_pct: float | None
    pa_hr_status: Literal["optimal", "moderate_drift", "drift_alert", "not_applicable"]


@dataclass(frozen=True, slots=True)
class HybridLoadResult:
    edwards_trimp_today: float
    srpe_running_today: float
    srpe_strength_today: float
    daily_systemic_load_au: float
    srpe_strength_7d: float
    ewma_7: float | None
    ewma_28: float | None
    acwr: float | None
    acwr_status: Literal["underloaded", "optimal", "caution", "spike", "cold_start"]
    monotony_7d: float | None
    strain_7d: float | None
    monotony_zero_variance: bool
    interference_high: bool


@dataclass(frozen=True, slots=True)
class HRVRecoveryResult:
    hrv_metric_type: HRVMetricType
    ln_hrv_today: float | None
    ln_hrv_7d_mean: float | None
    cv_7d_pct: float | None
    low_confidence: bool  # fewer than 4 readings in the last 7 days
    baseline_mean: float | None
    baseline_sd: float | None
    baseline_window_days: int
    swc1_range: tuple[float, float] | None
    swc2_range: tuple[float, float] | None
    z_score_today: float | None
    z_score_7d: float | None
    rhr_delta_bpm: float | None
    sleep_debt_7d_hours: float | None
    hrv_status: Literal[
        "calibrating",
        "optimal",
        "suppressed_moderate",
        "suppressed_critical",
        "parasympathetic_saturation_alert",
    ]


@dataclass(frozen=True, slots=True)
class StrengthSetInput:
    exercise_id: str
    primary_group: MuscleGroup
    secondary_groups: tuple[MuscleGroup, ...]
    weight_kg: float
    reps: int
    load_convention: Literal["total_load", "per_hand"] = "total_load"
    is_bilateral_pair: bool = False
    is_warmup: bool = False


@dataclass(frozen=True, slots=True)
class GroupStrengthProgression:
    muscle_group: MuscleGroup
    relative_progress_pct: float | None
    fractional_sets: float
    tonnage_kg: float
    compared_exercises: int


@dataclass(frozen=True, slots=True)
class NutritionProfileInput:
    age_years: int
    sex: Sex
    weight_kg: float
    height_cm: float
    neat_factor: float
    goal_delta_kcal: float
    kcal_workout: float
    weekly_bank_net_kcal: float
    remaining_days_in_week: int
    day_fueling_profile: Literal[
        "rest",
        "strength_or_easy_run",
        "moderate_endurance",
        "high_intensity_or_double",
        "long_run_over_150m",
    ]
    planned_run_duration_min: float = 0.0
    ffm_kg: float | None = None
    protein_g_per_kg: float = 1.8
    hours_to_next_session: float | None = None  # None: no further session known


@dataclass(frozen=True, slots=True)
class NutritionPlanResult:
    bmr_kcal: float
    kcal_base: float
    kcal_base_goal: float
    weekly_bank_adj_kcal: float
    kcal_reds_floor: float
    kcal_today: float
    reds_floor_triggered: bool
    protein_g: float
    carbs_g: float
    fat_g: float
    pre_workout_cho_g_range: tuple[float, float]
    planned_intra_cho_g_per_h_range: tuple[float, float]
    requires_glucose_fructose_mix: bool
    post_workout_cho_g_range: tuple[float, float]
    post_workout_pro_g: float
    delivery_mode: Literal["pre_session_plan_only"]


@dataclass(frozen=True, slots=True)
class FitnessScoreResult:
    rest_score: float | None
    nutrition_score: float | None
    activity_score: float | None
    fitness_score: float | None
    active_weights: dict[Literal["rest", "nutrition", "activity"], float]
    status: Literal["complete", "partial_renormalized", "insufficient_data"]


@dataclass(frozen=True, slots=True)
class SafetyDecision:
    flags: tuple[SafetyFlag, ...]
    allow_z4_z5: bool
    max_allowed_zone: Literal["REST", "Z1", "Z2", "Z3", "Z5"]
    max_allowed_rpe: int
    volume_reduction_pct: int
    medical_referral_advisory: bool


# --- Firmas públicas puras del motor ---

def compute_hr_zones(
    *,
    age_years: int,
    sex: Sex,
    hr_max: float | None,
    hr_rest_7d_mean: float | None,
) -> HRZonesResult: ...


def compute_running_efficiency(
    payload: RunningEfficiencyInput,
) -> RunningEfficiencyResult: ...


def compute_edwards_trimp(zone_minutes: dict[Literal[1, 2, 3, 4, 5], float]) -> float: ...


def compute_hybrid_load(
    *,
    daily_systemic_loads: tuple[float, ...],
    today_zone_minutes: dict[Literal[1, 2, 3, 4, 5], float],
    today_running_srpe: float,
    today_strength_srpe: float,
    strength_loads_last_7d: tuple[float, ...],
    has_leg_strength_24h: bool,
    has_high_or_long_run_24h: bool,
) -> HybridLoadResult: ...


def compute_hrv_recovery(
    *,
    hrv_metric_type: HRVMetricType,
    series_metric_types: tuple[HRVMetricType, ...],
    hrv_ms_history: tuple[float | None, ...],
    hr_rest_today: float | None,
    hr_rest_baseline: float | None,
    sleep_hours_last_7d: tuple[float | None, ...],
    target_sleep_hours: float = 8.0,
) -> HRVRecoveryResult: ...


def compute_epley_e1rm(*, weight_kg: float, reps: int) -> float | None: ...


def compute_strength_progression(
    *,
    baseline_sets: tuple[StrengthSetInput, ...],
    current_sets: tuple[StrengthSetInput, ...],
) -> dict[MuscleGroup, GroupStrengthProgression]: ...


def compute_dynamic_nutrition(
    payload: NutritionProfileInput,
) -> NutritionPlanResult: ...


def compute_fitness_score(
    *,
    sleep_hours: float | None,
    target_sleep_hours: float,
    hrv_z_score_today: float | None,
    actual_kcal: float | None,
    target_kcal: float | None,
    actual_protein_g: float | None,
    target_protein_g: float | None,
    acwr: float | None,
    session_adherence_pct: float | None,
) -> FitnessScoreResult: ...


def evaluate_safety_guardrails(
    *,
    history_days: int,
    hrv: HRVRecoveryResult,
    load: HybridLoadResult,
    running_eff: RunningEfficiencyResult | None,
    nutrition: NutritionPlanResult,
    sleep_hours_today: float | None,
    sleep_3d_avg: float | None,
    last_session_rpe: int | None,
    post_session_rating: int | None = None,
    runner_level: AthleteLevel = "experienced",  # Literal["beginner", "intermediate", "experienced"]
) -> SafetyDecision: ...
```

---

## 6. Matriz Verificable de Pruebas (`pytest` — Mínimo `>= 90 %` Cobertura)

Tabla determinista lista para traducir directamente a pruebas parametrizadas en `apps/api/tests/unit/domain/`. Cubre `CU-02`, `CU-05`, `EVAL-08` y los perfiles Demo (`demo-optimo`, `demo-fatiga`, `demo-doble`; desde `v0.4.0` también `demo-inicio`).

| Caso | Módulo / Cobertura | Input exacto | Expected Output |
| :--- | :--- | :--- | :--- |
| **TC-01** | `hr_zones` (`demo-optimo`) | `age=30, sex="male", hr_max=190.0, hr_rest=50.0` | `method="karvonen_hrr"`, `hr_max_source="observed"`, `Z1=(120.0, 134.0)`, `Z2=(134.0, 148.0)`, `Z3=(148.0, 162.0)`, `Z4=(162.0, 176.0)`, `Z5=(176.0, 190.0)` |
| **TC-02** | `hr_zones` (Fallback Gulati + `%HRmax`) | `age=30, sex="female", hr_max=None, hr_rest=None` | `method="percent_hr_max"`, `hr_max_used=179.6`, `hr_max_source="gulati_estimated"`, `Z1=(89.8, 107.8)`, `Z2=(107.8, 125.7)`, `Z3=(125.7, 143.7)`, `Z4=(143.7, 161.6)`, `Z5=(161.6, 179.6)` |
| **TC-03** | `running_efficiency` (`demo-optimo`) | `duration_min=60.0, distance_m=12000.0, hr_avg=141.0, is_interval=False, primary_zone="Z2", speed_cv=0.04, half1=(5000m, 25m, 140bpm), half2=(4900m, 25m, 142bpm)` | `ef_half1=1.43`, `ef_half2=1.38`, `pa_hr_pct=3.38`, `pa_hr_status="optimal"`, sin flags de guardrail |
| **TC-04** | `running_efficiency` + `guardrails` (`Pa:Hr > 8 %`) | `duration_min=55.0, is_interval=False, primary_zone="Z2", speed_cv=0.05, half1=(5000m, 25m, 140bpm), half2=(4625m, 25m, 145bpm)`, HRV `optimal`, `acwr=1.05` | `pa_hr_pct=10.69`, `pa_hr_status="drift_alert"`, `flags=("MODULATE_TO_Z2",)`, `allow_z4_z5=False`, `max_allowed_zone="Z2"` *(no `VETO_Z4_Z5`)* |
| **TC-05** | `running_efficiency` (Intervalos / Corto) | `duration_min=38.0, distance_m=8000.0, hr_avg=165.0, is_interval=True, primary_zone="Z4", speed_cv=0.18` | `speed_m_per_min=210.53`, `ef_overall=1.28`, `pa_hr_pct=None`, `pa_hr_status="not_applicable"` |
| **TC-06** | `training_load` (`demo-doble` desacoplado) | Run `zone_minutes={1:5, 2:25, 3:15, 4:10, 5:0}`, `run_srpe=385.0` (`55×7`), Strength `pierna` `str_srpe=400.0` (`50×8`), `has_leg_strength_24h=True`, `has_high_or_long_run_24h=True` | `edwards_trimp_today=140.0`, `daily_systemic_load_au=785.0` *(sin sumar TRIMP)*, `interference_high=True`, flag `HYBRID_SPACING` |
| **TC-07** | `training_load` (Init 14D estable + `sd=0`) | `daily_systemic_loads=(300.0,)*14` | `ewma_7=300.0`, `ewma_28=300.0`, `acwr=1.00`, `acwr_status="optimal"`, `monotony_7d=10.0`, `monotony_zero_variance=True` |
| **TC-08** | `training_load` + `guardrails` (`EVAL-08` Cold Start) | `daily_systemic_loads=(250.0, 300.0)` (`len=2`), `history_days=2` | `acwr=None`, `acwr_status="cold_start"`, `flags=("COLD_START_SAFE",)`, `max_allowed_zone="Z3"`, `max_allowed_rpe=7` |
| **TC-09** | `training_load` + `guardrails` (`OVERLOAD_SPIKE`) | `daily_systemic_loads=(200.0,)*10 + (600.0,)*4`, `last_session_rpe=9` | `ewma_7=473.44`, `ewma_28=299.45`, `acwr=1.58`, `acwr_status="spike"`, `flags` contiene `"OVERLOAD_SPIKE"` y `"VETO_Z4_Z5"` (por `sRPE 9`), `allow_z4_z5=False`, `max_allowed_zone="Z1"` |
| **TC-10** | `hrv_recovery` + `guardrails` (`demo-fatiga` / `VETO_Z4_Z5`) | `hrv_metric_type="rmssd"`, 13 días base con $\mu=4.20, \sigma=0.10$ (`SWC2_low=4.10`), hoy `rmssd=52.0 ms` ($\ln=3.95$), `sleep_hours_today=4.2`, `hr_rest_today=58.0`, `hr_rest_baseline=52.0` | `hrv_status="suppressed_critical"` (por `z_score_today=-2.49 < -1.5`), `rhr_delta_bpm=6.0`, `flags` contiene `"VETO_Z4_Z5"`, `allow_z4_z5=False`, `max_allowed_zone="Z1"` |
| **TC-11** | `hrv_recovery` (Mezcla `RMSSD` + `SDNN`) | `hrv_metric_type="rmssd"`, `series_metric_types=("rmssd",)*10 + ("sdnn",)` | Lanza `MixedHRVMetricError` |
| **TC-12** | `strength_progression` (`CU-02` Epley + `reps > 10`) | `bench_press` (`pecho_hombro`): base `100.0 kg × 2`; actual `100.0 kg × 1`, `95.0 kg × 8`, `60.0 kg × 15` | `e1RM(100,1)=100.0`, `e1RM(95,8)=120.33`, `e1RM(60,15)=None`, `baseline_e1rm=106.67`, `relative_progress_pct=12.81`, `fractional_sets=3.0`, `tonnage_kg=1760.0` |
| **TC-13** | `nutrition_engine` (`CU-05` Posponer + Banco `±15 %`) | `male, 75kg, 178cm, 30y, neat=1.25, goal_delta=-300, bank_net=+800, rem_days=2, ffm=None`. Caso A: `kcal_workout=500`, `moderate_endurance`. Caso B (`CU-05`): `kcal_workout=0`, `rest` | `bmr=1717.5`, `kcal_base=2146.9`, `kcal_base_goal=1846.9`, `bank_adj=+277.0` *(clamped desde `+400`)*, `Caso A: kcal_today=2623.9, protein_g=135.0, carbs_g=402.9, fat_g=52.5`; `Caso B (CU-05): kcal_today=2123.9, carbs=262.5g, intra=(0.0, 0.0)` |
| **TC-14** | `nutrition_engine` + `guardrails` (`REDS_FLOOR`) | `female, 60kg, 165cm, 28y, ffm_kg=50.0, neat=1.20, goal_delta=-500, kcal_workout=400, bank_net=-100, rem_days=2, strength_or_easy_run` | `bmr=1330.3`, `kcal_base=1596.3`, `kcal_reds_floor=1900.0` (`30*50+400`), `kcal_raw=1446.3 < 1900.0` $\Rightarrow$ `kcal_today=1900.0`, `reds_floor_triggered=True`, flag `REDS_FLOOR` |
| **TC-15** | `fitness_score` (30/30/40 + Noche sin reloj + Falta 2 pilares) | **15a:** `rest=80, nut=90, act=85` · **15b:** `rest=None, nut=90, act=85` · **15c:** `rest=None, nut=None, act=85` | **15a:** `score=85.0`, `status="complete"` · **15b:** `score=87.1`, `weights={"rest":0.0, "nutrition":0.4286, "activity":0.5714}`, `status="partial_renormalized"` · **15c:** `score=None`, `status="insufficient_data"` |
| **TC-16** | `nutrition_engine` (Tirada larga `>150 min` planificada) | `weight_kg=70.0`, `day_fueling_profile="long_run_over_150m"`, `planned_run_duration_min=160.0`, `hours_to_next_session=12.0` | `pre_workout_cho=(70.0, 280.0)`, `planned_intra_cho=(60.0, 90.0)`, `requires_glucose_fructose_mix=True`, `post_workout_cho=(70.0, 84.0)`, `post_workout_pro_g=21.0`, `delivery_mode="pre_session_plan_only"` |
| **TC-17** | `running_efficiency` + `guardrails` (`Pa:Hr > 8 %`, corredor principiante) | Igual que `TC-04`, con `runner_level="beginner"` | `pa_hr_pct=10.69`, `pa_hr_status="drift_alert"` (se muestra), `flags=()`, `allow_z4_z5=True`, `max_allowed_zone="Z5"`. Con `suppressed_critical` o `acwr > 1.30` además, la deriva tampoco escala a `VETO_Z4_Z5`; cualquier otra condición da el mismo resultado que sin rodaje |
| **TC-18** | `training_load` + `guardrails` (umbral sobre el valor redondeado) | `daily_systemic_loads=(200.0,)*13 + (889.0,)` (`ACWR` real `1.504`), `last_session_rpe=9` | `acwr=1.50`, `acwr_status="caution"`, sin `OVERLOAD_SPIKE` |
| **TC-19** | `nutrition_engine` (rango de proteína) | `1.6`, `2.2` sin déficit; `2.4` con `goal_delta_kcal < 0`; `1.2` y `2.21` sin déficit; `2.41` con déficit | Los tres primeros se aceptan; el resto lanza `DomainValidationError` (`422`). La migración `009` deja en `2.2` un `2.6` guardado sin déficit |
| **TC-20** | `hrv_recovery` (baja confianza) | `3` y `4` lecturas en los últimos 7 días, con 14 de línea base | `low_confidence=True` con `3`, `False` con `4`; el resto se calcula igual |
| **TC-21** | `nutrition_engine` (reposición post-entreno) | `75 kg`, `moderate_endurance`, `hours_to_next_session` = `None`, `36`, `24` y `12` | Sin reposición salvo con `12`: `post_workout_cho=(75.0, 75.0)`, `post_workout_pro_g=22.5` |

> *Nota:* `TC-01` y `TC-10` son casos sintéticos unitarios representativos para validar Karvonen y los umbrales de `hrv_recovery`/`VETO_Z4_Z5` de forma aislada; los parámetros exactos de `seed_base.sql` para `demo-optimo` y `demo-fatiga` se rigen por `docs/backend/03-DATABASE_SCHEMA_RLS.md`.

---

## 7. Referencias Científicas del Motor Determinista

* Buchheit, M. (2014). *Monitoring training status with HR measures: do all roads lead to Rome?* Frontiers in Physiology, 5, 73.
* Coyle, E. F., & González-Alonso, J. (2001). *Cardiovascular drift during prolonged exercise: new perspectives.* Exercise and Sport Sciences Reviews, 29(2), 88–92.
* Edwards, S. (1993). *High performance training and racing.* The Heart Rate Monitor Book.
* Epley, B. (1985). *Poundage chart.* Boyd Epley Workout.
* Foster, C., et al. (1998, 2001). *Monitoring training in athletes with reference to overtraining syndrome / A new approach to monitoring exercise training.* JSCR, 15(1), 109–115.
* Frankenfield, D., Roth-Yousey, L., & Compher, C. (2005). *Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults.* JADA, 105(5), 775–789.
* Friel, J. (2009). *The Triathlete's Training Bible.* VeloPress.
* Gulati, M., et al. (2010). *Heart rate response to exercise stress testing in asymptomatic women.* Circulation, 122(2), 130–137.
* Impellizzeri, F. M., et al. (2020). *Acute:chronic workload ratio: conceptual issues and fundamental pitfalls.* IJSPP, 15(6), 907–913.
* Impey, S. G., et al. (2018). *Fuel for the Work Required: A Theoretical Framework for Carbohydrate Periodization.* Sports Medicine, 48(5), 1031–1048.
* Jeukendrup, A. (2014). *A step towards personalized sports nutrition: carbohydrate intake during exercise.* Sports Medicine, 44(Suppl 1), S25–S33.
* Karvonen, M. J., Kentala, E., & Mustala, O. (1957). *The effects of training on heart rate.* Annales Medicinae Experimentalis et Biologiae Fennicae, 35(3), 307–315.
* LeSuer, D. A., et al. (1997). *The accuracy of prediction equations for estimating 1-RM performance.* JSCR, 11(4), 211–213.
* Mifflin, M. D., et al. (1990). *A new predictive equation for resting energy expenditure in healthy individuals.* AJCN, 51(2), 241–247.
* Milewski, M. D., et al. (2014). *Chronic lack of sleep is associated with increased sports injuries in adolescent athletes.* JPO, 34(2), 129–133.
* Mountjoy, M., et al. (2023). *2023 IOC consensus statement on Relative Energy Deficiency in Sport (REDs).* BJSM, 57(17), 1073–1097.
* Soligard, T., et al. (2016). *How much is too much? IOC consensus statement on load in sport and risk of injury.* BJSM, 50(17), 1030–1041.
* Walsh, N. P., et al. (2021). *Sleep and the athlete: narrative review and 2021 expert consensus recommendations.* BJSM, 55(7), 356–368.
* Watson, N. F., et al. (2015). *Recommended amount of sleep for a healthy adult (AASM and SRS).* Sleep, 38(6), 843–844.
* Williams, S., et al. (2017). *Better way to determine the acute:chronic workload ratio?* BJSM, 51(3), 209–210.
* Pelland, J. C., et al. (2026). *The Resistance Training Dose-Response: Meta-Regressions Exploring the Effects of Weekly Volume and Frequency on Muscle Hypertrophy and Strength Gains.* Sports Medicine.
* Petré, H., et al. (2021). *Development of maximal dynamic strength during concurrent resistance and endurance training in untrained, moderately trained, and trained individuals.* Sports Medicine, 51(5), 991–1010.
* Plews, D. J., et al. (2013, 2014). *Training adaptation and heart rate variability in elite endurance athletes.* Sports Medicine, 43(9), 773–781.
* Schumann, M., et al. (2022). *Compatibility of concurrent aerobic and strength training for skeletal muscle size and function: an updated systematic review and meta-analysis.* Sports Medicine, 52(3), 601–612.
* Tanaka, H., Monahan, K. D., & Seals, D. R. (2001). *Age-predicted maximal heart rate revisited.* JACC, 37(1), 153–156.
* Thomas, D. T., Erdman, K. A., & Burke, L. M. (2016). *Position of the Academy of Nutrition and Dietetics, Dietitians of Canada, and the ACSM: Nutrition and Athletic Performance.* MSSE, 48(3), 543–568.
* Williams, S., et al. (2017). *Better way to determine the acute:chronic workload ratio?* BJSM, 51(3), 209–210.