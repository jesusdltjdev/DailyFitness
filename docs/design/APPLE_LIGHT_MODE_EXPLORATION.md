# APPLE_LIGHT_MODE_EXPLORATION [AI-FIRST DENSE SPEC]
> status: exploratory-v1.0 | date: 2026-11-26 | tokens: `assets/design-tokens/dailyfitness.light-apple.tokens.json` | backup: `docs/design/backups/dark-mode-v1/` | dark_ssot_intact: YES | ai_feedback: NONE (0 layers)

## 1. INVARIANTS & GOVERNANCE
- Preserve `docs/frontend/04-UI_UX_GUIDELINES.md` (v2.5) and `assets/design-tokens/dailyfitness.tokens.json` untouched.
- Zero `AI_FEEDBACK` layers on all Light Mode boards/frames (`05_AI_FEEDBACK_Legend` omitted).
- Preserve 7-block Daily Briefing order: `1.Greeting/Cal -> 2.Sleep -> 3.HRV -> 4.TrainingStatus -> 5a.Run / 5b.Gym -> 6.Trends(VO2+Readiness) -> 7.FitnessScore`.
- Preserve 4 icon-only tabs (`Home`, `Salud`, `Entrenamiento`, `Nutrición`), Data-First, `tabular-nums`, Full Version only, synthetic mock `"Alex"`.

## 2. R4 MANDATORY MOBILE BEZEL & CHROME (ALL 16 MOBILE BOARDS)
- `width: 390`, `height: 844` (Daily) or `880..1180` (Core Tabs).
- `borderRadius: 44` (all 4 corners), `clipContent: true`, root stroke `1px #000000 @ 0.08` (`border.bezel`).
- Top chrome (`y:0..54`): `StatusBar_Time` `"9:41"` `#1C1C1E` (`x:24, y:15, 15px 600`), `iOS_DynamicIsland` (`x:141, y:10, w:108, h:28, br:999, #1C1C1E`), battery/signal `#1C1C1E`.
- Bottom chrome: `iOS_HomeIndicator` (`x:128, y:H-12, w:134, h:5, br:999, #1C1C1E @ 0.85`) on ALL 16 boards (incl. `Tab_03b_Modo_Gimnasio_En_Vivo`).
- Floating `BottomTabBar` (only on `Tab_01_Home`, `Tab_02_Salud`, `Tab_03_Entrenamiento_Plan`, `Tab_03c_Entrenamiento_Progresion`, `Tab_04_Nutricion`): `x:20, y:H-88, w:350, h:62, br:999`, separate blurred backdrop `#FFFFFF @ 0.78` + `1px #FFFFFF @ 0.90` + shadow `0 8 24 rgba(0,0,0,0.08)`, active pill `rgba(120,120,128,0.12)`, inactive icons `#6E6E73`.

## 3. AURORA WASHES (`y:0..240` → `#F2F2F7`) & CARD MATERIALITY
- `greeting/home`: `#D6F3F8 -> #FFE7DE -> #F2F2F7`
- `sleep`: `#E4E3FA -> #D8EEFA -> #F2F2F7` (Hypnogram lanes: Awake `#FF9500`, REM `#32ADE6`, Light `#007AFF`, Deep `#5856D6`, vertical dotted grid `#D1D1D6`)
- `recovery/status/closing/salud`: `#DDF7E8 -> #E6F4FE -> #F2F2F7`
- `cardio/hrv/run/session`: `#DCEEFF -> #EBF5FF -> #F2F2F7`
- `gym/peak/prog`: `#EFE6FD -> #E8ECFF -> #F2F2F7`
- `nutrition/stress`: `#FFF0DB -> #FFF7EB -> #F2F2F7`
- Cards: 100% opaque `#FFFFFF`, `br:24` (Hero) / `20` (Bento), `stroke: 0.5px #000000 @ 0.04`, `shadow: 0 2 12 rgba(0,0,0,0.04)`, internal hairline `0.5pt #E5E5EA`.
- Needles/Ticks: `#1C1C1E` `2px` bar with `1.5px #FFFFFF` halo on pastel/semantic tracks.

