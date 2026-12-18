# SPEC DE REDISEÑO — `01_DailyBriefing` (Arquitectura Dinámica + Nutrición + Descanso), `Tab_04_Nutricion` y `00_Assets`

> **Destino en repo:** `docs/design/REDESIGN_DAILY_BRIEFING_NUTRITION.md` (este documento)  
> **Consumidor:** Antigravity (Penpot MCP — `storage.dfSpec`, Apple Light Mode iOS 26)  
> **Estado:** Histórico: ejecutado en Penpot (nov 2026); la fuente vigente es el archivo de Penpot y `PENPOT_MCP_PLAYBOOK.md`  
> **Dataset consistente:** `Carlos` · `Vie, 27 nov` · `390 px` ancho · `borderRadius: 44` · `clipContent: true` · `marginX: 16` (`contentW: 358`) · `iOS_HomeIndicator` (`#C7C7CC`, `134x5`, `r: 2.5`)

---

## 1. Arquitectura Global y Mapa Exacto del Lienzo (`01_DailyBriefing`)

### 1.1. Operaciones de Limpieza (Boards Obsoletos a Eliminar)
1. **ELIMINAR** `DB_06_Trends_VO2_Readiness` de `01_DailyBriefing` (`Readiness` se mueve a `DB_04`; `VO2 Max` ya vive como Hero en `Tab_03c_Entrenamiento_Progresion`).
2. **ELIMINAR** `DB_07_Closing_FitnessScore` de `01_DailyBriefing` (`Fitness Score` sube como Hero a `DB_01_Greeting_Calendar`).

### 1.2. Mapa de Coordenadas en Penpot (`01_DailyBriefing` — 9 Boards en 2 Filas)
La fila superior muestra el flujo base + las 3 ramas de actividad (Running, Gimnasio y Descanso justo después de Gimnasio). La fila inferior coloca las **2 variantes de pantalla de Nutrición** exactamente debajo de sus pantallas de entrenamiento correspondientes (`DB_05a` y `DB_05b`), dejando vacío debajo de `DB_05c` porque en Día de Descanso no hay pantalla extra de Nutrición.

| Fila | Columna | Coordenadas `(x, y)` | Board Name | Tamaño | Stepper | Rol en el flujo |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Fila 1 | Col 1 | `(0, 0)` | `DB_01_Greeting_Calendar` | `390x844` | `1/6` | Portada + Fitness Score Hero + Constancia 7 esferas + Agenda |
| Fila 1 | Col 2 | `(440, 0)` | `DB_02_SleepNight` | `390x844` | `2/6` | Sueño de anoche *(solo actualizar stepper a `2/6`)* |
| Fila 1 | Col 3 | `(880, 0)` | `DB_03_HRV` | `390x844` | `3/6` | Variabilidad cardíaca *(solo actualizar stepper a `3/6`)* |
| Fila 1 | Col 4 | `(1320, 0)` | `DB_04_TrainingStatus` | `390x844` | `4/6` | **Rediseño:** Predisposición arriba + Estado Productivo + Foco carga |
| Fila 1 | Col 5 | `(1760, 0)` | `DB_05a_Entreno_Running` | `390x844` | `5/6` | Running *(actualizar stepper a `5/6`)* |
| Fila 1 | Col 6 | `(2200, 0)` | `DB_05b_Entreno_Gimnasio` | `390x844` | `5/6` | Gimnasio *(actualizar stepper a `5/6`)* |
| Fila 1 | Col 7 | `(2640, 0)` | `DB_05c_Dia_Descanso` | `390x844` | **`5/5`** | **NUEVA:** Día de descanso (sin entreno, **1 raya menos**, kcal base integradas) |
| Fila 2 | Bajo Col 5 | `(1760, 920)` | `DB_06a_Nutricion_Running_Larga` | `390x844` | `6/6` | **NUEVA:** Cierre Nutrición para **Running Tirada Larga ($>= 1\text{h } 30\text{m}$)** con **Pre + Intra + Post** |
| Fila 2 | Bajo Col 6 | `(2200, 920)` | `DB_06b_Nutricion_Gimnasio` | `390x844` | `6/6` | **NUEVA:** Cierre Nutrición para **Gimnasio / Sesión corta ($< 1\text{h } 30\text{m}$)** con **Pre + Post** |

