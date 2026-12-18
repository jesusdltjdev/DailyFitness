# SPEC DE REDISEÑO — `Tab_03c_Entrenamiento_Progresion`, `DB_06_Trends_VO2_Readiness` y Variantes VO2 Dial (`00_Assets`)

> **Destino en repo:** `docs/design/REDESIGN_PROGRESSION_DB06.md` (este documento)  
> **Consumidor:** Antigravity (Penpot MCP — `storage.dfSpec`, Apple Light Mode iOS 26)  
> **Estado:** Histórico: ejecutado en Penpot (nov 2026); la fuente vigente es el archivo de Penpot y `PENPOT_MCP_PLAYBOOK.md`  
> **Dataset consistente:** `Carlos` · `Vie, 27 nov` · `390 px` ancho · `borderRadius: 44` · `clipContent: true` · `marginX: 16` (`contentW: 358`) · `iOS_HomeIndicator` (`#C7C7CC`, `134x5`, `r: 2.5`)

---

## 1. Resumen Ejecutivo de Cambios (Delta vs. Estado Actual)

| Pantalla / Lámina | Qué se elimina | Qué se introduce / rediseña |
| :--- | :--- | :--- |
| **`00_Assets` (`Assets_05_VO2_Dial_Variants`)** | Anillo azul simple de progreso | Lámina comparativa con **3 variantes del Dial VO2 Max ($315^\circ$ Garmin + $45^\circ$ base gris + marcador "pelota")**: **V1 Sólida (por defecto)**, **V2 Gradiente Completo (1A)** y **V3 Pastel + Transición Activa (1B)** para inspección visual directa. |
| **`Tab_03c_Entrenamiento_Progresion`** | 1) Fatiga arriba del todo con 3 porcentajes contradictorios.<br>2) Las 4 cajas de predicción (`5K / 10K / 21K / 42K`) y copy contradictorio (`Tendencia estable`).<br>3) Filas de 1RM absoluto (`Press de banca / Sentadilla / Peso muerto`).<br>4) Eje X críptico `S42–S47`. | **Nuevo orden vertical:**<br>1. **VO2 Max Hero** (Dial $315^\circ$ + cifra gigante + gráfica real de tendencia 8–12 sem).<br>2. **Volumen semanal de running** (cifra grande arriba + fechas humanas + tramo pendiente).<br>3. **Progresión de fuerza** (Heatmap 7D + rejilla `2x2` en 4 bloques anatómicos con `%` de fuerza relativa por ecuación peso/reps + micro-sparklines).<br>4. **Carga y fatiga combinada** (Remake con 2 carriles *watchOS Vitals* + pie accionable). |
| **`DB_06_Trends_VO2_Readiness`** | Anillo azul simple, línea recta de tendencia y texto `Edad Fitness: 24 años`. | **Dial VO2 Max $315^\circ$ Hero arriba a la izquierda** (misma variante por defecto V1), derecha limpia (`Superior`, `+1,2 (30D)`, `Top 10% · Tu edad` y mini-curva con transición de color). Se conserva la tarjeta de **Predisposición (`82/100`)** debajo. |

---

## 2. Instrumento Nuevo: `VO2MaxDial315` (3 Variantes para Comparativa Visual)

### 2.1. Geometría Base Común (Exacta para SVG en Penpot)

* **Sistema angular SVG:** `$0^\circ$` = 3 en punto (`+x`), `$90^\circ$` = 6 en punto (`+y`, abajo), sentido horario.
* **Círculo completo cerrado ($360^\circ$):**
  * **Base neutra inferior ($45^\circ$):** de `$67.5^\circ$` a `$112.5^\circ$` (centrada exactamente en `$90^\circ$`), color `#E5E5EA`.
  * **Espectro Garmin activo ($315^\circ$):** de `$112.5^\circ$` en sentido horario hasta `$427.5^\circ$` (`$67.5^\circ$`), dividido en **5 zonas iguales de `$63^\circ$`**:
    1. **Deficiente:** `$112.5^\circ \to 175.5^\circ$` — `#E02820` (Rojo)
    2. **Aceptable:** `$175.5^\circ \to 238.5^\circ$` — `#D97706` (Naranja)
    3. **Bueno:** `$238.5^\circ \to 301.5^\circ$` — `#24A148` (Verde)
    4. **Excelente:** `$301.5^\circ \to 364.5^\circ$` (`$4.5^\circ$`) — `#007AFF` (Azul)
    5. **Superior:** `$4.5^\circ \to 67.5^\circ$` — `#9333EA` (Morado)
