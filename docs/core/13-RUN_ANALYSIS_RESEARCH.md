# 13 · Análisis de carrera: detección de intervalos y ritmo ajustado por pendiente

**Estado:** Borrador (propuesta). Solo está implementado el nivel 1 de §3.2 (vueltas); el resto, ni implementado ni aprobado · **Fecha:** 2026-12-08  
`02-DOMAIN_MATH_ENGINE.md` no define ninguna de las dos cosas y sigue siendo la fuente de verdad.

**Marcas:** **[E]** evidencia (lo dice una fuente de §5 o el código del repositorio) · **[C]** convención (práctica habitual sin validación propia) · **[P]** propuesta de este documento, sin calibrar.

## 1. Datos que la app ya tiene

| Dato | Dónde | Observación |
| :--- | :--- | :--- |
| Muestras con `timer_s` (sin pausas), distancia, GPS, FC, velocidad, cadencia, altitud y potencia | `workouts.run_detail.series` | **[E]** Como máximo 600 puntos equiespaciados: en 2 h quedan ~12 s entre puntos. Las muestras completas solo existen en memoria durante la sincronización. |
| Parciales por km (distancia, duración, FC media) y totales (desnivel ±, cadencia, potencia) | `run_detail.splits`, `.totals` | **[E]** El parcial no guarda altitud. |
| `speed_cv`, `primary_zone`, `zone_minutes`, `half_splits` | columnas de `workouts` | **[E]** Definidos en doc 02 §2.2. |
| `is_interval` | columna de `workouts` | **[E]** La sincronización Garmin la calcula solo con las vueltas del FIT (§3.2, nivel 1; contrato en doc 05). |
| Vueltas (`lap`) y pasos de entrenamiento (`workout_step`) del FIT | no se guardan | **[E]** `app/garmin/fit.py` lee `record`, `event`, `session` y la `intensity` de cada `lap`; `workout_step` no. |

**[E]** Consecuencia: una sesión de series sin vueltas de recuperación sigue sin contar como `interval_run` en el plan (`recorded_session_kind`); `Pa:Hr` suele descartarla de todos modos por `speed_cv >= 0.10`.

## 2. Métodos publicados

### 2.1 Ritmo ajustado por pendiente (GAP)

* **[E]** Minetti et al. (2002) [1]: 10 corredores en cinta, pendientes de −0,45 a +0,45. Coste de correr en llano 3,40 ± 0,24 J·kg⁻¹·m⁻¹, independiente de la velocidad; 18,93 a +0,45; 1,73 a −0,20 (el menor valor del resumen); 3,92 a −0,45.
* **[E]** Polinomio atribuido a ese estudio, con `i` como fracción [2]: `C(i) = 155,4i⁵ − 30,4i⁴ − 43,3i³ + 46,3i² + 19,5i + 3,6`; factor de ajuste `f(i) = C(i)/C(0)`. Solo lo he visto en esa fuente secundaria (el texto completo de [1] no se pudo abrir). Su término constante (3,6) no coincide con el llano medido (3,40).
* **[E]** Strava no publica su fórmula; indica que el ajuste en bajada alcanza su máximo hacia −10 % y que el GAP no considera la dificultad técnica del terreno [3]. Su modelo se rehízo con datos de FC de muchos atletas y da ajustes en bajada distintos a los de Minetti (según [2]).

### 2.2 Detección de intervalos

* **[E]** Garmin FIT: al ejecutar un entrenamiento, el reloj suele grabar una vuelta por paso completado, con el índice del paso [4]; cada paso puede llevar `intensity` (`active`, `rest`, `warmup`, `cooldown`, `recovery`, `interval`, `other`), campo opcional [5].
* **[E]** Intervals.icu usa las vueltas si se le pide y, si no, un algoritmo propio sin umbrales publicados [7][8].
* **[E]** Athletica suaviza la señal de potencia y aplica detección de puntos de cambio; no publica parámetros, y ritmo/carrera figuraba en fase alfa [6].
* **[E]** El método de Otsu (1979) separa una distribución en dos clases maximizando la varianza entre ellas; se creó para imágenes [9]. **[P]** Usarlo sobre velocidades es idea de este documento.
* No he encontrado ningún método publicado y validado para detectar intervalos de carrera a partir del ritmo.