### 1.3. Regla Matemática del Stepper Dinámico (Documentar para Producción)
* **Bloque fijo inicial:** `4` pantallas (`Portada/Score`, `Sueño`, `VHR`, `Predisposición/Estado`).
* **Bloque condicional:**
  * **Día de descanso (sin Running ni Gym):** `+1` (`DB_05c_Dia_Descanso`, con calorías base integradas, sin pantalla extra de Nutrición) -> **`totalSteps = 5`**.
  * **Día de 1 sesión (solo Running o solo Gym):** `+1` (`DB_05a` o `DB_05b`) `+1` (`DB_06_Nutricion_Hoy`) -> **`totalSteps = 6`**.
  * **Día de doble sesión (Running + Gym):** `+2` (`DB_05a` + `DB_05b`) `+1` (`DB_06_Nutricion_Hoy`) -> **`totalSteps = 7`**.
* **Geometría del Stepper (`y = 72`, `x = 16..330`, ancho útil `314 px`):**
  * Altura de cada segmento: `3 px`, `r: 1.5`, `gap: 5 px`.
  * Segmento activo/completado: `#1C1C1E`. Segmento pendiente: `#D1D1D6`.
  * Con `N = 6`: ancho de segmento = `(314 - 25) / 6 = 48.16 px`.
  * Con `N = 5` (`DB_05c_Dia_Descanso`): ancho de segmento = `(314 - 20) / 5 = 58.8 px`, **todos en `#1C1C1E` (`5/5`)**.

---

## 2. Consistencia Matemática Nutricional (Única Fuente de Verdad)

Objetivo nutricional activo del dataset de Carlos: **`Definición (-300 kcal)`** -> **Base objetivo diaria = `2.140 kcal`**.

| Escenario / Pantalla | Base Objetivo | Extra Entreno | Banco Semanal | Total Objetivo | Proteína (`#E02820`) | Carbos (`#24A148`) | Grasas (`#D97706`) | Timing Deportivo |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`Tab_04_Nutricion`** *(Hoy: Series 5x800 m · 42 min)* | `2.140` | `+440` | `+220` | **`2.800 kcal`** | `170 g` *(142 hecho)* | `335 g` *(248 hecho)* | `87 g` *(64 hecho)* | `Pre` (`45 g CH`) + `Post` (`30 g P + 40 g CH`) |
| **`DB_06a_Nutricion_Running_Larga`** *(Tirada larga · 1h 40m)* | `2.140` | `+780` | `+220` | **`3.140 kcal`** | `170 g` | `420 g` | `87 g` | `Pre` (`60 g CH`) + **`Intra` (`60 g CH/h`)** + `Post` (`30 g P + 50 g CH`) |
| **`DB_06b_Nutricion_Gimnasio`** *(Tren Superior A · 48 min)* | `2.140` | `+260` | `+220` | **`2.620 kcal`** | `175 g` | `285 g` | `87 g` | `Pre` (`35 g CH`) + `Post` (`35 g P + 40 g CH`) |
| **`DB_05c_Dia_Descanso`** *(Sin entreno)* | `2.140` | `0` | `0` *(reserva)* | **`2.140 kcal`** | `170 g` | `195 g` | `75 g` | Sin timing deportivo |

---

## 3. Especificación Milimétrica Pantalla por Pantalla

### 3.1. `DB_01_Greeting_Calendar` (`390x844`, Stepper `1/6`)
* **Fondo:** `#F2F2F7` + aurora matutina suave superior (`#DCEBFF` -> `#F2F2F7`, `h: 220`, opacidad `0.55`).
* **Cambios clave:** Sube el **Fitness Score Hero (Tri-Arco Horizontal Compacto)** a portada, se elimina `Condiciones para correr · Hoy`, y `Constancia semanal` conserva **únicamente cabecera + las 7 esferas `L–D`**.

