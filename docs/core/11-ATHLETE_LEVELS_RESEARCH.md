# Niveles de atleta: principiante, intermedio y con experiencia

* **Estado:** Borrador (propuesta). No cambia código ni contratos.
* **Fecha:** 2026-12-08
* **Etiquetas:** **[E]** evidencia (estudio o posicionamiento) · **[C]** convención de entrenadores o programas · **[P]** propuesta de DailyFitness, sin validar.
* Los números entre corchetes remiten a las fuentes del final. Sin datos de salud de ninguna persona.

## 0. Recomendación

1. **Dos niveles** (`beginner`, `experienced`). No añadir «intermedio» todavía.
2. **Un nivel por disciplina:** correr y fuerza por separado.
3. El principiante no tiene días de intensidad y progresa más despacio; ningún *guardrail* se relaja (salvo la deriva, ya en vigor).
4. Subida automática por **constancia** (26 semanas), nunca por ritmo ni por kilos.
5. Bajada solo tras 26 semanas sin actividad con datos que lo demuestren; las pausas cortas reducen la carga, no el nivel.

## 1. Cómo definen los niveles las fuentes

### 1.1 Carrera

* **[E]** No hay definición común. En 28 estudios, «con experiencia» iba de 2 a 10 años o de 15 a 50 km/semana, y «con poca experiencia» de 0,5 a 3 años o de 0 a 20 km/semana: la misma persona podía ser novata en uno y experta en otro [1]. Sus autores proponen contar kilómetros de toda la vida (novato hasta 1040 km), umbral que declaran sin validar [1].
* **[E]** La distinción que sí aparece en lesiones es novato frente al resto: 17,8 lesiones por 1000 h en novatos y 7,7 en recreativos, con definiciones heterogéneas entre estudios [2]. Con «novato = empezó en los últimos 12 meses»: 8,78 frente a 4,24 [3].
* **[E]** Existe una escala de investigación de 6 escalones (de sedentario a clase mundial) basada en volumen y rendimiento; no define «principiante» ni «intermedio» [4].
* **[C]** Un autor de planes muy usados separa *Novice*, *Intermediate* y *Advanced* en maratón: el primero es para quien debuta o empieza a correr [5]; el intermedio no se recomienda para un primer maratón y añade algo de ritmo [6].

### 1.2 Fuerza

