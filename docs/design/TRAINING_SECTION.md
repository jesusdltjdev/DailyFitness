# SPEC DE REDISEÑO — Constancia Semanal (Strava), Análisis de Carrera Completo y Mapa GPS Maximizable

> **Destino en repo:** `docs/design/TRAINING_SECTION.md` (este documento)  
> **Consumidor:** Antigravity (Penpot MCP — `storage.dfSpec`, Apple Light Mode iOS 26)  
> **Estado:** Histórico: ejecutado en Penpot (nov 2026); la fuente vigente es el archivo de Penpot y `PENPOT_MCP_PLAYBOOK.md`  
> **Decisiones cerradas:** `1A` (2 KPIs en paralelo bajo cada gráfica) · `2A` (5 primeros parciales + `Ver los 11 parciales ›`) · `3B` (Mapa maximizado 100 % limpio sin píldora inferior) · `4B` (Hero `8 semanas` + `Mejor: 14 sem` sin subtítulo explicativo)  
> **Dataset consistente:** `Carlos` · `Vie, 27 nov` · `390 px` ancho · `borderRadius: 44` · `clipContent: true` · `marginX: 16` (`contentW: 358`) · `iOS_HomeIndicator` (`#C7C7CC`, `134x5`, `r: 2.5`)

---

## 1. Resumen Ejecutivo de Cambios (Delta vs. Estado Actual)

| Pantalla / Lámina | Qué se elimina | Qué se introduce / rediseña |
| :--- | :--- | :--- |
| **`Detail_Calendario_Constancia`** (`02_Core_Tabs`) | `12 días seguidos`, barra duplicada `18 de 20 · 90%`, estado rojo `Omitido` (día `26` y leyenda) | Hero semanal estilo Strava: **`8 semanas`** + `Mejor: 14 sem` (sin subtítulo ni avisos de ruptura); calendario sin rojo (`4` estados en leyenda: `Running`, `Fuerza`, `Doble`, `Hoy`). |
| **`DB_01_Greeting_Calendar` & `Tab_01_Home`** | Símbolo **`×` rojo** en jueves de `Constancia semanal`, píldora `Meta · 2/5` / `Racha · 12 d` | Píldora **`8 semanas`** + tira `L–D` con solo **3 estados** (`Completado` verde `✓`, `Hoy` aro azul, `Neutro/Descanso` gris suave). |
| **`Detail_Sesion_Running_Rapida`** (`02_Core_Tabs`) | Píldora `10,42 km` dentro del mapa, métrica `Cadencia` en rejilla 3×2, tarjeta combinada única `Ritmo y FC` | Mapa interactivo limpio con botón **Maximizar** arriba-derecha; 3×2 con **`Calorías 684 kcal`**; **`Parciales`** (5 km + `Ver los 11 parciales ›`); **5 gráficas idénticas** (`FC`, `Ritmo`, `Cadencia`, `Desnivel`, `Potencia`) con 2 KPIs en paralelo al pie. |
| **`Detail_Mapa_GPS_Fullscreen`** (`02_Core_Tabs` — **NUEVO**) | — | Vista full-bleed `390×844` 100 % limpia abajo; arriba controles Liquid Glass: **`×`** izq., **`Capas` (`Mapa | Satélite`)** + **`Brújula dinámica`** der. |
| **`00_Assets`** (`Assets_04` + nuevo bloque) | Estado `× rojo / Omitido` en `Constancia` y nodos de calendario | Plantilla maestra **`RunMetricChartCard`** (`358×224`) + controles flotantes de mapa (`MapMaximizeBtn`, `MapLayersToggle`, `DynamicCompassBtn`). |

---

## 2. Regla de Producto — Racha Semanal estilo Strava (Cero Culpa)

* **Unidad:** **Semanas seguidas** de consistencia (`L–D`).
* **Criterio de mantenimiento:** Completar **al menos 1 actividad** (Running o Gimnasio) en la semana natural (`L–D`) suma **`+1 semana`**.
* **Sin penalización visual:**
  * **PROHIBIDO** usar cruces rojas (`×`), aros rojos o la palabra `Omitido` en cualquier vista de constancia o calendario.
  * **PROHIBIDO** lanzar alertas, banners o mensajes visuales el día que se pierde la racha.
  * Los días sin actividad (descanso planificado o libre) se muestran siempre en gris neutro calmado (`#F2F2F7`).

---

## 3. Especificación Milimétrica — Bloque Constancia

### 3.1. `Detail_Calendario_Constancia` (`390×1060`, `02_Core_Tabs`, `hasBottomTabBar: false`)

* **Fondo:** `#F2F2F7` (clínico plano, sin aurora).