| Bloque | `y`..`y2` (`h`) | Especificación exacta |
| :--- | :--- | :--- |
| Chrome + Stepper `1/6` | `0..90` | StatusBar `#1C1C1E` + Stepper 6 segmentos (`1` activo) + botón cerrar `X` (`32x32`, `r: 16`, `#FFFFFF`, sombra suave) en `x: 342, y: 58`. |
| Cabecera Saludo (`unboxed`) | `98..152` (`54`) | `Viernes, 27 de noviembre` (`13px Medium`, `#5A5A60`, `y: 98`); `Buenos días, Carlos` (`30px Bold`, `#1C1C1E`, tracking `-0.025em`, `y: 116`). |
| Fila 2 Píldoras (`unboxed`) | `162..194` (`32`) | Izq (`w: 174`): `14° · Despejado · Madrid`; Der (`w: 174`): punto verde `#24A148` + `Sincronizado · 07:14`. Fondo `#FFFFFF`, `r: 16`, sombra `cardSm`. |
| **Card 1: Fitness Score Hero** | `208..356` (`148`) | Tarjeta `#FFFFFF`, `r: 22`, padding `16`. **Izq:** Componente oficial `addTriArco` compacto (`108x108` en `x: 32, y: 228`), centro **`84`** (`34px Bold`, `tabular-nums`) + `Óptimo` (`11px Semibold`, `#157A34`). **Der (`x: 156..358`):** Título `Fitness Score` (`14px Semibold`, `#1C1C1E`) + pill derecha `+2 vs ayer` (`#E6F7EC`/`#157A34`, `11px`), y debajo las **3 micro-barras ponderadas** (`h: 5`, `r: 2.5`): `Descanso · 30%` (`86`, morado `#5856D6`), `Nutrición · 30%` (`80`, verde `#24A148`), `Actividad · 40%` (`85`, naranja `#F97316`). |
| **Card 2: Constancia semanal (Minimal)** | `368..474` (`106`) | Tarjeta `#FFFFFF`, `r: 22`, padding `14 16`. **Fila superior:** check verde + `Constancia semanal` (`15px Semibold`) | pill `Meta · 2/5` (`#EAF3FF`/`#005EC4`). **Fila inferior (`y: 412..460`):** SOLO las **7 esferas `36x36`** con etiqueta `L M X J V S D` debajo (`L, M` verde check; `X, D` gris guion; `J` rojo suave `x`; `V` azul punto activo Hoy; `S` punteado). **ELIMINAR** barra verde de progreso, texto `2 cumplidas · 1 omitida · 1 hoy` y `40% semana`. |
| **Card 3: Agenda de hoy** | `486..676` (`190`) | Kicker externo `Agenda de hoy` (`13px Semibold`, `#5A5A60`, `y: 486`). Tarjeta `#FFFFFF`, `r: 22` (`y: 508..676`, `h: 168`) con 3 filas de `48 px` separadas por divisores `0.5 px #E5E5EA`: `10:30 · Revisión producto · 45 min`, `14:00 · Comida equipo · 1 h`, y fila destacada con barra azul izquierda `3x26` + `Ic_run` + `Series 5x800 m · VO2 Max` (`42 min · 7,8 km · Carga +118`) + pill `Hoy`. |
| CTA + HomeIndicator | `758..844` | Botón primario `Comenzar resumen` (`358x52`, `r: 26`, `#0066DB`, `#FFFFFF`, `16px Semibold`) en `y: 758`; `iOS_HomeIndicator` en `y: 831`. |

---

### 3.2. `DB_02_SleepNight`, `DB_03_HRV`, `DB_05a_Entreno_Running`, `DB_05b_Entreno_Gimnasio`
* **Cambios:** Mantener 100 % su diseño actual aprobado y actualizar únicamente el Stepper superior de `8` segmentos a **`6` segmentos**:
  * `DB_02_SleepNight`: `2/6` activos.
  * `DB_03_HRV`: `3/6` activos.
  * `DB_05a_Entreno_Running`: `5/6` activos.
  * `DB_05b_Entreno_Gimnasio`: `5/6` activos.
  * *(En `DB_05a` y `DB_05b`, confirmar coherencia de textos CTA: `Posponer` y `Aceptar sesión` — al pulsar cualquiera de los dos en app real, recalcula y navega a `DB_06`.)*

---

### 3.3. `DB_04_TrainingStatus` (`390x844`, Stepper `4/6` — Opción A: Predisposición Arriba)
* **Fondo:** `#F2F2F7` + aurora azul/verde suave superior (`#D6ECFF` -> `#F2F2F7`, `h: 250`, opacidad `0.60`).
* **Cambios clave:** **Predisposición (`82/100`)** sube como Hero protagonista con su barra Garmin de 5 zonas; debajo van **Estado de entrenamiento (`Productivo` + Ratio `1,12`)** y **Foco de carga · 4 semanas**; se **ELIMINA** la gráfica redundante de `Carga aguda 7D`.

