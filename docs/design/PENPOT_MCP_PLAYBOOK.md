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
  - Macros: Proteína `#C41E16` · Carbos `#157A34` · Grasas barra `#CA8A04` (solo barra/gráfica) / Grasas tinta `color.macro.fatInk` `#9A6700` (4,61:1 sobre `#FEF9E6`)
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
