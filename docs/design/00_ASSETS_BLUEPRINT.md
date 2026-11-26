# Blueprint de Penpot — Página `00_Assets` y Estructura de Archivo (DailyFitness)

> **Estado:** Activo (v1.0 — 2026-11-26)  
> **Área:** Diseño / Penpot MCP  
> **Fuentes de Verdad:** `docs/frontend/04-UI_UX_GUIDELINES.md` (v2.4) y `assets/design-tokens/dailyfitness.tokens.json`

---

## 1. Arquitectura de Páginas del Archivo en Penpot

El archivo maestro de Penpot de **DailyFitness** se organiza exactamente en **3 páginas** (resolución móvil base iOS: **`390 × 844 px`**):

| Página | Contenido Exacto | Boards / Secciones |
| :--- | :--- | :--- |
| **`00_Assets`** | Sistema de diseño reutilizable: paleta semántica, escala tipográfica (`tabular-nums`), kit SVG Garmin (`assets/icons/garmin/`), tarjetas *Liquid Glass* y moléculas base. | 5 frames maestros en lienzo oscuro `#090A0F` |
| **`01_DailyBriefing`** | Recorrido vertical de papel continuo matutino (7 pantallas `390 × 844`). | `DB_01_Greeting_Calendar`, `DB_02_TrainingStatus`, `DB_03_SleepNight`, `DB_04_HRV`, `DB_05_RecommendedWorkout`, `DB_06_Trends_VO2_Readiness`, `DB_07_Closing_FitnessScore` |
| **`02_Core_Tabs`** | Las 4 pestañas principales + Vista de Gimnasio en Vivo (`390 × 844`, scroll vertical donde aplique). | `Tab_01_Home`, `Tab_02_Salud`, `Tab_03_Entrenamiento_Plan`, `Tab_03b_Modo_Gimnasio_En_Vivo`, `Tab_04_Nutricion` |

---

## 2. Inventario Exacto de la Página `00_Assets`

### Frame 1 — `01_Color_Tokens` (`1200 × 420`, fondo `#090A0F`)
Muestras etiquetadas desde `assets/design-tokens/dailyfitness.tokens.json`:
- **Superficies y Bordes:** `bg.canvas (#090A0F)`, `bg.elevated (#12141D)`, `surface.glass (5%)`, `surface.glassHover (8%)`, `border.specular (10%)`, `border.highlight (18%)`.
- **Texto OLED:** `text.primary (#F8FAFC)`, `text.secondary (#94A3B8)`, `text.tertiary (#64748B)`.
- **Semántica Garmin:** `accent.recovery (#10B981)`, `accent.peak (#A855F7)`, `accent.cardio (#3B82F6)`, `accent.stress (#F59E0B)`, `accent.critical (#EF4444)`.
- **Nutrición y Ambiente:** `kcal.bankAdjustment (#8B5CF6)`, `kcal.todayActivity (#06B6D4)`, `ambient.sleepNight (#3B1E6D → #090A0F)`.

### Frame 2 — `02_Typography_Scale` (`800 × 480`, fondo `#090A0F`)
Los 7 niveles tipográficos de v2.4 con `tabular-nums` aplicado en `Display Score` (`56/60 Bold`) y `Metric Subvalue` (`14/18 Medium`), más `Title 1`, `Title 2`, `Headline`, `Body` y `Caption`.

### Frame 3 — `03_Garmin_SVG_Icons` (`800 × 360`, fondo `#090A0F`)
Importación directa de los **13 iconos SVG vectoriales** creados en `assets/icons/garmin/`:
- **Métricas Daily & Cards:** `training-status.svg`, `load-focus.svg`, `sleep-zz-star.svg`, `hrv-heart-wave.svg`, `nutrition-flame.svg`, `gym-dumbbell.svg`, `running-shoe.svg`, `readiness-gauge.svg`, `calendar-mini.svg`.
- **Bottom Tab Bar (4 pestañas sin texto):** `tab-home.svg`, `tab-health.svg`, `tab-training.svg`, `tab-nutrition.svg` (variante activa a color Garmin + variante inactiva `#64748B`).

### Frame 4 — `04_Core_Components` (`1200 × 760`, fondo `#090A0F`)
Componentes atómicos/moleculares listos para clonar en todos los boards:
1. **`GlassBentoCard`** — 3 variantes:
   - `Standard` (`358 × 140`, `radius 20`, `fill rgba(255,255,255,0.05)`, `stroke 1px rgba(255,255,255,0.10)`, `padding 16`).
   - `Hero` (`358 × 132`, `radius 24`, `padding 20`).
   - `Alert` (`358 × 140`, `radius 20`, `stroke 1px #F59E0B` / `#EF4444` con botones `[Aceptar cambio]` y `[Mantener plan]`).
2. **`BottomTabBar`** (`342 × 64`, `radius 999`, `fill rgba(18,20,29,0.84)`, `stroke 1px rgba(255,255,255,0.10)`, 4 iconos Garmin de `26px` con área táctil `44×44` sin texto).
3. **`MiniCalendarEventPill`** (`358 × 32`, 1 línea, `Caption 12pt`, icono calendario + `10:30 · Reunión equipo (+2)`).
4. **`RangeNeedleBar`** (`326 × 48`, barra segmentada rojo/ámbar/verde/azul + marcador aguja blanco `#F8FAFC` con halo sutil + marcas basales `88–100`).
5. **`StackedCalorieAdjustmentBar`** (`326 × 40`, barra multicolor unificada: base `#10B981` + Banco Semanal `#8B5CF6` + Actividad Hoy `#06B6D4`).
6. **`SemanticBadge`** (5 estados: Óptimo, Peak, Estable, Precaución, Crítico — fondo acento al 15% + texto acento).

### Frame 5 — `05_AI_FEEDBACK_Legend` (`480 × 240`, fondo `#090A0F`)
Tarjeta recordatoria de la capa superior `AI_FEEDBACK` en magenta puro `#FF00FF` (círculo+texto, flecha `→`, tachado `X`, llave `{`) para sesiones de revisión con `/review-penpot-feedback`.

---

## 3. Protocolo de Ejecución en Penpot MCP

Una vez conectado el servidor MCP de Penpot en Antigravity:
1. Verificar página activa con `execute_code` y crear/seleccionar las páginas `00_Assets`, `01_DailyBriefing` y `02_Core_Tabs`.
2. Importar `assets/design-tokens/dailyfitness.tokens.json` en Penpot Design Tokens y construir los 5 frames de `00_Assets` mediante `execute_code` + importación de los SVG de `assets/icons/garmin/`.
3. Exportar PNG de verificación con `export_shape`, inspeccionar visualmente contrastes/alineación y registrar el hito en `docs/history/DESIGN_LOG.md`.