| Bloque | `y`..`y2` (`h`) | Especificación exacta |
| :--- | :--- | :--- |
| Chrome + Stepper `4/6` | `0..90` | StatusBar + Stepper `4/6` + cerrar `X`. |
| **Hero Unboxed: Predisposición** | `98..166` (`68`) | Kicker `PREDISPOSICIÓN Y ESTADO` (`11px Bold`, `#005EC4`, tracking `0.06em`, `y: 98`). **Izq (`y: 114`):** **`82`** (`46px Bold`, `#1C1C1E`, `tabular-nums`) + `/100` (`18px Medium`, `#6C6C72`, *mixed-baseline*). **Der (`y: 126`):** Pill **`Alta · Apto intensidad`** (`#EAF3FF`, texto `#005EC4`, `12px Semibold`, `r: 999`, `px: 12, py: 6`). |
| **Card 1: Barra Predisposición 5 Zonas** | `176..260` (`84`) | Tarjeta `#FFFFFF`, `r: 22`, padding `14 16`. Fila superior: icono rayo `#007AFF` + `Predisposición (Readiness)` (`14px Semibold`) | `Alta` (`13px`, `#5A5A60`). Centro (`y: 214`): `addReadinessBar` 5 zonas continuas (`#E02820`, `#D97706`, `#24A148`, `#007AFF`, `#9333EA`, `h: 10`, `r: 5`) con aguja `#1C1C1E` con halo blanco en `82`. Pie (`y: 234`): `0` (izq), `50 · Mod.` (`#157A34`, centro), **`82 · Alto`** (`#005EC4`), `100` (`#7E22CE`, der). *(Sin repetir los 4 subfactores de Sueño/VHR).* |
| **Card 2: Estado de Entrenamiento** | `272..448` (`176`) | Tarjeta `#FFFFFF`, `r: 22`, padding `16`. **Header interno:** `Estado de entrenamiento` (`15px Semibold`, `#1C1C1E`) | pill verde **`Productivo`** (`#E6F7EC`/`#157A34`, `12px Bold`). **Cuerpo (`y: 316..432`):** Izq: anillo Ratio `108x108` verde `#24A148` sobre track `#EFEFF4` con **`1,12`** (`28px Bold`) + `Óptimo` (`11px Semibold`, `#157A34`). Der (`x: 162..358`): 3 filas con divisor `0.5px`: `Carga aguda 7D` **`642`**, `Carga crónica 28D` **`573`**, `Banda óptima` **`0,80 - 1,30`** (`#157A34`). |
| **Card 3: Foco de carga · 4 semanas** | `460..644` (`184`) | Mantener intacta la tarjeta actual de 3 carriles sólidos watchOS Vitals (`Aeróbico bajo 52% · 45-60%`, `Aeróbico alto 34% · 25-40%`, `Anaeróbico 14% · 10-20%`, cápsulas pastel sin borde duro `#DCEBFF`/`#FFE8D6`/`#F1E4FF` + punto con halo blanco). |
| Píldora conclusiva (1 línea) | `658..702` (`44`) | Contenedor `#E6F7EC`, borde `1px #24A148@0.18`, `r: 14`: `Tu forma mejora con carga equilibrada · Listo para hoy.` (`13px Semibold`, `#157A34`, centrado). |
| CTA + HomeIndicator | `758..844` | Botón primario `Ver entreno de hoy` (`358x52`, `#0066DB`) en `y: 758`; `iOS_HomeIndicator` en `y: 831`. |

---

### 3.4. `DB_05c_Dia_Descanso` (`390x844`, Col 7 `(2640, 0)`, Stepper **`5/5`**)
* **Fondo:** `#F2F2F7` + aurora verde recuperación suave (`#C3F0D3` -> `#F2F2F7`, `h: 270`, opacidad `0.55`).
* **Propósito:** Aparece cuando no hay ni Running ni Gimnasio. **1 raya menos (`5/5`)** y cierra el Daily Briefing integrando el objetivo calórico base sin abrir una pantalla adicional de Nutrición.

