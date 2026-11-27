# Dark-Mode Baseline Backup (v1 — Pre-Apple Light Mode Exploration)

Verifiable, non-destructive backup of DailyFitness's dark-mode Penpot design system and screens prior to exploring the Apple-native Light Mode redesign (Requirement R2).

---

## 1. Pinned Penpot Snapshot & File Metadata

- **Penpot File:** `Nuevo Archivo 1` (`3db45ae8-1dfd-81ce-8009-019accb8c4d3`, `revn: 32`)
- **Pinned Version Label:** `dark-mode-baseline-pre-apple-light`
- **Pinned Status:** `isAutosave: false` (permanent pinned `FileVersion` in Penpot)
- **Pinned Version Timestamp (UTC):** `2026-11-26T21:54:10.540Z`
- **Snapshot Export Timestamp (UTC):** `2026-11-26T21:54:19.308Z` *(captured in `penpot_dark_snapshot.json`)*
- **API Note:** Penpot's Plugin `FileVersion` object exposes `label`, `isAutosave`, and `createdAt` (no separate version UUID is exposed, and `createdBy` is intentionally omitted for privacy hygiene).
- **Binary `.penpot` Export Note:** Direct MCP plugin export via `penpot.currentFile.export('penpot', ...)` is unsupported in this runtime (`No matching clause: `), so verifiability is guaranteed by the pinned Penpot `FileVersion`, the full recursive structural JSON snapshot, and all 21 board PNG exports.
- **Protected SSOT Files Verified Untouched (R6):**
  - `docs/frontend/04-UI_UX_GUIDELINES.md`
  - `assets/design-tokens/dailyfitness.tokens.json`

---

## 2. 21-Board Visual Inventory (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`)