* **[E]** El ACSM (2009) definió novato (sin experiencia, o sin entrenar desde hace varios años), intermedio (unos 6 meses constantes) y avanzado (años) [7].
* **[E]** El posicionamiento de 2026, que sustituye al de 2009, da recomendaciones comunes desde novatos hasta personas con experiencia y encuentra pocas variables que cambien los resultados [8]. `knowledge/progresion-fuerza-acsm.md` se basa ya en el de 2026 y conserva el de 2009 como referencia anterior (PR #86).
* **[E]** Un metaanálisis anterior usa solo dos grupos: no entrenados y entrenados [9].
* **[C]** El esquema novato / intermedio / avanzado según la frecuencia con que se sube peso está discutido: la biología no cambia de golpe y la experiencia es específica de cada modalidad [10].
* **[E]** El estado de entrenamiento de fuerza y el de resistencia deben valorarse por separado [11].

### 1.3 ¿Importa «intermedio»?

**No lo bastante para esta app.** Las diferencias de riesgo medidas son entre novato y el resto [2][3]; el tercer escalón de fuerza viene de una guía ya sustituida [7][8]; y la ventaja de la distribución polarizada solo se vio en atletas muy entrenados [12]. Un «intermedio» sería hoy **[C]** una forma de dosificar el plan, sin umbral de evidencia. **[P]** Revisarlo cuando haya usuarios con más de 6 meses de datos.

## 2. Qué cambia en cada nivel

### 2.1 Carrera

| Aspecto | Principiante | Con experiencia (como hoy) |
| :--- | :--- | :--- |
| Frecuencia | **[C]** 3 salidas, con descanso entre ellas [13]; **[P]** como máximo 3 | **[P]** Según historial, con al menos 1 descanso semanal |
| Intensidad | **[C]** Ritmo cómodo [5][13]. **[P]** 0 días de `quality_run` o `interval_run` | **[P]** Hasta 2 días (1 en descarga) |
| Tipos de sesión | **[C]** Alternar caminar y correr hasta 30 min seguidos [13]. **[P]** `easy_run` y una tirada algo más larga | **[P]** Los cinco tipos actuales |
| Volumen base sin historial | **[P]** Rodaje de 30 min y tirada de 45 min | **[P]** 40 y 75 min (valores actuales) |
| Progresión semanal | **[P]** Factores 1,0 / 1,0 / 1,05 / 0,7 | **[P]** 1,0 / 1,05 / 1,1 / 0,7 (actuales) |
| Deriva `Pa:Hr` | **[P]** No limita (decisión del usuario, 2026-12-07) | **[P]** Más de 8 % limita a Z2 |

* **[E]** Intensidad en aficionados: en 30 corredores (10 km en unos 39 min), la distribución polarizada mejoró 5,0 % y la de umbrales 3,6 %, sin diferencia significativa [14]. No hay aquí evidencia sobre principiantes.
* **[E]** La polarizada solo fue superior en VO2pico, y en atletas muy entrenados o intervenciones cortas [12].

### 2.2 Límite de progresión (los dos niveles)

* **[E]** Una sesión más de un 10 % más larga que la más larga de los últimos 30 días se asoció con más lesiones por sobrecarga (5205 corredores; observacional, lesión autodeclarada, no específico de novatos). La razón semanal no mostró relación y la `ACWR` una inversa [15].
* **[E]** La «regla del 10 %» semanal no redujo lesiones en un ensayo con 532 novatos [16]. En otra cohorte de novatos, subir más de un 30 % en dos semanas apuntó a más lesiones por distancia, sin alcanzar significación [17].
* **[P]** Añadir para ambos niveles un tope por sesión: duración ≤ 110 % de la carrera más larga de los últimos 30 días. Es una convención inspirada en [15] (que midió distancia, no minutos), no una garantía.

### 2.3 Fuerza

| Aspecto | Principiante | Con experiencia |
| :--- | :--- | :--- |
| Frecuencia | **[E]** Al menos 2 por semana [8]; 2 a 3 en [7] | **[E]** Al menos 2 [8]; 3 a 5 en [7] |
| Cargas | **[E]** 8 a 12 RM [7] | **[E]** 1 a 12 RM [7]; para fuerza máxima, ≥ 80 % de 1RM [8] |
| Series | **[E]** 2 a 3 por ejercicio [8]. **[P]** 2 en las primeras 4 semanas | **[E]** 2 a 3 para fuerza; ≥ 10 semanales por grupo para hipertrofia [8] |
| Esfuerzo | **[C]** Los autores de [8] proponen dejar 2 a 3 repeticiones en reserva. **[P]** `RPE` ≤ 7 | **[P]** `RPE` según el plan, dentro de los *guardrails* |
| Ejercicios | **[P]** Plantilla de cuerpo completo reducida (4 ejercicios) | **[P]** Plantillas actuales |
| Subir peso | **[E]** +2 a 10 % al superar en 1 o 2 las repeticiones objetivo [7] | Igual |

**[E]** La periodización no superó de forma consistente a no periodizar en adultos sanos [8]: no hace falta un plan de fuerza más complejo para el nivel alto.

## 3. Reglas propuestas para cambiar de nivel

Solo usan lo que ya se guarda: `workouts` (fecha, disciplina, duración) y `daily_biometrics` (fecha). Sin texto libre, sin ritmo, sin pulso y sin kilos: ninguna fuente abierta da un umbral válido de rendimiento para esto. **Todos los números de esta sección son [P].**

| Cambio | Condición (por disciplina) | Anclaje, no prueba |
| :--- | :--- | :--- |
| Correr: subir | En las últimas 26 semanas, ≥ 20 con 2 o más carreras, y ≥ 4 carreras de 30 min o más en las últimas 4 | 6 meses es el corte más bajo de «poca experiencia» por años en [1]; 30 min es la meta de [13] |
| Fuerza: subir | En las últimas 26 semanas, ≥ 20 con 2 o más sesiones de fuerza | 6 meses de [7]; 2 por semana de [8] |
| Bajar | 0 sesiones de la disciplina en 26 semanas **y** biometría en ≥ 75 % de esos días | [7] llama novato a quien lleva años sin entrenar; 26 semanas es bastante más prudente |
| Regreso (sin bajar) | 4 semanas o más sin la disciplina: reanudar con sesiones cortas y sin intensidad durante 2 semanas | Más de 4 semanas ya es desentrenamiento largo [18]; la pérdida de fuerza crece con la pausa [19] |

* **[P]** Tras cualquier cambio, manual o automático, no hay otro automático en 12 semanas (evita vaivenes).
* **[P]** La elección manual siempre manda. Un cambio automático se anuncia, dice qué cambia y se deshace con un toque.
* **[P]** Falta de datos nunca baja el nivel. La importación de Garmin descarta actividades sin `RPE` (salvo las de fuerza) y trae como máximo 28 días (`docs/backend/05-HEALTH_SYNC_CONTRACTS.md`): quien empiece a usar la app tardará 6 meses en subir solo, aunque pueda cambiarlo a mano.

| Caso | Entrada | Resultado esperado |
| :--- | :--- | :--- |
| Constancia suficiente | `beginner`, 21 semanas con 2+ carreras y 5 carreras de 30 min recientes | Sube a `experienced` en carrera; fuerza no cambia |
| Semanas insuficientes | `beginner`, 19 semanas con 2+ carreras | Sigue `beginner` |
| Pausa corta | `experienced`, 6 semanas sin correr | Mismo nivel, modo regreso |
| Pausa larga con datos | `experienced`, 26 semanas sin correr, biometría en el 90 % | Baja a `beginner` y avisa |
| Pausa sin datos | `experienced`, 26 semanas sin ningún registro | Sin cambio |
| Recién cambiado a mano | Elegido hace 3 semanas, cumple la regla de subida | Sin cambio |

## 4. Qué habría que cambiar

**Datos y dominio**

* Migración aditiva: `strength_level`, y por disciplina fecha y origen del último cambio (`manual` o `auto`). `NULL` sigue significando `experienced`.
* Módulo puro `app/domain/athlete_level.py` con las reglas y casos de la sección 3.
* Consulta propia de 26 semanas: el historial actual carga 28 días (`LOOKBACK_DAYS`).
* `plan_rules.py`: tope de intensidad 0 y factores propios para `beginner`; tope por sesión de 2.2.
* `session_plans.py`: plantillas de caminar y correr, y de fuerza 8 a 12 repeticiones.
* *Prompts* del Coach y del plan: `strength_level` y las nuevas reglas; el *fallback* debe cumplirlas igual.
* Actualizar `02-DOMAIN_MATH_ENGINE.md`, `10-STRUCTURED_TRAINING_PLAN.md`, `openapi.json` y el cliente generado.

**Pantallas**

* **Hoy no existe pantalla de registro**: hay perfiles demo de solo lectura y un perfil personal local.
* **[P]** Mientras no haya cuentas, una tarjeta de primer uso en el perfil personal (y después en el alta) con dos preguntas cerradas: «¿Eres principiante corriendo?» y «¿Eres principiante en fuerza?», con **No** marcado por defecto y la nota «Principiante: menos de 6 meses entrenando con regularidad».
* `RunnerLevelCard`: pasa a «Nivel», con las dos disciplinas. Su texto «la app no lo deduce de tu historial» y el comentario de la migración 008 dejan de ser ciertos.
* Perfiles demo: nivel fijo, sin evaluación automática.

**Límite:** el nivel ajusta orientación deportiva; no diagnostica ni evalúa la salud (frontera no-MDR).

## 5. Preguntas abiertas para el usuario

1. ¿Dos niveles (recomendado) o tres, sabiendo que «intermedio» sería solo convención?
2. ¿Nivel separado para correr y fuerza (recomendado) o uno solo?
3. «No» por defecto deja a un principiante que no lo lea con intensidad desde el primer día. ¿Se mantiene, o se obliga a elegir?
4. ¿26 semanas para subir, o 12 (más rápido, con menos respaldo)?
5. ¿El cambio se aplica solo y se puede deshacer (recomendado) o se propone y espera confirmación?
6. ¿Se acepta que un principiante no tenga ningún día de intensidad en el plan?
7. ¿Se añade ya el tope por sesión de 2.2 para ambos niveles, aunque no dependa del nivel?

## Fuentes (abiertas el 2026-12-08)

1. [Rabello et al., 2025: experiencia y biomecánica, revisión sistemática](https://pmc.ncbi.nlm.nih.gov/articles/PMC12146231/)
2. [Videbæk et al., 2015: lesiones por 1000 h, metaanálisis](https://pmc.ncbi.nlm.nih.gov/articles/PMC4473093/)
3. [Kemler et al., 2018: novatos frente a corredores con experiencia (resumen)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:30071170&resultType=core&format=json)
4. [McKay et al., 2022: marco de clasificación de participantes (resumen)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:34965513&resultType=core&format=json)
5. [Hal Higdon: Novice 1 Marathon](https://www.halhigdon.com/training-programs/marathon-training/novice-1-marathon/)
6. [Hal Higdon: Intermediate 1 Marathon](https://www.halhigdon.com/training-programs/marathon-training/intermediate-1-marathon/)
7. [ACSM, 2009: modelos de progresión en fuerza (resumen)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:19204579&resultType=core&format=json)
8. [ACSM, 2026: prescripción de fuerza, revisión de revisiones](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/)
9. [Rhea et al., 2003: dosis y respuesta en fuerza (resumen)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:12618576&resultType=core&format=json)
10. [Feigenbaum, Barbell Medicine: crítica del esquema de tres niveles (opinión)](https://www.barbellmedicine.com/blog/novice-intermediate-advanced-strength-training/)
11. [Huiberts et al., 2023: entrenamiento concurrente y estado de entrenamiento](https://pmc.ncbi.nlm.nih.gov/articles/PMC10933151/)
12. [Silva Oliveira et al., 2024: entrenamiento polarizado, metaanálisis](https://pmc.ncbi.nlm.nih.gov/articles/PMC11329428/)
13. [NHS: plan Couch to 5K](https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/couch-to-5k-running-plan/)
14. [Muñoz et al., 2014: polarizado en corredores aficionados (resumen)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:23752040&resultType=core&format=json)
15. [Frandsen et al., 2025: picos de distancia por sesión](https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110/)
16. [Buist et al., 2008: programa gradual en novatos, ensayo (resumen)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:17940147&resultType=core&format=json)
17. [Nielsen et al., 2014: progresión semanal en novatos (resumen)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:25155475&resultType=core&format=json)
18. [Mujika y Padilla, 2000: desentrenamiento de más de 4 semanas (resumen)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:10999420&resultType=core&format=json)
19. [Bosquet et al., 2013: cese del entrenamiento de fuerza (resumen)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:23347054&resultType=core&format=json)