| Bloque | `y`..`y2` (`h`) | Especificación exacta |
| :--- | :--- | :--- |
| Chrome + Stepper **`5/5`** | `0..90` | StatusBar + **Stepper de 5 segmentos (`5/5` activos `#1C1C1E`)** + cerrar `X`. |
| Hero Unboxed: Descanso | `100..198` (`98`) | Pill `RECUPERACIÓN · DESCANSO` (`#E6F7EC`, texto `#157A34`, `11px Bold`, `y: 100`). Título **`Día de descanso`** (`32px Bold`, `#1C1C1E`, `y: 132`). Subtítulo `Sin sesiones planificadas · Asimilando carga` (`14px`, `#5A5A60`, `y: 174`). |
| **Card 1: Recuperación activa + Base nutricional** | `216..428` (`212`) | Tarjeta `#FFFFFF`, `r: 22`, padding `16`. **Header:** icono hoja/check `#24A148` + `Plan de hoy` (`15px Semibold`, `#157A34`) | `Descanso` (`13px`, `#5A5A60`). **Fila 1 (`y: 266..322`):** Título `Recuperación activa` (`15px Semibold`) + subtítulo `8.000 pasos · Paseo o movilidad 20-30 min (Z1)` (`13px`, `#5A5A60`). Divisor `0.5px #E5E5EA` en `y: 332`. **Fila 2 (`y: 344..414`):** Kicker `Nutrición base (sin extra de entreno)` (`12px Medium`, `#5A5A60`); línea principal **`2.140 kcal`** (`22px Bold`, `tabular-nums`) a la izq + pill `Definición · -300` (`#E6F7EC`/`#157A34`) a la der; micro-macros debajo (`12px Medium`): `170 g P` (`#C81E1E`) · `195 g CH` (`#157A34`) · `75 g G` (`#B45309`). |
| **Card 2: Próxima sesión (Mañana)** | `442..562` (`120`) | Tarjeta `#FFFFFF`, `r: 22`, padding `16`. **Header:** `Próxima sesión` (`15px Semibold`, `#1C1C1E`) | `Sáb, 28 nov` (`13px`, `#5A5A60`). **Cuerpo (`y: 492..544`):** Badge cuadrado `40x40` (`r: 12`, `#EAF3FF`) con `Ic_run` `#007AFF`; textos: **`Tirada larga · Z2`** (`16px Bold`, `#1C1C1E`) y `1h 40m · 16,5 km · Carga +142` (`13px`, `#5A5A60`); derecha: pill `Running` (`#EAF3FF`/`#005EC4`) + chevron `>`. |
| Píldora insight (1 línea) | `578..624` (`46`) | Fondo `#E6F7EC`, borde `1px #24A148@0.18`, `r: 14`: `Descansar hoy consolida adaptaciones para tu tirada larga.` (`13px Semibold`, `#157A34`). |
| Dock Dual CTA + HomeIndicator | `758..844` | **Izq (`x: 16, w: 156, h: 52`, `r: 26`, `#E5E5EA`, texto `#1C1C1E`):** `Sesión suave`. **Der (`x: 184, w: 190, h: 52`, `r: 26`, `#0066DB`, texto `#FFFFFF`):** **`Ir a Resumen`**. `iOS_HomeIndicator` en `y: 831`. |

---

### 3.5. `DB_06a_Nutricion_Running_Larga` (`390x844`, Bajo `DB_05a` `(1760, 920)`, Stepper `6/6`)
* **Fondo:** `#F2F2F7` + **aurora verde nutrición** (`#C3F0D3` -> `#F2F2F7`, `h: 280`, opacidad `0.62`, exactamente mismo tratamiento atmosférico que el violeta de `DB_02` y el azul de `DB_03`).
* **Caso demostrado:** **Tirada larga `1h 40m` ($>= 1\text{h } 30\text{m}$)** -> activa automáticamente el bloque **Intra-entreno (`60 g CH/h`)**.