* **Tamaños oficiales:**
  * **Hero (`Tab_03c`):** `148x148 px`, `r = 62`, `strokeWidth = 11`. Centro: `54` (`42 px`, Bold 700, `#1C1C1E`, `tracking: -0.04em`, `tabular-nums`), `mL/kg` (`12 px`, Medium 500, `#6C6C72`), `Superior` (`12 px`, Semibold 600, `#7E22CE`).
  * **Compacto (`DB_06`):** `118x118 px`, `r = 49`, `strokeWidth = 9`. Centro: `54` (`34 px`, Bold 700, `#1C1C1E`), `mL/kg` (`11 px`, `#6C6C72`).
* **Marcador de posición ("la pelota"):**
  * Posición para `VO2 Max = 54` (entrado ~25% en zona Superior): ángulo `$\theta = 4.5^\circ + 0.25 \times 63^\circ = 20.25^\circ$`.
  * Coordenadas: `$x = cx + r \cos(20.25^\circ)$`, `$y = cy + r \sin(20.25^\circ)$`.
  * Estilo: círculo exterior blanco `#FFFFFF` (`r = 8.5` en Hero / `r = 7` en Compacto) con sombra suave (`0 2 5 #000000@0.22`) + núcleo interior `#9333EA` (`r = 5.5` en Hero / `r = 4.5` en Compacto).

### 2.2. Las 3 Variantes a Renderizar en `Assets_05_VO2_Dial_Variants`

> **Regla de despliegue:** Usar **V1 (Sólida)** en `Tab_03c` y `DB_06` por defecto para máxima coherencia con la barra VHR 4 zonas y la barra Readiness 5 zonas. Renderizar **V1, V2 y V3 lado a lado** en `Assets_05_VO2_Dial_Variants` (`1080x420 px` en `00_Assets`) para evaluación visual del Director de Diseño.

| Variante | Nombre en `00_Assets` | Tratamiento visual del arco `$315^\circ$` | Nota técnica Penpot SVG |
| :--- | :--- | :--- | :--- |
| **V1 (Default)** | `V1 · Sólido Calibrado` | **5 arcos sólidos separados por cortes nítidos de `$2^\circ$`** (`stroke-linecap="butt"`). Base inferior `$45^\circ$` en `#E5E5EA` también separada por `$2^\circ$` en ambos extremos. Pelota blanca/morada en `$20.25^\circ$`. | 6 elementos `<path>` exactos. Cero artefactos, máxima nitidez de instrumento clínico. |
| **V2 (Opción 1A)** | `V2 · Espectro Continuo` | Los `$315^\circ$` forman un **espectro continuo fusionado** sin cortes entre los 5 colores de Garmin (`#E02820 → #D97706 → #24A148 → #007AFF → #9333EA`), manteniendo únicamente los cortes limpios contra la base gris de `$45^\circ$`. | SVG 1.1 no soporta `conicGradient`: construir con **5 arcos contiguos** usando `<linearGradient>` orientados según la tangente de cada tramo de `$63^\circ$` (o 30 micro-segmentos interpolados RGB) para transición sin costuras. |
| **V3 (Opción 1B)** | `V3 · Pastel + Cambio Gradual` | Los `$315^\circ$` muestran las 5 zonas Garmin en **pastel suave** (`#FCDAD8`, `#FCE8CC`, `#D6F2DE`, `#D6E9FF`, `#EEDBFF`) como referencia silenciosa, y **solo el tramo de progreso reciente** (desde el nivel anterior Azul `$332^\circ$` hasta la pelota en Morado `$20.25^\circ$`) se superpone con un **arco brillante en gradiente `#007AFF → #9333EA`** (`stroke-linecap="round"` en inicio). | 5 `<path>` pastel base + 1 `<path>` superior con `<linearGradient>` tangencial `#007AFF → #9333EA` rematado por la pelota. |

---

## 3. Especificación de Lógica y UI: Progresión de Fuerza Relativa (Gimnasio)

### 3.1. Fórmula Matemática de Fuerza Relativa (NO Volumen de Series)

El sistema mide **ganancia real de fuerza**, nunca cantidad de series basura:

1. **Mejor serie efectiva por ejercicio (`Top-Set e1RM`, fórmula de Epley acotada a `$1 \le \text{reps} \le 12$`):**
   $$e1RM = \text{peso} \times \left(1 + \frac{\min(\text{reps}, 12)}{30}\right)$$
   * *Ejemplo verificable:* Semana A `$100\text{ kg} \times 2 \implies e1RM = 106,7\text{ kg}$`. Semana B `$95\text{ kg} \times 8 \implies e1RM = 120,3\text{ kg}$`. Resultado: **`+12,8%` de mejora en fuerza** (aunque el peso en barra bajase `$5\text{ kg}$`).
2. **Delta relativo por ejercicio (ventana móvil 30D vs. línea base anterior 30D):**
   $$\Delta_{\text{ej}} = \frac{e1RM_{\text{actual}} - e1RM_{\text{base}}}{e1RM_{\text{base}}} \times 100$$
3. **Agregación por grupo anatómico (4 secciones, Opción 3A):**
   * Cada grupo promedia el `$\Delta_{\text{ej}}$` de los ejercicios que **ese usuario concreto realiza** dentro del grupo (sin exigir Press de banca, Sentadilla ni Peso muerto):
     1. **Pecho y Hombro** *(presses, aperturas, elevaciones, fondos)*
     2. **Espalda** *(jalones, remos, dominadas, face pulls)*
     3. **Pierna** *(prensa, sentadilla, zancadas, femoral, hip thrust, gemelo)*
     4. **Brazos y Core** *(bíceps, tríceps, planchas, crunch, accesorios)*
   * **Índice global en cabecera:** media ponderada de los 4 grupos (`+6,8% · 30D`).
   * **Serie temporal del micro-sparkline:** 4 puntos semanales (`S-3, S-2, S-1, Hoy`) con la evolución normalizada del `e1RM` medio de ese grupo.

### 3.2. Geometría de la Tarjeta `Progresión de fuerza` (`Tab_03c`)

* **Contenedor:** Tarjeta `#FFFFFF`, `w: 358`, `br: 22`, `padding: 16`.
* **Cabecera:** Icono `Ic_dumbbell` (`#F97316`) + `Progresión de fuerza` (`15 px`, Semibold, `#C2410C`) | Derecha: píldora `#E9F8EE` con texto `#157A34` **`+6,8% · 30D`**.
* **Bloque 1 — Heatmap 7D:** Silueta dual `Frontal` + `Posterior` actual (`h: 146 px`), con pie sutil `Estímulo últimos 7 días` (`11 px`, `#6C6C72`) centrado.
* **Divisor:** `0.5 px`, `#E5E5EA`, margen vertical `12 px`.
* **Bloque 2 — Rejilla `2x2` de Fuerza Relativa (Opción 4C):**
  * 4 celdas de `158x72 px` (`gapX: 10`, `gapY: 10`), fondo `#F5F5F9`, `br: 14`, `padding: 11 12`.
  * Estructura interna de cada celda:
    * **Fila superior:** Nombre del grupo (`12 px`, Medium 500, `#3A3A3C`, 1 línea) + chevron sutil `›` (`#AEAEB2`, indicando que al pulsar abre los ejercicios de ese grupo).
    * **Fila inferior (`flex-between`, alineada a base):**
      * Izquierda: Delta `%` en `tabular-nums` (`20 px`, Bold 700; verde `#157A34` si `$\ge +3\%$`, `#1C1C1E` si estable entre `$-1\%$` y `$+2.9\%$`, ámbar `#B45309` si negativo).
      * Derecha: **Micro-sparkline Bezier (`54x22 px`)** de 4 semanas (`strokeWidth: 2`, gradiente de área al `14%`, punto final `r: 2.5`).
  * **Datos demo (`Carlos`):**
    1. `Pecho y Hombro` → **`+8,2%`** (verde `#157A34`, curva ascendente `#24A148`)
    2. `Espalda` → **`+5,4%`** (verde `#157A34`, curva ascendente `#24A148`)
    3. `Pierna` → **`+11,0%`** (verde `#157A34`, curva marcada `#24A148` + micro-punto dorado/coral o etiqueta sutil)
    4. `Brazos y Core` → **`+1,2%`** (neutro `#1C1C1E`, curva casi plana `#8E8E93`)
* **Pie de tarjeta (1 línea):** `Fuerza estimada (peso × reps) · vs. hace 30 días` (`11 px`, `#6C6C72`, margen superior `10 px`).

