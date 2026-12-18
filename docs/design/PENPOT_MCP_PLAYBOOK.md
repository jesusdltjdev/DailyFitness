# PENPOT MCP PLAYBOOK — DailyFitness (Penpot 2.14/2.15 · Low-Token SSOT)

> **Rol:** Guía operativa AI-First ultra-densa para diseñar en Penpot MCP con **mínimo consumo de tokens** y **100 % homologación visual**.

---

## 1. Design Tokens Nativos Activos (`penpot.library.local.tokens`)
- **Set activo:** `DailyFitness_iOS26_Light` (`32` tokens nativos; set legacy oscuro desactivado).
- **Superficies:** `color.surface.canvas` `#F2F2F7` | `color.surface.card` `#FFFFFF` | `color.surface.subtle` `#EFEFF4` | `color.border.hairline` `#E5E5EA`
- **Texto:** `color.text.primary` `#1C1C1E` | `color.text.secondary` `#5A5A60` | `color.text.muted` `#6C6C72` | `color.text.tertiary` `#8E8E93` (**EXCLUSIVO UI/iconos** — 3,26:1, **NO texto**)
- **Dominios (WCAG 2.1 AA):**
  - Running: `#007AFF` / Ink `#0066DB`
  - Fuerza: `#E06500` / Ink `#B54708` (sustituye por completo `#F97316`)
  - Sueño: `#5856D6`
  - Nutrición: `#24A148` / Ink `#157A34`
  - Macros: Proteína `#C41E16` · Carbos `#157A34` · Grasas barra `#CA8A04` (solo barra/gráfica) / Grasas tinta `color.macro.fatInk` `#8A5C00` (5,51:1 sobre `#FEF9E6`; sustituye al `#9A6700` original, que daba 4,25:1 sobre `#EFEFF4`)
  - FC: `#E0244D`
- **Zonas FC Oficiales Garmin (5 Zonas):** `Z1` `#8E8E93` (exclusivo UI/iconos/barras, NO texto) · `Z2` `#007AFF` · `Z3` `#24A148` · `Z4` `#E06500` · `Z5` `#E02820`
- **Radios & Espaciado:** `radius.screen` `44` · `radius.modal` `32` · `radius.card` `22` · `radius.inner` `14` · `radius.pill` `999` · `spacing.screenX` `16` · `spacing.cardGap` `14`

---

## 2. Componentes Maestros Nativos (`00_Assets` → `Assets_09_Native_Master_Components`)
**PROHIBIDO** redibujar estos 6 instrumentos desde cero en SVG. Instanciar siempre desde `penpot.library.local.components`:

| Componente (`name`) | Tamaño | Uso obligatorio |
| :--- | :---: | :--- |
| `VHR_7D_Lollipop` | `358×168` | Gráfica VHR 7D limpia sin línea conectora (`DB_03_HRV`, `Tab_02_Salud`, `Detail_VHR_Extenso`) |
| `HRV_4Zone_Bar` | `358×76` | Barra Garmin 4 Zonas (`Bajo` rojo · naranja · `Equilibrado` verde · `Desequil.` naranja) |
| `Vitals_Range_Rail` | `358×64` | Carril watchOS Vitals (`#EFEFF4` + cápsula pastel + punto sólido con halo blanco) |
| `Run_Intervals_5x800` | `358×124` | Barras uniformes series Running (`Cal` `#7DB8FF` · `5×800` `#E02820` · `Rec` `#D1D1D6` · `Calma` `#C7C7CC`) |
| `Garmin_HR_Zones_Bar` | `358×72` | Barra continua de distribución por zonas FC Garmin (`Z2` Azul · `Z3` Verde · `Z4` Naranja · `Z5` Rojo) |
| `Modal_Sheet_Header` | `360×62` | Cabecera estándar Sheet Modal iOS 26 (grabber `36×5` en `y:10`, barra `y:26..60`, divisor `y:60`) |