| Bloque | `y`..`y2` (`h`) | Especificación exacta |
| :--- | :--- | :--- |
| Chrome + Stepper `6/6` | `0..90` | StatusBar + Stepper `6/6` activos + cerrar `X`. |
| Hero Unboxed: Presupuesto Hoy | `98..184` (`86`) | Kicker `NUTRICIÓN PARA HOY` (`11px Bold`, `#157A34`, tracking `0.06em`, `y: 98`). **Izq (`y: 114`):** **`3.140`** (`44px Bold`, `#1C1C1E`, `tabular-nums`) + `kcal` (`18px Medium`, `#5A5A60`, *mixed-baseline*). **Der (`y: 124`):** Pill **`Definición · -300`** (`#E6F7EC`/`#157A34`, `12px Semibold`). **Subtítulo (`y: 166`):** `Ajustado a Tirada larga (1h 40m · 16,5 km)` (`13px`, `#5A5A60`). |
| **Card 1: Cálculo automático** | `196..316` (`120`) | Tarjeta `#FFFFFF`, `r: 22`, padding `14 16`. **Header:** icono manzana `#24A148` + `Cálculo automático` (`14px Semibold`, `#157A34`) | `+1.000 kcal hoy` (`13px Semibold`, `#005EC4`). **Barra continua segmentada (`y: 242`, `326x12`, `r: 6` externo con `clipContent: true`, uniones interiores cuadradas `r: 0`, `gap: 2px` blanco `#FFFFFF`):** Segmento 1 Base `68%` (`#2C2C2E` Grafito), Segmento 2 Entreno `25%` (`#007AFF` Azul Running), Segmento 3 Banco `7%` (`#24A148` Verde). **Leyenda 3 columnas (`y: 268`):** punto `#2C2C2E` `Base` **`2.140`** | punto `#007AFF` `Entreno` **`+780`** | punto `#24A148` `Banco` **`+220`**. |
| **Card 2: Macros objetivo** | `328..434` (`106`) | Tarjeta `#FFFFFF`, `r: 22`, padding `14 16`. **Header:** `Macros objetivo` (`14px Semibold`, `#1C1C1E`) | pill `Carga de carbos` (`#E6F7EC`/`#157A34`, `11px Semibold`). **3 columnas iguales (`w: 102`, `y: 368`):** Col 1 `Proteína` (`#C81E1E`) **`170 g`** + barra `4px #E02820`; Col 2 `Carbos` (`#157A34`) **`420 g`** + barra `4px #24A148`; Col 3 `Grasas` (`#B45309`) **`87 g`** + barra `4px #D97706`. |
| **Card 3: Combustible de entreno (3 nodos · Intra activo)** | `446..692` (`246`) | Tarjeta `#FFFFFF`, `r: 22`, padding `14 16`. **Header:** icono rayo `#007AFF` + `Combustible de entreno` (`14px Semibold`, `#005EC4`) | pill `Intra activo · >=1h 30m` (`#EAF3FF`/`#005EC4`, `11px Semibold`). **3 filas de timing con conector vertical fino `2px #D1D1D6` a la izquierda:**<br>1. **`Pre · 90 min antes`** (`y: 492`, `h: 52`, fondo `#F5F5F9`, `r: 12`): izq `Pre · 90 min` (`12px`, `#5A5A60`) + `Comida ligera rica en CH` (`12px`); der **`60 g CH`** (`16px Bold`, `#157A34`).<br>2. **`Intra · cada 30 min`** *(destacada, `y: 552`, `h: 62`, fondo `#EAF3FF`, borde `1px #007AFF@0.35`, `r: 12`)*: izq **`Intra-entreno`** (`13px Bold`, `#005EC4`) + `Cada 30 min · 2 geles/h (100 g total)` (`12px`, `#1C1C1E`); der **`60 g CH/h`** (`16px Bold`, `#005EC4`).<br>3. **`Post · < 45 min`** (`y: 622`, `h: 52`, fondo `#F5F5F9`, `r: 12`): izq `Post · < 45 min` (`12px`, `#5A5A60`) + `Reponer glucógeno y músculo`; der **`30 g P + 50 g CH`** (`14px Bold`, `#1C1C1E`). |
| CTA + HomeIndicator | `758..844` | Botón primario `Ir a Resumen` (`358x52`, `#0066DB`) en `y: 758`; `iOS_HomeIndicator` en `y: 831`. |

---

### 3.6. `DB_06b_Nutricion_Gimnasio` (`390x844`, Bajo `DB_05b` `(2200, 920)`, Stepper `6/6`)
* **Fondo:** `#F2F2F7` + **aurora verde nutrición** (`#C3F0D3` -> `#F2F2F7`, `h: 280`, opacidad `0.62`).
* **Caso demostrado:** **Gimnasio `Tren Superior A · 48 min` ($< 1\text{h } 30\text{m}$)** -> ajuste moderado (`+260 kcal`), foco proteico y **2 nodos de timing (`Pre` + `Post`, sin Intra-entreno)**.

