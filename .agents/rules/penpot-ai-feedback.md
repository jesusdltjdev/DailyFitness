---
trigger: model_decision
description: "Mandatory protocol for designing in Penpot and interpreting scribbles, arrows and corrections in the AI_FEEDBACK layer through Penpot MCP in the DailyFitness project."
---

# Rule: Designing in Penpot and the `AI_FEEDBACK` protocol (DailyFitness)

Apply this rule whenever the user asks to create, inspect or change designs in Penpot, or mentions notes or scribbles in the `AI_FEEDBACK` layer.

## 1. Design principles (source of truth)
- Before creating or redesigning a screen in Penpot, check `tokens/dailyfitness.tokens.json` (`32` W3C DTCG tokens, Light Mode iOS 26 · `DailyFitness_iOS26_Light`), `docs/design/PENPOT_MCP_PLAYBOOK.md` and the latest entries of `docs/history/DESIGN_LOG.md`.
- Always respect the DailyFitness **Apple-native iOS 26 Light Mode + Garmin** look:
  - Base background (`color.surface.canvas`): `#F2F2F7`.
  - Raised cards (`color.surface.card`): `#FFFFFF` (`br: 22`) with a soft shadow and `#E5E5EA` dividers.
  - Vivid WCAG 2.1 AA colours and Apple/Garmin-style semantic icons (`tabular-nums`, no `#F97316`, no `#8E8E93` or `#CA8A04` on text).
  - **Data-first** priority: as much visual data and as little narrative text as possible, copy in Spanish (`es-ES`).
- Always reuse the native master components of `00_Assets` (`penpot.library.local.components`) before redrawing charts from scratch.

## 2. Mandatory flow for processing `AI_FEEDBACK` (persistent layer per page)
Every Penpot page keeps a persistent top-level container layer called **`AI_FEEDBACK`** (a transparent `Board` with no fill and no clipping that covers the working canvas). The user draws or writes corrections (preferably `#FF00FF` boxes + short text) inside `AI_FEEDBACK` over any screen.

When the user asks to review or apply `AI_FEEDBACK` corrections, follow **exactly these 5 steps in order**:

### Step 1 — Detection and visual inspection (`execute_code` + `export_shape`)
- Read every child node inside the **`AI_FEEDBACK`** layer of the active page with `execute_code`:
  1. Literal text of each note.
  2. Absolute coordinates and size (`x`, `y`, `width`, `height`) of each box, arrow or stroke.
  3. Which real boards on the page intersect each note and which layers sit underneath.
- For each affected board, export a **PNG** with `export_shape`, with the `AI_FEEDBACK` notes visible, to read boxes, arrows or crossings-out (`X`).

### Step 2 — Clarification (only when ambiguous)
- If an instruction is genuinely ambiguous or contradicts another note, ask the user before deleting complex elements.

### Step 3 — Short change plan
- List in 3–5 concrete lines which changes you will apply to which boards and layers.

### Step 4 — Clean application and emptying of `AI_FEEDBACK` (`execute_code`)
- Apply every correction to the real boards, respecting the 32 W3C DTCG tokens, native proportions and `es-ES` copy.
- **Delete only the content (children) inside `AI_FEEDBACK`, NEVER the `AI_FEEDBACK` layer itself**, leaving it empty and ready at the top of the page for the user's next round of changes.

### Step 5 — Visual self-check (`export_shape`) and log
- Once `AI_FEEDBACK` is empty and the changes are applied, call `export_shape` again as **PNG** on every changed board.
- Check visually that there is no clipped text, overlapping elements, distorted aspect ratios or poor contrast. Fix any problem before replying.
- Record the applied changes in `docs/history/DESIGN_LOG.md`.

## 3. Mandatory low-token protocol for Penpot 2.14/2.15 MCP
Check the exact catalogue of native tokens and master components in `docs/design/PENPOT_MCP_PLAYBOOK.md` before creating or editing screens. To make the most of the weekly token budget and iteration speed in Penpot:
1. **JSON inspection before PNG:** Use **one compact `execute_code` query** to read IDs, coordinates and texts. Avoid diagnostic PNG exports unless there are `AI_FEEDBACK` scribbles or a purely visual ambiguity.
2. **Selective visual QA:** Export PNGs **only at the end of the round** and only for boards with structural changes or overlap risk (max. 2–4 captures per turn; do not re-export screens where only a text or a dot was deleted).
3. **Surgical, batched mutations:** Group changes on one page into **1–2 `execute_code` calls**. Use `shape.remove()`, `fills`, `resize()` and `x/y` for simple changes on native shapes. **Important:** never move `.y` of `svg-raw` nodes (text imported from SVG) on their own; if an SVG card changes height, replace the whole SVG group or use native containers with Flex Layout (`addFlexLayout()`).
4. **`sans-serif` font from the first attempt:** In every `<text>` inside `createShapeFromSvg`, use `font-family="-apple-system, BlinkMacSystemFont, 'Inter', Arial, Helvetica, sans-serif"` (never `"Inter"` alone, because the headless exporter falls back to serif) and put `&#160;` + `dx="2"` before `<tspan>` to stop spaces from collapsing.
5. **Penpot 2.14/2.15 MCP levers:** Prefer **native tokens (`penpot.library.local.tokens`)**, **native components (`component.instance()`)** and **Flex Layout** to reuse headers, range bars and charts without resending huge SVGs every turn.
6. **Selective log reading:** When starting a design chat, read only the **latest 25–30 lines** of `docs/history/DESIGN_LOG.md` (newest entries at the top).