### Componentes Maestros Fase 2 (`00_Assets` → `Assets_10` y `Assets_11` · `path: "DF"`, con `VariantContainer`)
| Componente (`DF / name`) | Tamaño | Variantes (`switchVariant`) | Uso obligatorio |
| :--- | :---: | :--- | :--- |
| `DF/Search_Bar_Pill` | `358×44` | `State`: `Idle`, `Focus`, `Filled` | `Modal_Anadir_Ejercicio`, `Builder_Rutina_Gimnasio` |
| `DF/Filter_Chip_Row` | `auto×34` | `State` (`Off`/`On`) × `Domain` (`Neutral`/`Run`/`Gym`) × `Chevron` (`Off`/`On`) | `Modal_Anadir_Ejercicio`, `Modal_Crear_Ejercicio`, `Hub_Rutinas` |
| `DF/Exercise_Picker_Row` | `358×60` | `State`: `Normal`, `Selected`, `Fav` | `Modal_Anadir_Ejercicio` |
| `DF/Settings_Grouped_Row` | `358×52` | `State` (`Normal`/`Pressed`/`Destructive`/`Disabled`) × `Trailing` (`Chevron`/`Value`/`Toggle`/`Destructive`) | `Hub_Perfil_Ajustes`, `Detail_Unidades_Notificaciones`, `Detail_Config_Entrenamiento` |
| `DF/Stepper_Onboarding_4` | `358×4` | `Step`: `1`, `2`, `3`, `4` | `Onboarding_01..04` |
| `DF/System_State_Card` | `358×auto` | `Variant`: `Calibration`, `Empty`, `Error`, `Offline` | `System_Estados_Core`, `EmptyTabs` |
| `DF/Scrub_Chart_Header` | `358×84` | `State`: `Idle`, `Scrubbing` | `All_Modal_Grafica_Expandida` |
| `DF/Action_Sheet_iOS26` | `358×auto` | `State`: `LiquidGlass`, `Destructive` | `Modal_LiveGym_Sustituir_y_Cierre`, `Detail_Rutina_Gimnasio`, `Detail_Privacidad_Export_Borrar` |
| `DF/Date_Time_Picker_Card` | `358×300` | `Platform`: `iOS_InlineCal_TimePill`, `Android_M3_ModalTrigger` | `Modal_Selectores_Peso_Avanzado`, `Modal_Editar_Actividad` |
| `DF/Integration_Status_Card` | `358×auto` | `Status` (`Connected`/`Pending`/`Error`) × `Provider` (`AppleHealth`/`Garmin`/`HealthConnect`/`Calendar`) | `Onboarding_04_Permisos_Salud`, `Detail_Conexiones_Salud` |

### Snippet de instanciación (2 líneas, ~25 tokens)
```js
const c = penpot.library.local.components.find(x => x.name === 'VHR_7D_Lollipop');
const inst = c.instance(); inst.x = board.x + 16; inst.y = board.y + 200; board.appendChild(inst);
```

---

## 3. Estándares Obligatorios de Contenedores
- **Pantallas completas:** `w: 390`, `br: 44`, `#F2F2F7`, con `NavBar`/`StatusBar` e `iOS_HomeIndicator` (`134×5 #C7C7CC`, `y = h - 13`).
- **Modales Sheet (`Modal_*`):** `w: 390`, `br: 32`, `#F2F2F7`, **SIN `iOS_HomeIndicator`**, grabber `36×5` en `y: 10`, cabecera `y: 26..60` + divisor `y: 60`, margen inferior `20px`.
- **Cero tecnicismos en UI:** sin citas académicas (`ACSM/ISSN`), sin siglas crudas (`SWC`, `SDNN/RMSSD`, `barbell_total`), sin notas instrumentales ni bloques de reglas redundantes.

---

## 4. Protocolo de Bajo Consumo de Tokens (~70 % ahorro)
1. **Inspección JSON primero:** 1 llamada `execute_code` devolviendo solo `{id, name, x, y, w, h}` en lugar de `export_shape` exploratorios.
2. **Lotes quirúrgicos:** agrupar cambios por página en **1–2 `execute_code`**; usar `remove()`, `fills`, `resize()` en formas nativas. **Nunca** desplazar `.y` en `svg-raw` sueltos.
3. **Flex Layout (`addFlexLayout()`):** usar Flex vertical en tarjetas/pantallas nuevas para que borrar bloques colapse huecos sin recalcular `y`.
4. **Fuente SVG segura:** usar siempre `font-family="-apple-system, BlinkMacSystemFont, 'Inter', Arial, Helvetica, sans-serif"` y `&#160;` + `dx="2"` antes de `<tspan>`.
5. **QA PNG selectivo:** máximo 2–4 capturas al final de la ronda y solo en pantallas con cambio de layout real.
6. **Historial selectivo:** leer solo las **primeras 30 líneas** de `docs/history/DESIGN_LOG.md`.
7. **Gotchas runtime Penpot 2.15 MCP (1 solo `execute_code`):**
   - `penpot.openPage(p)` es asíncrono → `await new Promise(r => setTimeout(r, 200))` antes de crear/editar nodos en la página destino.
   - `inst.switchVariant(pos, val)` reemplaza el nodo de forma asíncrona → lanzar todos los `switchVariant()` primero, hacer `await new Promise(r => setTimeout(r, 180))`, y releer `parent.children` para aplicar overrides de texto/relleno en la misma llamada.
   - `penpot.createText()` → fijar siempre `t.growType = 'fixed'; t.resize(w, h)` para garantizar renderizado estable en exportaciones PNG.
   - `createShapeFromSvg()` en SES sandbox → **cero comentarios HTML** (`<!-- ... -->`) dentro de template strings JS (`SES_HTML_COMMENT_REJECTED`).