| # | Page | Board Name | Board ID | Dimensions (`w × h`) | Baseline Radius (`br`) | PNG Preview |
|---:|---|---|---|---:|---:|---|
| 1 | `00_Assets` | `01_Color_Tokens` | `821cdb23-522f-8008-8009-019c82f75bfb` | `1220 × 380` | `24` | [00_Assets__01_Color_Tokens.png](png/00_Assets__01_Color_Tokens.png) |
| 2 | `00_Assets` | `02_Typography_Scale` | `821cdb23-522f-8008-8009-019c83f886d7` | `780 × 440` | `24` | [00_Assets__02_Typography_Scale.png](png/00_Assets__02_Typography_Scale.png) |
| 3 | `00_Assets` | `03_Garmin_SVG_Icons` | `821cdb23-522f-8008-8009-01abfac46504` | `900 × 480` | `24` | [00_Assets__03_Garmin_SVG_Icons.png](png/00_Assets__03_Garmin_SVG_Icons.png) |
| 4 | `00_Assets` | `04_Core_Components` | `821cdb23-522f-8008-8009-019c86160bdb` | `1220 × 620` | `24` | [00_Assets__04_Core_Components.png](png/00_Assets__04_Core_Components.png) |
| 5 | `00_Assets` | `05_AI_FEEDBACK_Legend` | `821cdb23-522f-8008-8009-019c88ae2242` | `440 × 380` | `24` | [00_Assets__05_AI_FEEDBACK_Legend.png](png/00_Assets__05_AI_FEEDBACK_Legend.png) |
| 6 | `01_DailyBriefing` | `DB_01_Greeting_Calendar` | `821cdb23-522f-8008-8009-01abfbd79811` | `390 × 844` | `44` | [01_DailyBriefing__DB_01_Greeting_Calendar.png](png/01_DailyBriefing__DB_01_Greeting_Calendar.png) |
| 7 | `01_DailyBriefing` | `DB_02_SleepNight` | `821cdb23-522f-8008-8009-01abfd5ab015` | `390 × 844` | `44` | [01_DailyBriefing__DB_02_SleepNight.png](png/01_DailyBriefing__DB_02_SleepNight.png) |
| 8 | `01_DailyBriefing` | `DB_03_HRV` | `821cdb23-522f-8008-8009-01b15fdffbb5` | `390 × 844` | `0` | [01_DailyBriefing__DB_03_HRV.png](png/01_DailyBriefing__DB_03_HRV.png) |
| 9 | `01_DailyBriefing` | `DB_04_TrainingStatus` | `821cdb23-522f-8008-8009-01b16205882b` | `390 × 844` | `0` | [01_DailyBriefing__DB_04_TrainingStatus.png](png/01_DailyBriefing__DB_04_TrainingStatus.png) |
| 10 | `01_DailyBriefing` | `DB_05a_Entreno_Running` | `821cdb23-522f-8008-8009-01b1631f50bc` | `390 × 844` | `0` | [01_DailyBriefing__DB_05a_Entreno_Running.png](png/01_DailyBriefing__DB_05a_Entreno_Running.png) |
| 11 | `01_DailyBriefing` | `DB_05b_Entreno_Gimnasio` | `821cdb23-522f-8008-8009-01b165c8d753` | `390 × 844` | `0` | [01_DailyBriefing__DB_05b_Entreno_Gimnasio.png](png/01_DailyBriefing__DB_05b_Entreno_Gimnasio.png) |
| 12 | `01_DailyBriefing` | `DB_06_Trends_VO2_Readiness` | `821cdb23-522f-8008-8009-01b1695f7891` | `390 × 844` | `0` | [01_DailyBriefing__DB_06_Trends_VO2_Readiness.png](png/01_DailyBriefing__DB_06_Trends_VO2_Readiness.png) |
| 13 | `01_DailyBriefing` | `DB_07_Closing_FitnessScore` | `821cdb23-522f-8008-8009-01ac04533fe3` | `390 × 844` | `44` | [01_DailyBriefing__DB_07_Closing_FitnessScore.png](png/01_DailyBriefing__DB_07_Closing_FitnessScore.png) |
| 14 | `02_Core_Tabs` | `Tab_01_Home` | `821cdb23-522f-8008-8009-019d0570096f` | `390 × 1040` | `40` | [02_Core_Tabs__Tab_01_Home.png](png/02_Core_Tabs__Tab_01_Home.png) |
| 15 | `02_Core_Tabs` | `Tab_02_Salud` | `821cdb23-522f-8008-8009-019dd30a7e9d` | `390 × 1080` | `40` | [02_Core_Tabs__Tab_02_Salud.png](png/02_Core_Tabs__Tab_02_Salud.png) |
| 16 | `02_Core_Tabs` | `Tab_03_Entrenamiento_Plan` | `821cdb23-522f-8008-8009-019dd45293e9` | `390 × 1100` | `40` | [02_Core_Tabs__Tab_03_Entrenamiento_Plan.png](png/02_Core_Tabs__Tab_03_Entrenamiento_Plan.png) |
| 17 | `02_Core_Tabs` | `Tab_03b_Modo_Gimnasio_En_Vivo` | `821cdb23-522f-8008-8009-019dd5f7f3da` | `390 × 940` | `40` | [02_Core_Tabs__Tab_03b_Modo_Gimnasio_En_Vivo.png](png/02_Core_Tabs__Tab_03b_Modo_Gimnasio_En_Vivo.png) |
| 18 | `02_Core_Tabs` | `Tab_04_Nutricion` | `821cdb23-522f-8008-8009-019dd8c32da8` | `390 × 1060` | `40` | [02_Core_Tabs__Tab_04_Nutricion.png](png/02_Core_Tabs__Tab_04_Nutricion.png) |
| 19 | `02_Core_Tabs` | `Tab_03c_Entrenamiento_Progresion` | `821cdb23-522f-8008-8009-01ac8284c38d` | `390 × 1180` | `44` | [02_Core_Tabs__Tab_03c_Entrenamiento_Progresion.png](png/02_Core_Tabs__Tab_03c_Entrenamiento_Progresion.png) |
| 20 | `02_Core_Tabs` | `Detail_Sueno_Extenso` | `821cdb23-522f-8008-8009-01ac843f68e9` | `390 × 1080` | `44` | [02_Core_Tabs__Detail_Sueno_Extenso.png](png/02_Core_Tabs__Detail_Sueno_Extenso.png) |
| 21 | `02_Core_Tabs` | `Detail_Sesion_Running_Rapida` | `821cdb23-522f-8008-8009-01b19fe87ca7` | `390 × 880` | `0` | [02_Core_Tabs__Detail_Sesion_Running_Rapida.png](png/02_Core_Tabs__Detail_Sesion_Running_Rapida.png) |