---

## 4. Blueprint Exacto: `Tab_03c_Entrenamiento_Progresion`

* **Board:** `Tab_03c_Entrenamiento_Progresion` · `390 x 1340 px` (ajustar altura final con `paddingBottom: 112 px` para librería `BottomTabBar`) · Fondo `#F2F2F7` (sin aurora) · `hasBottomTabBar: true` (activo: `Entreno`).
* **Cabecera fija (`y: 0..146`):** StatusBar (`y: 0..54`) + Large Title `Entrenamiento` (`34 px`, Bold) + botón ajustes circular derecha + Segmented Control `Plan | Progresión` (`Progresión` activo).

### Orden Vertical Exacto de Tarjetas (`gap: 14 px`, `x: 16`, `w: 358`)

#### Tarjeta 1 — Hero `VO2 Max` (`h ~ 326 px`)
* **Cabecera:** Icono `Ic_vo2` (`#007AFF`) + `VO2 Max` (`15 px`, Semibold, `#005EC4`) | Derecha: píldora `#F3E8FF` texto `#7E22CE` **`Superior`**.
* **Mitad superior (Hero dial + metadatos subordinados, `h: 152 px`):**
  * Izquierda (`x: 14`): **`VO2MaxDial315` (V1 Sólida, `148x148 px`)** con `54` grande, `mL/kg` y `Superior` dentro, pelota en `$20.25^\circ$`.
  * Derecha (`x: 176`, centrado verticalmente con el dial, `gap: 8`):
    * Píldora verde `#E9F8EE` / `#157A34`: **`↗ +1,2 mL/kg`** (`13 px`, Semibold)
    * Subtítulo: `Últimos 30 días` (`12 px`, `#6C6C72`)
    * Separador corto `0.5 px #E5E5EA`
    * Etiqueta secundaria: **`Top 10%`** (`14 px`, Semibold, `#1C1C1E`) + `para tu edad` (`12 px`, `#6C6C72`)
* **Divisor:** `0.5 px #E5E5EA`.
* **Mitad inferior — Gráfica de Tendencia VO2 Max (`h: 118 px`):**
  * Título mini izquierda: `Tendencia · 12 semanas` (`12 px`, Medium, `#6C6C72`).
  * Eje Y a la derecha: `56`, **`53`** (destacado en `#7E22CE`, línea horizontal punteada fina marcando el umbral `Superior`), `50`.
  * Eje X inferior: `Sep`, `Oct`, `Nov`, **`Hoy`** (`11 px`, `#6C6C72`, `Hoy` en `#1C1C1E` Bold).
  * **Curva Bezier suave (`strokeWidth: 2.5`):** recorre `51,8 → 52,1 → 52,6 → 52,9 → 53,4 → 53,8 → 54,0`. **Gradiente horizontal en el trazo:** `#007AFF` (Azul Excelente) mientras está bajo `53`, transicionando suavemente a `#9333EA` (Morado Superior) al cruzar el umbral `53`, con área degradada sutil (`12% → 0%`) debajo y punto final `#9333EA` con halo blanco.

#### Tarjeta 2 — `Volumen semanal de running` (`h ~ 228 px`)
* **Cabecera:** Icono `Ic_run` (`#007AFF`) + `Volumen semanal de running` (`15 px`, Semibold, `#005EC4`) | Derecha: `Últimas 6 sem.` (`12 px`, `#6C6C72`).
* **Bloque numérico superior (`marginTop: 6`):**
  * Izquierda (*mixed-baseline*): **`38,4`** (`28 px`, Bold, `#1C1C1E`, `tabular-nums`) + `km` (`15 px`, Medium, `#6C6C72`).
  * Derecha: píldora `#EAF3FF` / `#005EC4` **`96% meta`**.
* **Gráfica de barras SwiftUI Charts (`h: 112 px`):**
  * Eje Y derecho: `50`, **`40`** (azul `#005EC4`, línea punteada horizontal de meta semanal), `20`, `0`.
  * 6 barras redondeadas (`br: 6`, `w: 26`):
    * Semanas pasadas (`19 oct`, `26 oct`, `2 nov`, `16 nov`): azul suave `#8CC1FF`.
    * Semana cumplida (`9 nov`, `41,5 km`): azul vivo `#007AFF` + punto azul encima.
    * **Semana actual (`Hoy`):** fondo cápsula `#EAF3FF`, barra sólida `#007AFF` hasta `38,4 km` + tramo superior con borde punteado `#007AFF` (`strokeDasharray: 3 3`) hasta `46,2 km` (volumen planificado con el entreno pendiente).
  * **Eje X humano (prohibido `S42–S47`):** `19 oct` · `26 oct` · `2 nov` · `9 nov` · `16 nov` · **`Hoy`**.
