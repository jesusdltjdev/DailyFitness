# ADR-012: Objetivo cerrado, fecha de carrera opcional y cadencia del plan

| Campo | Valor |
| :--- | :--- |
| **Estado** | Aceptado |
| **Fecha** | 2026-12-13 |
| **Responsable** | `jesusdltjdev` |
| **Relación** | `ADR-007` (niveles), `ADR-011` (demo *stateless*), `ADR-005` (*snapshots*), `RF-05`, `doc 10` §4 y §10 |
| **Referencias** | `knowledge/puesta-a-punto-tapering.md`, `knowledge/gestion-carga-coi.md`, notas de decisión privadas del propietario (2026-12-09) y su investigación sobre la programación de mesociclos de gimnasio |

## 1. Contexto

El plan de 4 semanas de `doc 10` parte del lunes actual y su semana 4 es siempre de descarga, pero no conoce el objetivo del usuario ni una fecha de carrera. El propietario fijó el 2026-12-09 y el 2026-12-13 el modelo de trabajo: plan creado sin datos, que se rehace al llegar datos. Este ADR convierte esas decisiones en reglas escritas.

## 2. Decisión

| Tema | Regla |
| :--- | :--- |
| Objetivo | Enumerado cerrado: `5k`, `10k`, `half`, `marathon`, `hyrox`, `general_fitness`. «Híbrido» es un foco, no un objetivo (p. ej. demo-optimo = foco híbrido + objetivo `10k`). Salud y Músculo usan `general_fitness`. Sin texto libre (`RF-05`) |
| Fecha de carrera | Opcional, solo para objetivos de carrera, 1 fecha futura. Sin fecha: ciclos rodantes 3+1 |
| Bloques | Bloques de 4 semanas **contados hacia atrás desde la fecha**: 3 de carga + 1 de descarga (`doc 10`: 1,0 / 1,05 / 1,1 / 0,7) |
| Puesta a punto | 1 semana (5K, 10K) o 2 semanas (media, maratón, Hyrox) antes de la carrera; sustituye a la descarga del último bloque. Reduce volumen y mantiene intensidad y frecuencia |
| Plazo mínimo | 5K 6 semanas, 10K 8, media 10, Hyrox 10, maratón 16. Con menos: plan igualmente, aviso «plazo corto» y ninguna semana por encima de +10 % de volumen |
| Horizonte | Esquema de 4 semanas (enfoque por semana) + 7 días detallados |
| Avance | Cada semana: detecta progreso, detalla la semana siguiente y desliza el esquema |
| Proceso nocturno | Dirigido por evento (llegada de datos de la noche), no por reloj. En la demo, precalculado (`ADR-005`) |
| Veto de seguridad | Se aplica **al leer**: el día se rebaja y se etiqueta «Ajustado por seguridad»; el plan guardado no cambia (`doc 10` §10) |
| Sesión no realizada | Se recoloca en la misma semana si espaciado y volumen lo permiten; si no, se descarta la menos importante. Nunca se amontona ni se recupera el volumen perdido |
| Lenguaje al usuario | Los bloques de 4 semanas se muestran al usuario, pero la palabra «mesociclo» no aparece en la interfaz (decisión del propietario, 2026-12-13) |
| Gimnasio | Rutinas estables durante el mesociclo; una carrera perdida no toca el gimnasio |
| Días de carrera frente a gimnasio (foco Carrera) | Cada sesión ocupa su propio día. Con foco Carrera se colocan primero los días de carrera (tope por nivel y por banda de volumen semanal) y el gimnasio solo ocupa los días disponibles que sobran (como mucho 2). Si los días de carrera llenan todos los días disponibles y `gym=true`, un día de rodaje cede su sitio a 1 día de gimnasio ligero (superior, nunca piernas, no cuenta como día duro), de modo que el usuario con gimnasio conserva al menos 1 cada semana (decisión del propietario, 2026-12-14; p. ej. `demo-fatiga`: 5 días, 4 de carrera y 1 de gimnasio ligero en las semanas 2-4; su semana 1 es historial registrado). Se coloca donde la regla de días duros lo permite, sin pegarlo a la tirada larga ni a la calidad como día duro. No depende de la fatiga: el veto de seguridad cambia la sesión de hoy, nunca la estructura del plan. **Convención DailyFitness [P]** |

### 2.1 Origen de cada cifra

| Cifra | Origen | Estado |
| :--- | :--- | :--- |
| Puesta a punto de 2 semanas con reducción progresiva del 41 al 60 % del volumen, manteniendo intensidad y frecuencia | Bosquet 2007 (`puesta-a-punto-tapering.md`, metaanálisis de 27 estudios) | Con evidencia, en deportistas de competición |
| Puesta a punto de **1 semana** para 5K y 10K | Ninguno en el corpus actual | **Convención DailyFitness [P]** |
| Plazos mínimos (6, 8, 10, 10, 16 semanas) | Ninguno en el corpus actual | **Convención DailyFitness [P]**, sin fuente que citar |
| Tope de +10 % de volumen semanal | Ninguno; `gestion-carga-coi.md` pide progresar «de forma gradual» sin cifra | **Convención [P]**; coherente con los factores 1,05 y 1,1 y el tope del 110 % por carrera (`doc 10` §4.1) |
| 3 semanas de carga + 1 de descarga | `doc 10` §4 (factores 1,0 / 1,05 / 1,1 / 0,7), convención | Convención ya vigente |

Los porcentajes de Bosquet se midieron en fase precompetitiva y no se trasladan a una descarga normal.