### Additional Page Metadata (`03_Propuestas_y_Planes`)

Page `03_Propuestas_y_Planes` (`821cdb23-522f-8008-8009-01a1972857b4`) is archived in `penpot_dark_snapshot.json` with `snapshotMode: "metadata_only"` covering all 5 boards (`1220px` wide, `borderRadius: 28`, `clipContent: true`):
1. `01_Propuesta_Iconos_Gratis` (`1220 × 500`, `8` direct children)
2. `02_Propuesta_Daily_Inmersivo` (`1220 × 560`, `16` direct children)
3. `03_Mapa_Pantallas_y_Roadmap` (`1220 × 480`, `7` direct children)
4. `04_Plan_Aprobado_Sprints_D1_D3` (`1220 × 400`, `6` direct children)
5. `05_Brecha_Mockup_vs_Apple_Native` (`1220 × 500`, `5` direct children)

---

## 3. Structural JSON Snapshot Summary (`penpot_dark_snapshot.json`)

- **Format:** UTF-8 without BOM, formatted JSON (`docs/design/backups/dark-mode-v1/penpot_dark_snapshot.json`).
- **`libraryLocal`:** `13` local colors, `1` active `TokenSet` (`"DailyFitness"`, `13` tokens), `0` components, `0` typographies, `0` token themes.
- **`storageDf`:** Captures `paletteC` (`15` dark-mode hex/rgba tokens starting with `bgCanvas: "#090A0F"`), `iconKeys` (`21` SVG keys + raw SVG dictionary `ICONS`), `pageIds` (`4` pages), `_uid`, and `17` builder helper function sources (`addText`, `addRect`, `addGlassCard`, `addPill`, `addSvg`, `addRingSvg`, `addNeedleBar`, `addMulticolorKcalBar`, `addProgressBar`, `addStatusBar`, `addBottomTabBar`, `attachAiFeedback`, `addGarminHypnogram`, `addHomeIndicator`, `addProLineChart`, `addProBarChart`, `addRawSvg`).
- **`pages`:**
  - `00_Assets` (`full_recursive_tree`): `5` boards, `326` nodes
  - `01_DailyBriefing` (`full_recursive_tree`): `8` boards, `764` nodes
  - `02_Core_Tabs` (`full_recursive_tree`): `8` boards, `1,265` nodes
  - `03_Propuestas_y_Planes` (`metadata_only`): `5` boards
- **`summary`:** `4` pages, `26` top-level boards (`21` full trees totaling `2,355` nodes + `5` metadata-only boards), and `18` baseline `AI_FEEDBACK` nodes preserved inside the pre-redesign dark-mode snapshot.

---

## 4. Restore Instructions

### Primary — In-Penpot Version History
1. Open Penpot file `Nuevo Archivo 1` (`3db45ae8-1dfd-81ce-8009-019accb8c4d3`).
2. Open the **History / Versions** panel in Penpot (or query `penpot.currentFile.findVersions()` via Penpot Plugin API).
3. Locate the pinned permanent snapshot labeled **`dark-mode-baseline-pre-apple-light`** (`isAutosave: false`, `createdAt: 2026-11-26T21:54:10.540Z`).
4. Restore the file to that version (or duplicate/branch from it) to recover the exact dark-mode state.

### Secondary — Offline Structural Reference
1. Inspect `docs/design/backups/dark-mode-v1/penpot_dark_snapshot.json` for exact coordinates, corner radii, fills, gradients, strokes, typography specs, vector path `d` / `svgMarkup`, and `storage.df` palette & helper implementations.
2. Cross-reference every node tree visually against the 21 baseline PNG renders in `docs/design/backups/dark-mode-v1/png/`.

---

## 5. Privacy & Governance Audit Confirmation

- **Synthetic Data Only:** All user/athlete profile text captured in the designs uses synthetic mock data (`"Alex"`).
- **Zero Secrets or PII:** No `createdBy` user IDs/names, API keys, `userToken` values, emails, or real biometric exports appear anywhere in `docs/design/backups/dark-mode-v1/`.
- **Repo-Relative Paths Only:** All documentation references use strictly repo-relative paths.
- **Protected SSOT Intact (R6):** `docs/frontend/04-UI_UX_GUIDELINES.md` and `assets/design-tokens/dailyfitness.tokens.json` remain unmodified.