* **Pie (1 línea):** `38,4 km hechos · 7,8 km pendientes hoy` (`11 px`, `#6C6C72`).

#### Tarjeta 3 — `Progresión de fuerza` (`h ~ 396 px`)
* Especificación íntegra de la **Sección 3.2** (Cabecera + `+6,8% · 30D` + Heatmap 7D + Rejilla `2x2` Opción 4C con `Pecho y Hombro`, `Espalda`, `Pierna`, `Brazos y Core` + pie de fórmula relativa).

#### Tarjeta 4 — Remake `Carga y fatiga combinada` (`h ~ 172 px`)
* **Cabecera:** Icono `Ic_trend` (`#157A34`) + `Carga y fatiga combinada` (`15 px`, Semibold, `#157A34`) | Derecha: píldora `#E9F8EE` / `#157A34` **`Equilibrada`**.
* **Eje de referencia mini:** `Baja` (izq.) · `Zona óptima` (centro) · `Alta` (der.) (`10 px`, `#8E8E93`).
* **2 Carriles estilo *watchOS Vitals* (coherentes con `DB_04`):**
  1. **Carga Cardio (Running):**
     * Fila etiquetas: `Carga Cardio` (`13 px`, Medium, `#1C1C1E`) | Derecha: **`Moderada`** (`13 px`, Semibold, `#005EC4`) + `· Ratio 1,12` (`12 px`, `#6C6C72`).
     * Carril: pista `#EFEFF4` (`h: 6`, `br: 3`) + cápsula óptima pastel opaca `#DCEBFF` (`x: 32%..68%`, `h: 12`, `br: 6`, sin borde) + punto indicador `#007AFF` (`r: 5.5` con halo blanco `2 px`) en `54%`.
  2. **Fatiga Muscular / SNC (Gym):**
     * Fila etiquetas: `Fatiga Muscular / SNC` (`13 px`, Medium, `#1C1C1E`) | Derecha: **`Baja`** (`13 px`, Semibold, `#C2410C`) + `· sRPE 310` (`12 px`, `#6C6C72`).
     * Carril: pista `#EFEFF4` (`h: 6`, `br: 3`) + cápsula óptima pastel opaca `#FFE8D6` (`x: 32%..68%`, `h: 12`, `br: 6`, sin borde) + punto indicador `#F97316` (`r: 5.5` con halo blanco `2 px`) en `38%`.
* **Pie accionable (1 línea, `marginTop: 10`, fondo `#F5F5F9`, `br: 10`, `padding: 8 10`):**
  * Punto verde `#24A148` + **`Buen margen · Apto para sesión exigente`** (`12 px`, Medium, `#1C1C1E`).

---

## 5. Blueprint Exacto: `DB_06_Trends_VO2_Readiness`