## 3. Propuesta determinista

Función pura en `app/domain/`, sin FC: la FC responde con retraso a los cambios de ritmo (**[C]**, criterio ya usado en doc 02 §2.2).

### 3.1 GAP

1. **[P]** Entrada: `(timer_s, distance_m, altitude_m)`. Tramos consecutivos de 100 m, interpolando tiempo y altitud en los límites; un resto final < 50 m se une al tramo anterior.
2. **[P]** Pendiente `i = Δaltitud / longitud`, recortada a **[−0,10 ; +0,30]**. El suelo de −10 % sigue la observación de [3] y evita creer a Minetti en bajadas fuertes, donde la cinta no refleja cómo se baja en la calle.
3. **[P]** Distancia equivalente en llano `D = Σ longitud · f(i)`; `GAP (s/km) = duración / D · 1000`, redondeo `round_half_up` a 1 decimal.
4. **[P]** Sin resultado (`None`) si falta altitud en algún límite o hay menos de 200 m.
5. **[P]** Solo informativo (detalle de carrera y parciales). No entra en `EF`, `Pa:Hr`, carga ni guardrails.
6. **[P]** Puede calcularse al leer, sobre `run_detail.series`: sin migración ni resincronización.

| Case | Input | Expected |
| :--- | :--- | :--- |
| GAP-01 llano | 1000 m a `i = 0`, 300 s | `D = 1000,0`; GAP `300,0` |
| GAP-02 subida | 1000 m a `i = +0,05`, 360 s | `f = 1,3014`; `D = 1301,4`; GAP `276,6` |
| GAP-03 bajada | 1000 m a `i = −0,10`, 270 s | `f = 0,5977`; `D = 597,7`; GAP `451,7` |
| GAP-04 recorte | igual con `i = −0,20` | igual que GAP-03 |
| GAP-05 subida y bajada | 500 m a +0,05 y 500 m a −0,05, 300 s | `D = 1032,1`; GAP `290,7` (el desnivel no se compensa) |
| GAP-06 sin altitud | muestras con `altitude_m = null` | `None` |

### 3.2 Intervalos (`is_interval`)

**Nivel 1, vueltas (preferente; implementado).** Si el FIT trae pasos con `intensity`: `true` cuando hay ≥ 3 vueltas `active` o `interval` separadas por vueltas `rest` o `recovery`. Si las vueltas no tienen intensidad (autolap por km, botón manual), se pasa al nivel 2.

**Nivel 2, velocidad. [P]**

1. Velocidad media en bloques de 10 s de `timer_s` (a partir de la distancia). Con altitud completa, usar la distancia equivalente de §3.1 para no confundir cuestas con series.
2. Umbral de Otsu sobre esos bloques; si todos son iguales, `false`.
3. Exigir `media rápida / media lenta ≥ 1,20`.
4. Contar rachas por encima del umbral de **30 a 600 s**. `true` si hay **≥ 3**.

Se calcularía al sincronizar, con las muestras completas, y rellenaría la columna `is_interval` ya existente.

| Case | Input (segundos @ m/s) | Expected |
| :--- | :--- | :--- |
| INT-01 series 6×2 min | 600@2,8 · 6×(120@4,2 + 90@2,2) · 300@2,6 | `true` (6 rachas, razón 1,66) |
| INT-02 rodaje estable | 600@2,7 · 20×(60@3,0 + 60@3,1) | `false` (razón 1,13) |
| INT-03 calentamiento + tempo | 900@2,6 · 1200@3,6 · 600@2,5 | `false` (una racha de 1200 s) |
| INT-04 rectas cortas | 1800@2,8 · 6×(20@4,5 + 60@2,5) | `false` (rachas < 30 s) |
| INT-05 solo dos repeticiones | 600@2,8 · 2×(240@4,0 + 180@2,2) · 300@2,6 | `false` |
| INT-06 correr y caminar | 300@1,5 · 8×(60@2,6 + 90@1,5) | `true` (es estructura de intervalos) |
| INT-07 vueltas con intensidad | 4×(`active` + `recovery`) | `true` por nivel 1, aunque la velocidad apenas varíe |