| Bloque | `y`..`y2` (`h`) | Especificación exacta |
| :--- | :--- | :--- |
| Chrome + Stepper `6/6` | `0..90` | StatusBar + Stepper `6/6` activos + cerrar `X`. |
| Hero Unboxed: Presupuesto Hoy | `98..184` (`86`) | Kicker `NUTRICIÓN PARA HOY` (`#157A34`). **Izq:** **`2.620`** (`44px Bold`) + `kcal` (`18px`). **Der:** Pill `Definición · -300`. **Subtítulo:** `Ajustado a Tren Superior A (48 min · 16 series)`. |
| **Card 1: Cálculo automático** | `196..316` (`120`) | Misma estructura que `DB_06a`, pero el segmento Entreno va en **Naranja Fuerza (`#F97316`)**: Base `82%` (`#2C2C2E`) + Entreno `10%` (`#F97316`) + Banco `8%` (`#24A148`). Leyenda: `Base 2.140` | `Entreno +260` | `Banco +220`. Header derecho: `+480 kcal hoy` (`#C2410C`). |
| **Card 2: Macros objetivo** | `328..434` (`106`) | Header: `Macros objetivo` | pill `Foco proteína` (`#FFF2E6`/`#C2410C`, `11px Semibold`). 3 columnas: `Proteína` **`175 g`** (`#E02820`), `Carbos` **`285 g`** (`#24A148`), `Grasas` **`87 g`** (`#D97706`). |
| **Card 3: Combustible de entreno (2 nodos · Sin Intra)** | `446..646` (`200`) | Tarjeta `#FFFFFF`, `r: 22`, padding `14 16`. **Header:** icono rayo `#F97316` + `Combustible de entreno` (`14px Semibold`, `#C2410C`) | `48 min · Sin intra` (`12px`, `#5A5A60`). **2 filas de timing:**<br>1. **`Pre · 60 min antes`** (`y: 494`, `h: 56`, `#F5F5F9`, `r: 12`): izq `Pre · 60 min` + `Energía para series pesadas`; der **`35 g CH`** (`16px Bold`, `#157A34`).<br>2. **`Post · < 45 min`** (`y: 558`, `h: 56`, `#FFF7ED`, borde `1px #F97316@0.25`, `r: 12`): izq **`Post-entreno`** (`#C2410C`) + `Síntesis muscular óptima`; der **`35 g P + 40 g CH`** (`14px Bold`, `#1C1C1E`).<br>**Pie discreto (`y: 622`):** `Sesiones < 1h 30m no requieren carbohidratos intra-entreno.` (`11px`, `#6C6C72`). |
| Píldora Banco Semanal (1 línea) | `660..704` (`44`) | Contenedor `#F5F5F9`, `r: 14`: `Banco semanal activo: +220 kcal de reserva disponibles.` (`12px Medium`, `#5A5A60`). |
| CTA + HomeIndicator | `758..844` | Botón primario `Ir a Resumen` (`358x52`, `#0066DB`) en `y: 758`; `iOS_HomeIndicator` en `y: 831`. |

---

## 4. Actualización de Pestaña Original: `Tab_04_Nutricion` (`02_Core_Tabs`)

* **Board:** `Tab_04_Nutricion` -> ampliar altura de `1160 px` a **`1250 px`** (`390x1250`, lienzo clínico plano `#F2F2F7`, `r: 44`, con `BottomTabBar` flotante + `iOS_HomeIndicator`).
* **Orden vertical exacto:**
  1. **Header (`y: 62..106`):** `Nutrición` (`34px Bold`) + icono ajustes derecha (sin cambios).
  2. **Card 1 — `Presupuesto de hoy` (`y: 118..348`, `h: 230`):**
     * **Header:** icono manzana `#24A148` + `Presupuesto de hoy` (`15px Semibold`, `#157A34`) | **NUEVO:** pill **`Definición · -300`** (`#E6F7EC`/`#157A34`, `11px Semibold`) a la derecha.
     * **Hero cifra (`y: 160`):** `2.140 / 2.800 kcal` a la izq + `Restan 660 kcal` (`13px`, `#5A5A60`) a la der.
     * **Barra Fitia de rango óptimo (`y: 204`):** intacta (`Bajo` `#D97706` | `2.650–2.950` `#24A148` | `Alto` `#E02820`, aguja `#1C1C1E` en `2.140`).
     * **Pie desglose explícito (`y: 236`):** actualizar a **`Base 2.140 · Entreno +440 · Banco +220`** (`12px Medium`, `#5A5A60`) para visibilizar la automatización del objetivo + entreno + banco.
     * **Divisor `0.5px` + 3 Macros (`y: 260..336`):** `Proteína 142 / 170 g`, `Carbos 248 / 335 g`, `Grasas 64 / 87 g` (intactos).
  3. **Card 2 — NUEVA `Combustible de entreno` (`y: 360..508`, `h: 148`):**
     * Tarjeta `#FFFFFF`, `r: 22`, padding `14 16`.
     * **Header:** icono rayo `#007AFF` + `Combustible de entreno` (`14px Semibold`, `#005EC4`) | `Series 5x800 m · 42 min` (`12px`, `#5A5A60`).
     * **Rejilla 2 columnas (`y: 404..476`, 2 cajas `158x72`, `gap: 10`, fondo `#F5F5F9`, `r: 12`, padding `10 12`):**
       * Izq: `Pre · 60 min antes` (`11px`, `#5A5A60`) -> **`45 g CH`** (`18px Bold`, `#157A34`) -> `Energía para series` (`11px`, `#6C6C72`).
       * Der: `Post · < 45 min` (`11px`, `#5A5A60`) -> **`30 g P + 40 g CH`** (`15px Bold`, `#1C1C1E`) -> `Recuperación muscular` (`11px`, `#6C6C72`).
     * **Micro-pie (`y: 484`):** `Intra-entreno automático activado en sesiones >= 1h 30m` (`11px`, `#6C6C72`). *(Regla app: esta tarjeta completa se oculta automáticamente en días de descanso).*
  4. **Card 3 — `Balance calórico · 7 días` (`y: 520..746`, `h: 226`):** desplazar en `y`, diseño intacto.
  5. **Card 4 — `Peso corporal` (`y: 758..1138`, `h: 380`):** desplazar en `y`, diseño intacto (`73,4 kg`, `-0,3 kg/sem`, `Meta 72,0 kg`, curva + `+ Registrar peso`).
  6. **BottomTabBar flotante (`y: 1156..1218`, Nutrición activa) + `iOS_HomeIndicator` (`y: 1237..1242`).**