## 4. SVG RE-TINT RULES (LIGHT MODE CONTRAST FIX)
- Solar icons: `#3B82F6→#007AFF`, `#10B981→#147A3A/#34C759`, `#A855F7→#7C3AED/#AF52DE`, `#8B5CF6→#5856D6`, `#F59E0B→#B25000/#FF9500`, `#06B6D4→#006CA6/#32ADE6`, `#94A3B8→#636366`, `#64748B→#6E6E73`.
- Garmin icons (CRITICAL `#F8FAFC` invisible on white): replace `#F8FAFC→#1C1C1E` (except laces on blue body in `running-shoe`, star `#FF9500`/`#5856D6` in `sleep-zz-star`), `#94A3B8→#636366`/`#8E8E93`.
- `MuscleGroupTargetIcon`: body `#E5E5EA`/`#F2F2F7`, contour `#C7C7CC`, primary `#AF52DE`/`#5856D6`, secondary `#007AFF`/`#32ADE6`.

## 5. R5 FITNESS SCORE (OPTION B — EXACT LAYOUT)
- **Data:** `84/100` (`0.30×88 + 0.30×79 + 0.40×85`), pills `Óptimo` + `+4 vs 7d` (`#E8F8EE`/`#147A3A`), 7D `[78,80,79,82,81,80,84]` (`Media 6d: 80`), causal `"Sueño 88 y VHR +8% impulsan tu nivel · Luz verde carga alta"`.
- **`DB_07_Closing_FitnessScore` (`390×844, br:44`):**
  - Header (`y:66..118`): eyebrow `"DAILY BRIEFING COMPLETADO · 7 / 7"` (`#147A3A`), title `"Fitness Score"` (`28px 700 #000000`).
  - Card 1 Hero (`x:16, y:126, w:358, h:274, br:24`): `240°` horseshoe arc (`204×204`, track `#E5E5EA`, active `#34C759`, stroke `15px round`), center `"84"` (`58px 700 #1C1C1E`), `"/ 100"` (`#6E6E73`), pills `Óptimo` + `+4 vs 7d`, bottom causal chip (`x:14, y:226, w:330, h:34, br:12, #F2F2F7`).
  - Card 2 Pillars (`x:16, y:412, w:358, h:196, br:24`): 3 rows separated by `#E5E5EA`: Descanso `30%` `88` vs `Meta 75` (`#5856D6`/`#EEEEFC`), Nutrición `30%` `79` vs `Meta 80` (`#007AFF`/`#E6F2FF`, delta `#B25000`), Actividad `40%` `85` vs `Meta 75` (`#34C759`/`#E8F8EE`), each with `#1C1C1E` `Meta` tick.
  - Card 3 Sparkline 7D (`x:16, y:620, w:358, h:92, br:20`): Bezier `#34C759`, `L..D` `#6E6E73`.
  - CTA (`x:16, y:728, w:358, h:52, br:14, #0066CC`): `"Ir a Home"` `#FFFFFF`.
- **`Tab_01_Home` (`FitnessScoreHero`, `358×152, br:24`):** Left `240°` arc (`108×108`, `84`, `Óptimo`, `+4 ↑`); Right 3 weighted bars w/ `#1C1C1E` `Meta` ticks; bottom hairline + `"Impulsado por Sueño (88) · Luz verde hoy ›"`.
- **`Tab_02_Salud`:** Top capsule `"Fitness Score 84 · Óptimo · +4 vs 7d · Ver ›"` (`#0066CC` link) + `#1C1C1E` `Basal/Meta` ticks on HRV/Readiness.

## 6. PENPOT TARGET SCOPE (LIGHT MODE REDESIGN)
- `00_Assets`: 4 frames (`01_Color_Tokens`, `02_Typography_Scale`, `03_Apple_Light_Icons`, `04_Core_Components` incl. `FitnessScore_OptionB` & floating `BottomTabBar`).
- `01_DailyBriefing`: 8 boards (`DB_01`..`DB_07` incl. `DB_05a`/`DB_05b`), all `390×844, br:44`.
- `02_Core_Tabs`: 8 boards (`Tab_01_Home`, `Tab_02_Salud`, `Tab_03_Entrenamiento_Plan`, `Tab_03b_Modo_Gimnasio_En_Vivo`, `Tab_04_Nutricion`, `Tab_03c_Entrenamiento_Progresion`, `Detail_Sueno_Extenso`, `Detail_Sesion_Running_Rapida`), all `br:44`, light GPS map on `Detail_Sesion_Running_Rapida`.