---

## Optimizaciones y Gotchas MCP
- **`penpot.openPage(page)` es asíncrono:** aplica tras finalizar el `execute_code` actual. Al crear una página nueva, separa `createPage()` + `openPage()` en un `execute_code` previo antes de dibujar; si no, los nodos caen en la página anterior.
- **Cross-page sin `clone()`/`remove()`:** Penpot bloquea mutaciones/clonados en páginas inactivas (`Cannot modify a page that is not currently active`). Para reutilizar grupos SVG de `00_Assets` (ej. `Asset_FS_Hero_TriArc`), promuévelos *in-place* a componente nativo (`penpot.library.local.createComponent([node])`, `path: 'DF'`) estando en `00_Assets` y luego instáncialos desde cualquier página con `component.instance()`.
- **Instanciación directa de variantes:** en `VariantContainer` (`DF/Stepper_Onboarding_4`, `DF/Integration_Status_Card`), localizar la variante hija por `ch.component()?.variantProps` e invocar `ch.component().instance()` evita fallos de firma en `switchVariant` y garantiza vínculo de instancia real.
- **`growType` y `getPages()`:** fijar `t.growType = 'auto-height'` antes de `t.resize(w, h)` en textos multilínea para evitar recortes verticales; `penpotUtils.getPages()` devuelve descriptores `{id, name}` (usar `penpotUtils.getPageById(d.id)` para leer `.root.children`).
- **Hidratación asíncrona de `component.instance()`:** los overrides en hijos (`fills`, `borderRadius`, `strokes`) aplicados en el mismo tick síncrono tras `comp.instance()` pueden ser revertidos por el maestro; instanciar todos los componentes primero, esperar `await new Promise(r => setTimeout(r, 200))` y aplicar después las mutaciones (y limpiar `inst.strokes = []; inst.fills = []` al incrustar instancias de cabecera dentro de tarjetas más altas).
- **Desambiguación de variantes con `Switch_Track` (`DF/Settings_Grouped_Row`):** `Disabled` (idx `0`, `opacity: 0.65`, `#E5E5EA`, knob `x=2`) y `Normal/Toggle` (idx `3`, `#24A148`, knob `x=22`) comparten el hijo `Switch_Track`; al instanciar directamente desde `VariantContainer`, filtrar además por `track.fills?.[0]?.fillColor === '#24a148'` o `track.opacity == null` para evitar heredar el estado deshabilitado.
- **Tablas densas en páginas cargadas (`35+` boards):** crear `60–80` nodos nativos fila a fila en un solo `execute_code` puede disparar `Gateway Timeout` en el puente remoto; agrupar filas repetitivas (ej. 11 parciales) en un único `createShapeFromSvg()` (sans-serif, `tabular-nums`, sin comentarios HTML) mantiene `execute_code` y `export_shape` en `<20 s`.
- **Prototipo e interacciones intra-página (`:addInteraction`):** Penpot 2.15 rechaza destinos `NavigateTo`/`OpenOverlay` a tableros de otra página (`Value not valid ... Code: :addInteraction`); enlazar cada flujo en su página y documentar saltos *cross-page*. Además, `addInteraction` crea un `Flow N` automático si el origen aún no pertenece a un flujo: registrar `page.createFlow(name, board)` antes y limpiar `/^Flow \d+$/` residuales.
- **Overlays en boards anidados y botones `svg-raw`:** `OpenOverlay` sí acepta un `Board` hijo anidado (ej. `ActionSheet_Series_Incompletas` dentro de `Modal_LiveGym_Sustituir_y_Cierre`); para botones dentro de grupos `svg-raw`, añadir un rectángulo transparente `Hotspot_*` (`fillOpacity: 0`, `strokes: []`, `≥44×44`) en el tablero padre.
