# Especificación de Componentes y Tokens — DailyFitness Web MVP

- **Estado:** Superado en parte: la vista de escritorio se retiró (`ADR-011`); vale solo para tokens y componentes de la maqueta móvil
- **Versión:** 1.0
- **Última revisión:** 2026-12-07
- **Responsable:** `jesusdltjdev`

**Fuente de verdad de tokens:** `tokens/dailyfitness.tokens.json` (32 tokens W3C DTCG · `DailyFitness_iOS26_Light`)  
**Diseño de referencia:** el diseño móvil de Penpot (`01_DailyBriefing`, `02_Core_Tabs`; ver [`docs/design/`](../design/)). `03_Web_MVP_Desktop` solo es referencia histórica de §2 (incluido el modal BYOK).

---

## 1. Mapeo de los 32 Tokens W3C DTCG a Tailwind v4 (`@theme inline`)

En `apps/web/src/index.css` se definen los tokens semánticos mediante `@theme inline` de Tailwind CSS v4 para garantizar contraste **WCAG 2.1 AA**, tipografía tabular (`tabular-nums`) y coherencia 1:1 con Penpot:

| Grupo | Token W3C | Variable CSS (`@theme inline`) | Valor Hex | Uso permitido |
| :--- | :--- | :--- | :--- | :--- |
| **Superficie** | `color.surface.canvas` | `--color-surface-canvas` | `#F2F2F7` | Fondo base del lienzo (`systemGroupedBackground`) |
| | `color.surface.card` | `--color-surface-card` | `#FFFFFF` | Tarjetas Bento (`rounded-[22px]`) y modales |
| | `color.surface.subtle` | `--color-surface-subtle` | `#EFEFF4` | Contenedores anidados, pistas de barra y píldoras inactivas |
| **Borde** | `color.border.hairline` | `--color-border-hairline` | `#E5E5EA` | Divisores `1px`, rejillas de gráficas y bordes sutiles |
| **Texto** | `color.text.primary` | `--color-text-primary` | `#1C1C1E` | Títulos, cifras principales y cuerpo principal |
| | `color.text.secondary` | `--color-text-secondary` | `#5A5A60` | Subtítulos, descripciones y metadatos |
| | `color.text.muted` | `--color-text-muted` | `#6C6C72` | Ejes de gráficas, marcas de tiempo y texto de menor énfasis |
| | `color.text.tertiary` | `--color-text-tertiary` | `#8E8E93` | **Solo UI/iconos** (prohibido en texto por contraste 3.26:1) |
| **Dominio** | `color.domain.running` / `runningInk` | `--color-domain-running` / `--color-domain-running-ink` | `#007AFF` / `#0066DB` | Running (iconos, rutas, CTAs primarios) |
| | `color.domain.strength` / `strengthInk` | `--color-domain-strength` / `--color-domain-strength-ink` | `#E06500` / `#B54708` | Fuerza (iconos, barras, etiquetas AA) |
| | `color.domain.sleep` | `--color-domain-sleep` | `#5856D6` | Sueño y recuperación parasimpática |
| | `color.domain.nutrition` / `nutritionInk` | `--color-domain-nutrition` / `--color-domain-nutrition-ink` | `#24A148` / `#157A34` | Nutrición, disponibilidad óptima y estados conectados |
| | `color.domain.hr` | `--color-domain-hr` | `#E0244D` | Frecuencia cardíaca y anomalías cardíacas |
| **Macros** | `color.macro.protein` | `--color-macro-protein` | `#C41E16` | Proteína (barra y texto AA) |
| | `color.macro.carbs` | `--color-macro-carbs` | `#157A34` | Carbohidratos (barra y texto AA) |
| | `color.macro.fat` / `fatInk` | `--color-macro-fat` / `--color-macro-fat-ink` | `#CA8A04` / `#8A5C00` | Grasas (`fat` solo barra/gráfica; `fatInk` para texto AA) |

---

## 2. Arquitectura Desktop: Sidebar Persistente + Lienzo Bento *(histórico, vista de escritorio retirada en v0.5.0)*

1. **Sidebar Izquierdo Persistente (`240px` en Desktop, barra superior compacta en móvil):**
   - Marca **DailyFitness** + subtítulo `Web MVP · Light Mode`.
   - Navegación de 3 vistas principales:
     - **Resumen** (`PC_01_Resumen`): Fitness Score (30/30/40), tarjeta del Coach IA con acciones `CU-05` y resumen de macros del día.
     - **Salud y Biometría** (`PC_02_Salud`): Sueño, VHR (`LnRMSSD` + bandas `SWC1`/`SWC2`), FC reposo y tendencia de 14 días.
     - **Entreno y Nutrición** (`PC_03_Entreno_Plan` + `PC_05_Nutricion`): Carga `EWMA ACWR (7:28)`, `sRPE` escalar (`1–10`), presupuesto calórico y bloques de macronutrientes.
   - **Selector de Perfil Demo** (`demo-optimo`, `demo-fatiga`, `demo-doble`; `personal-garmin` oculto por defecto salvo `VITE_ENABLE_PERSONAL_PROFILE=true`).
   - **Conmutador de Modo:** `Demo (Precalculado)` vs. `Live (BYOK)`.

2. **Tarjeta del Coach IA (`PC_14_Coach_IA_BYOK_Evidencia`):**
   - Micro-etiqueta permanente **Art. 50 EU AI Act**: *«Generado por IA · Orientación deportiva, no consejo médico»*.
   - Indicador de *Guardrail* activo solo cuando la seguridad ha restringido la sesión: `decision_status` distinto de `maintain_plan` y algún `safety_flags` que afecte al entrenamiento (`REDS_FLOOR` es solo nutricional). Usa un texto fijo, sin repetir `coach_rationale`.
   - Botón **«Ver evidencia utilizada»** (`CU-04`) que abre el cajón lateral (*Evidence Drawer*) con los chunks recuperados de `pgvector` (`chunk_id`, fuente y puntuación).
   - Botones de decisión **«Aceptar sesión»** y **«Posponer / Descanso»** (`CU-05`), más **«Restaurar sesión»** cuando el día está en modo descanso *stateless*.

3. **Modal BYOK (`Live`)** *(histórico, retirado en v0.5.0: la web no tiene conmutador Live ni modal BYOK)*:
   - Selector cerrado de proveedor (`X-LLM-Provider`: `gemini`, `openai`, o `local_openai_compatible` en local).
   - Campo `password` efímero en **RAM de React** (prohibido `localStorage`, `sessionStorage` o cookies).
   - Botón **«Regenerar prescripción en vivo»** y botón explícito **«Borrar clave de memoria»**.
   - Aislamiento `RF-05`: cero campos de texto libre hacia el motor RAG.