---

## 5. Actualización de `00_Assets` (`Assets_06_Daily_Nutrition_Components`)

Crear o ampliar lámina en `00_Assets` (`1200x680`) documentando los 3 nuevos componentes maestros reutilizables:
1. **`NutritionFormulaBar`** (2 variantes: `Running Azul #007AFF` y `Fuerza Naranja #F97316`, uniones cuadradas a ras `r: 0` dentro de cápsula `r: 6`).
2. **`FuelTimingCard`** (2 estados lado a lado: `Sesión estándar < 1h 30m [2 nodos]` y `Tirada larga >= 1h 30m [3 nodos con Intra 60 g CH/h destacado]`).
3. **`DailyStepperDynamic`** (comparativa visual de `5 rayas [Descanso]`, `6 rayas [1 sesión]` y `7 rayas [Doble sesión]`).

---

## 6. Checklist de Auditoría Visual PNG (Criterios Binarios PASS/FAIL)

Antes de cerrar la tarea y actualizar `docs/history/DESIGN_LOG.md`, Antigravity debe exportar PNG de los boards modificados/nuevos y verificar `PASS` en las 10 puertas:

| ID | Regla Binaria | Criterio de Validación |
| :--- | :--- | :--- |
| `G01` | **Boards obsoletos borrados** | `DB_06_Trends_VO2_Readiness` y `DB_07_Closing_FitnessScore` ya no existen en `01_DailyBriefing`. |
| `G02` | **Alineación espacial 2 filas** | `DB_05c` está a la derecha de `DB_05b` (`x: 2640, y: 0`); `DB_06a` exactamente debajo de `DB_05a` (`x: 1760, y: 920`); `DB_06b` exactamente debajo de `DB_05b` (`x: 2200, y: 920`); nada debajo de `DB_05c`. |
| `G03` | **Stepper diferencial visible** | `DB_05c_Dia_Descanso` tiene exactamente **5 rayas (`5/5`)**, mientras `DB_01..DB_05b` y `DB_06a/b` tienen **6 rayas**. |
| `G04` | **`DB_01` sin grasa** | `Fitness Score` horizontal visible arriba, `Constancia semanal` tiene **0 texto/barra debajo de las 7 esferas**, y `Condiciones para correr` no existe. |
| `G05` | **`DB_04` sin duplicación** | `Predisposición 82/100` está en Hero superior con barra 5 zonas, `Productivo` + `Foco de carga` debajo, y la gráfica antigua `Carga aguda 7D` no existe. |
| `G06` | **Aurora verde Nutrición** | `DB_05c`, `DB_06a` y `DB_06b` aplican degradado superior `#C3F0D3 -> #F2F2F7` coherente con el tratamiento de `DB_02` y `DB_03`. |
| `G07` | **Intra-entreno evidente** | En `DB_06a` el bloque `Intra-entreno · 60 g CH/h` destaca visualmente en azul suave; en `DB_06b` no aparece Intra-entreno. |
| `G08` | **Uniones cuadradas limpias** | La barra segmentada de `Cálculo automático` en `DB_06a/b` usa uniones interiores a `90°` sin cortes semicirculares. |
| `G09` | **`Tab_04_Nutricion` íntegra** | Muestra pill `Definición · -300`, pie `Base 2.140 · Entreno +440 · Banco +220`, nueva tarjeta `Combustible de entreno`, `Balance calórico`, `Peso corporal` y `BottomTabBar` sin solapes. |
| `G10` | **Zero Overflow & Tildes** | `overflow: []` en los 9 boards de `01_DailyBriefing` y en `Tab_04_Nutricion`; `iOS_HomeIndicator` presente en todos; ortografía española impecable. |