* **Board:** `DB_06_Trends_VO2_Readiness` · `390 x 844 px` · Fondo `#F2F2F7` con aurora superior muy sutil (azul/violeta `0.09` opacidad, `h: 220 px`) · `hasBottomTabBar: false` · `iOS_HomeIndicator` inferior.
* **Arquitectura vertical exacta (`y: 0..844`):**
  1. **Chrome + Progreso (`y: 0..92`):** StatusBar + barra de pasos `6/8` + botón `×` circular derecha.
  2. **Cabecera unboxed (`y: 102..162`, `x: 16`):**
     * Eyebrow: `TENDENCIAS Y PREDISPOSICIÓN` (`11 px`, Semibold, uppercase, `tracking: 0.06em`, `#6C6C72`).
     * Title 1: **`Capacidad en ascenso`** (`28 px`, Bold 700, `#1C1C1E`, `tracking: -0.02em`).
  3. **Tarjeta 1 — VO2 Max Hero (`y: 178..344`, `h: 166 px`, `w: 358`, `#FFFFFF`, `br: 22`, `padding: 16`):**
     * **Izquierda (`x: 16`, centrado vertical):** **`VO2MaxDial315` Compacto (V1 Sólida, `118x118 px`)** con `54` (`34 px` Bold) y `mL/kg` en centro + pelota en `$20.25^\circ$`.
     * **Derecha (`x: 152`, `w: 190`):**
       * Fila 1: Píldora **`Superior`** (`#F3E8FF` / `#7E22CE`, `12 px`, Semibold) + **`Top 10%`** (`12 px`, Medium, `#6C6C72`, alineado derecha).
       * Fila 2 (`marginTop: 8`): **`↗ +1,2`** (`16 px`, Bold, `#157A34`, `tabular-nums`) + `en 30 días` (`13 px`, `#6C6C72`).
       * Fila 3 (`marginTop: 12`): **Mini-curva Bezier de tendencia (`186x44 px`)** con línea punteada sutil de umbral `53`, trazo con gradiente `#007AFF → #9333EA` (`strokeWidth: 2.5`), relleno suave al `12%` y punto final morado con halo blanco.
     * **Eliminado explícitamente:** `Edad Fitness: 24 años` (permanece solo en `Tab_02_Salud`).
  4. **Tarjeta 2 — Predisposición (`Readiness`) (`y: 360..626`, `h: 266 px`, `w: 358`, `#FFFFFF`, `br: 22`, `padding: 16`):**
     * Se mantiene íntegra la versión validada actual: cabecera `⚡ Predisposición (Readiness)` + `Alta`, cifra **`82`** `/100`, barra Garmin de 5 zonas con aguja en `82 · Alto` (`0` / `50 · Mod.` / `82 · Alto` / `100`), divisor y rejilla `2x2` (`Sueño 86`, `VHR 84`, `Carga aguda 78`, `SNC 88`).
  5. **Píldora de síntesis (`y: 642..688`, `h: 46 px`, `#E9F8EE`, `br: 16`):**
     * Texto 1 línea: **`Ventana óptima para asimilar alta intensidad.`** (`13 px`, Semibold, `#157A34`).
  6. **Dock CTA inferior (`y: 752..808`, `h: 56 px`, `w: 358`, `br: 999`, `#0066DB`):**
     * Botón primario **`Ver Fitness Score`** (`16 px`, Semibold, `#FFFFFF`).

---

## 6. Checklist Binario de Aceptación PNG (Antigravity QA)

Antes de cerrar el sprint en Penpot, verificar `PASS` en todas las puertas:

1. **`P01` — 3 Variantes visibles:** `Assets_05_VO2_Dial_Variants` muestra `V1 Sólido`, `V2 Espectro Continuo` y `V3 Pastel + Transición` al mismo tamaño (`148x148`), con base gris de `$45^\circ$` abajo y pelota exactamente en `$20.25^\circ$`.
2. **`P02` — Cero predicciones de carrera:** Ninguna mención a `5K`, `10K`, `21K` o `42K` en `Tab_03c`.
3. **`P03` — Cero contradicciones de copy:** No existe `Tendencia estable` junto a `+1,2`.
4. **`P04` — Orden vertical exacto en `Tab_03c`:** `VO2 Max` $\to$ `Volumen Running` $\to$ `Progresión de fuerza` $\to$ `Carga y fatiga combinada`.
5. **`P05` — Fechas humanas en Running:** Eje X usa `19 oct · 26 oct · 2 nov · 9 nov · 16 nov · Hoy` (cero `S42–S47`).
6. **`P06` — 4 secciones anatómicas 3A:** `Pecho y Hombro`, `Espalda`, `Pierna`, `Brazos y Core` en rejilla `2x2` con `%` y micro-sparkline (cero `Press de banca / Sentadilla / Peso muerto` y cero mención a "series" como métrica de progreso).
7. **`P07` — Remake Fatiga:** Sin los 3 porcentajes antiguos (`62% / 44% / 78%`); usa 2 carriles *watchOS Vitals* con cápsula pastel sin borde + pie accionable de 1 línea.
8. **`P08` — `DB_06` limpio:** Dial `118x118` arriba a la izquierda, sin `Edad Fitness`, mini-curva azul→morado sin solapar textos y altura clavada en `844 px` con `overflow: []`.
9. **`P09` — Consistencia de chrome:** `iOS_HomeIndicator` `#C7C7CC` en ambas pantallas; `BottomTabBar` presente en `Tab_03c` y ausente en `DB_06`.