## 4. Límites

* **Altitud.** 1 m de error en un tramo de 100 m es 1 punto de pendiente, un cambio de ~5 % en `f` (cálculo sobre el polinomio). No he podido abrir ningún estudio de precisión de altitud en relojes de carrera; el consultado es de mapas de pendiente con datos ciclistas, que suaviza y combina muchas trazas [10].
* **Minetti** midió en cinta a 10 corredores: no cubre terreno técnico, viento, fatiga, calor ni caminar en cuestas (tiene otra curva).
* **El GAP en bajada es llamativo:** 4:30/km al −10 % equivale a 7:32/km en llano. La app debe presentarlo como estimación.
* **Intervalos:** los umbrales (1,20; 30–600 s; 3 repeticiones; 100 m) no están calibrados con ninguna sesión real. Se pierden las series de más de 10 min o de menos de 30 s; semáforos sin pausar el reloj o fartlek suaves pueden dar falsos positivos o negativos.
* La serie guardada (≤ 600 puntos) y la Demo (una muestra cada 30 s) son más gruesas que el reloj.

## 5. Fuentes (abiertas el 2026-12-08)

1. [Minetti et al. 2002, J Appl Physiol 93(3):1039–1046, resumen](https://archive-ouverte.unige.ch/unige:10359)
2. [A. Schroeder, ingeniería inversa del GAP de Strava](https://aaron-schroeder.github.io/reverse-engineering/grade-adjusted-pace.html)
3. [Strava, qué es el GAP](https://support.strava.com/en-us/articles/15402117-what-is-grade-adjusted-pace-gap-on-strava)
4. [Garmin FIT, fichero de actividad](https://developer.garmin.com/fit/articles/file-types/activity.html)
5. [Garmin FIT, fichero de entrenamiento](https://developer.garmin.com/fit/articles/file-types/workout.html)
6. [Athletica, Interval IQ (texto comercial)](https://athletica.ai/blog/interval-iq-automatic-interval-detection)
7. [Foro Intervals.icu, detección de intervalos](https://forum.intervals.icu/t/interval-detection/110408)
8. [Foro Intervals.icu, vueltas y detección](https://forum.intervals.icu/t/laps-and-interval-detection-updates/10779)
9. [Método de Otsu (Wikipedia)](https://en.wikipedia.org/wiki/Otsu%27s_method)
10. [Berjisian et al. 2023, PLoS One: pendiente a partir de apps deportivas](https://pmc.ncbi.nlm.nih.gov/articles/PMC10732448/)

Sin abrir (bloqueados o con acceso restringido), así que no se usan: artículo de ingeniería de Strava sobre su modelo, texto completo de Minetti y estudios de altitud en relojes.

## 6. Preguntas abiertas para el propietario

1. ¿GAP solo informativo, o más adelante dentro de `EF` / `Pa:Hr`? Lo segundo cambia el doc 02 y sus casos `TC`.
2. En bajada: ¿suelo en −10 % (propuesto), Minetti completo o no ajustar las bajadas?
3. ¿Detectar intervalos con vueltas y velocidad, o solo con vueltas (menos cobertura, casi sin falsos positivos)?
4. ¿Se puede validar con tus datos Garmin en local antes de implementarlo? Los umbrales lo necesitan.
5. ¿Rellenar las carreras ya sincronizadas (requiere volver a sincronizar) o solo las nuevas?
6. ¿Debe la usuaria o el usuario poder corregir `is_interval` con un interruptor? No sería texto libre (`RF-05`), pero es alcance nuevo.