| Bloque | `y`..`y2` (`h`) | Especificación exacta |
| :--- | :--- | :--- |
| Chrome + NavBar | `0..100` | StatusBar `#1C1C1E` (`0..54`); NavBar `unboxed` (`62..100`): `‹ Resumen` (`17px #005EC4`) \| `Constancia` (`17px Semibold #1C1C1E`) \| `Nov 2026` (`13px #6C6C72`). |
| **Card 1: Hero Racha Semanal (4B)** | `112..210` (`98`) | Tarjeta `#FFFFFF`, `r: 22`, `pad: 16`. **Fila superior (`y: 128`):** kicker `RACHA ACTIVA` (`11px Bold #005EC4`, tracking `+0.65`) izq. \| pill `Mejor: 14 sem` (`#EAF3FF`, `#005EC4`, `12px Semibold`, `h: 26, r: 13`) der. **Cifra Hero (`y: 156`):** **`8`** (`42px Bold #000000`, `-1.3px`, `tabular-nums`) + **`semanas`** (`18px Medium #5A5A60`, *mixed-baseline*). **Cero barra inferior, cero subtítulo extra.** |
| **Card 2: Calendario `Noviembre 2026`** | `222..582` (`360`) | Tarjeta `#FFFFFF`, `r: 22`, `pad: 16`. Header `Noviembre 2026` (`17px Bold`) + flechas `< >`. Cabecera `L M X J V S D` (`11px #6C6C72`). Rejilla `1..30` (`Ø 32 px`): Running `#007AFF`, Fuerza `#F97316`, Doble (`#007AFF` interior + aro exterior `2.5px #F97316`), **día `26` cambiado de rojo a neutro `#F2F2F7` texto `#5A5A60`** (igual que `4, 9, 16, 25`), día `27` (`Hoy`) aro `2px #007AFF` sobre `#FFFFFF`. **Leyenda (`y: 554`, 4 ítems):** `• Running` · `• Fuerza` · `• Doble` · `○ Hoy` (**sin `Omitido`**). |
| Par Bento 1 (`2×1`) | `594..718` (`124`) | `173×124` (`gap: 12`): `Distancia nov.` **`142 km`** (`+14% vs octubre`) \| `Sesiones` **`18 / 20`** (`11 run · 7 fuerza`). |
| Par Bento 2 (`2×1`) | `730..854` (`124`) | `173×124` (`gap: 12`): `Tiempo activo` **`19h 40m`** (`4,9 h por semana`) \| `Cumplimiento` **`90%`** (pill `Óptima`). |
| Card 5: `Últimas sesiones` | `866..1026` (`160`) | Header `Últimas sesiones` \| `Esta semana` + 3 filas (`0.5px` divisores): `Mar 24 · Rodaje aeróbico Z2`, `Lun 23 · Tren Inferior B`, `Dom 22 · Tirada larga Retiro`. |
| Aire + HomeIndicator | `1026..1060` | `iOS_HomeIndicator` (`#C7C7CC`, `134×5`) en `y: 1047`. |

### 3.2. Tarjeta Compacta `Constancia semanal` (`DB_01_Greeting_Calendar`, `Tab_01_Home` y `Assets_04`)

* **Cabecera:** check verde `#24A148` + `Constancia semanal` (`15px Semibold #1C1C1E`) \| pill derecha **`8 semanas`** (`#EAF3FF`, `#005EC4`, `12px Semibold`, `h: 24, r: 12`).
* **7 esferas `L–D` (`Ø 34 px`, `0` cruces rojas, solo 3 estados):**
  * **Completado (`L`, `M`):** círculo `#24A148` + `✓` blanco (`2px` stroke), letra `#1C1C1E` Bold.
  * **Neutro / Descanso (`X`, `J` [antes `×` roja], `D`):** círculo `#F2F2F7` con trazo interior `0.5px #E5E5EA` y guion sutil `#AEAEB2` (sin ningún elemento rojo), letra `#6C6C72`.
  * **Hoy (`V`):** fondo `#EAF3FF`, aro `2px #007AFF`, punto central `Ø 8px #007AFF`, letra `V` en `#005EC4` Bold.
  * **Futuro planificado (`S`):** fondo `#FFFFFF`, aro punteado `1.25px #C7C7CC`, letra `#6C6C72`.

---

## 4. Especificación Milimétrica — Análisis de Carrera (`Detail_Sesion_Running_Rapida`)

* **Board:** `Detail_Sesion_Running_Rapida` (`390×2076`, `02_Core_Tabs`, `br: 44`, `clipContent: true`, `hasBottomTabBar: false`).
* **Fondo:** `#F2F2F7` (sin aurora).

### 4.1. Plantilla Maestra Reutilizable: `RunMetricChartCard` (`358×224 px`)

Las **5 gráficas de análisis** (`Frecuencia cardíaca`, `Ritmo`, `Cadencia`, `Desnivel`, `Potencia`) DEBEN instanciar exactamente esta geometría idéntica para máxima coherencia visual:

```text
┌──────────────────────────────────────────────────────────┐  h: 224, r: 22, #FFFFFF, pad: 16
│ [Icon 15px] Título de métrica               Unidad/Meta  │  +16..+38 (h: 22, AppleCardHeader)
│                                                          │
│  ┌─────────────────────────────────────────────┬──────┐  │  +48..+156 (h: 108, SwiftChart_Line_SVG)
│  │  (4 rejillas 0.5px #E5E5EA, curva 2px +     │ max  │  │  Plot: w: 290 | Eje Y der: w: 36 (11px #6C6C72)
│  │   área degradada 16% -> 0% en color propio) │ mid  │  │  Eje X: 0 km · 5 km · 10 km (11px #6C6C72)
│  │                                             │ min  │  │
│  └─────────────────────────────────────────────┴──────┘  │
│ ──────────────────────────────────────────────────────── │  +164 (divisor horizontal 0.5px #E5E5EA)
│  Etiqueta KPI 1             │  Etiqueta KPI 2            │  +174..+212 (h: 38, 2 columnas 162px + divisor
│  Valor KPI 1 (17px Bold)    │  Valor KPI 2 (17px Bold)   │   vertical 0.5px #E5E5EA de h: 30 en x: 179)
└──────────────────────────────────────────────────────────┘