**Aclaración (2026-12-13, primer bloque largo):** al contar hacia atrás, las semanas sobrantes del principio se suman al primer bloque completo, que puede llegar a 5 o 6 semanas de carga seguidas (p. ej. Hyrox a 23 semanas). En ese caso ese tramo inicial lleva su propia descarga en medio (3 + descarga + 2, o 2 + descarga + 2) y su primera parte sube desde el factor 1,0. Así, tras la primera semana (de calibración), nunca hay más de 3 semanas de carga seguidas ni una semana que suba más de un 10 % sobre la última de carga. Un tramo de 4 (calibración + 3) no cambia y la puesta a punto tampoco. **Convención DailyFitness [P].**

**Aclaración (2026-12-13, día de gimnasio ligero; decisión del propietario):** el deportista híbrido mantiene sus 2 días de gimnasio por semana. Si la semana no admite a la vez la tirada larga, el primer día de calidad y dos días de gimnasio pesado (7 días admiten como mucho 3 días duros separados), el día pesado que choca pasa a ser una sesión **ligera de tren superior** en lugar de descanso: poca fatiga, nunca pierna y no cuenta como día duro. El día ligero queda junto a un día de calidad o a la tirada larga, así que la víspera de esas sesiones nunca es un día pesado de pierna; el plan lo reconoce por esa vecindad (`light_gym_days`; también es ligero un día de gimnasio justo después de otro pesado, así nunca hay dos pesados seguidos) y el Coach sirve ese día con la rutina de tren superior. Un segundo día de calidad nunca aligera un día pesado. Se mantienen las demás reglas: nunca dos días duros seguidos, como máximo 3 semanas de carga seguidas, tope de +10 %, al menos 1 día de calidad en las semanas de carga (2 para experimentados con 5 o más días de carrera), principiantes sin cambios y descanso ante un aviso de seguridad P0. **Convención DailyFitness [P].**

**Actualización (2026-12-13, corpus de objetivos):** el metaanálisis de Wang 2023 (`objetivo-5k.md`, PMID 37163550) encontró mejora también con puestas a punto de 7 días o menos, así que la semana de 5K y 10K ya tiene una fuente compatible. El tope de +10 % sigue siendo convención: el ensayo de Buist 2008 (PMID 17940147) no halló menos lesiones con un plan basado en la regla del 10 %, y la revisión de Fredette 2022 (PMID 34478518) no permite fijar una progresión universal. Los plazos mínimos siguen sin fuente.

**Actualización (2026-12-18, día de la carrera; decisión del responsable tras la auditoría de ese día):** los días detallados ignoraban la fecha de carrera: con un maratón al día siguiente, el plan inicial ponía una sesión de calidad `Z4` el día de la carrera y seguía con rodajes y una tirada larga los días después. Desde ahora no hay ningún día duro desde la fecha de carrera: ese día y los 2 siguientes son descanso, y hasta el 7.º día después, como mucho suave (`race_day_kind`, en el plan inicial y en el esqueleto de 4 semanas; `doc 10` §4). La carrera no se añade como tipo de sesión: el contrato sigue cerrado. **Convención DailyFitness [P].**

## 3. Opciones valoradas

**3.1 Duración de la puesta a punto en 5K y 10K**

| Opción | Coste |
| :--- | :--- |
| **Opción recomendada, Decidido: 1 semana (decisión D2 aceptada), marcada como convención hasta añadir una fuente al corpus** | Honesto y proporcionado a un plazo de 6-8 semanas; no tiene respaldo propio |
| 2 semanas en todos los objetivos (lo único con evidencia) | Quita casi un tercio de las semanas de carga en un 5K de 6 semanas |
| Buscar y añadir una fuente por distancia | Más horas de investigación; refuerza la base de evidencia |

**3.2 Qué sesión se descarta primero (sesión no realizada)**

| Opción | Coste |
| :--- | :--- |
| **Opción recomendada, Decidido: orden fijo por importancia, de más a menos: tirada larga, calidad o series, rodaje suave** | Regla simple y comprobable en tabla; no mira el historial |
| Descartar la más cercana a la siguiente sesión dura | Más fina, pero más difícil de explicar y de probar |

**3.3 Quién dispara el proceso nocturno (producto, no demo)**

| Opción | Coste |
| :--- | :--- |
| **Opción recomendada, Decidido: al terminar la ingesta de datos de la noche (evento)** | Coherente con la decisión del propietario; exige cuentas e ingesta (fuera de «hecho») |
| Primera apertura del día, con resultado guardado | Latencia en la primera apertura; no cumple «listo al abrir» |
| Reloj fijo (*cron*) | Descartado por el propietario; además los límites de Vercel Hobby no están verificados |

## 4. Consecuencias

- **A favor:** plan explicable con números y su origen; el esqueleto es determinista y el modelo solo rellena sesiones dentro de él; las convenciones no se presentan como evidencia.
- **En contra:** hasta añadir fuentes, tres cifras son propuestas; los planes antiguos y los *snapshots* se regeneran; la migración 016 añade objetivo, fecha, días, día de tirada larga y gimnasio.
- **Impacto en documentos:** `doc 10` §4 (esqueleto y avance), §10 (se cierra «solo limita hoy» al aplicar el veto al leer), `doc 02` (`CU-06` a `CU-10`), corpus para 5K, media, maratón y Hyrox.

## Aprobado por el propietario (2026-12-13)

1. Las reglas de la tabla §2 (bloques hacia atrás, 3+1, plazos mínimos, +10 %, «plazo corto»).
2. Que 1 semana de puesta a punto en 5K/10K y los plazos mínimos queden como convención hasta tener fuente (opción 3.1).
3. Orden de descarte de sesiones no realizadas (opción 3.2) y regla de no recuperar volumen.
4. Proceso nocturno dirigido por evento en el producto y precalculado en la demo (opción 3.3).
5. Que el veto se aplique al leer y el plan guardado no se modifique.
