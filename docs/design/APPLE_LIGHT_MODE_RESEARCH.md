# APPLE_LIGHT_MODE_RESEARCH [AI-FIRST DENSE SPEC]
> status: exploratory-v1.0 | date: 2026-11-26 | dark_ssot_intact: `04-UI_UX_GUIDELINES.md`, `dailyfitness.tokens.json` | ai_feedback_layers: DISABLED

## 1. CORE VISUAL GRAMMAR (iOS 26 / Apple Health Light Mode)
- **Content vs Controls ("Never Glass-on-Glass"):**
  - `canvas`: `#F2F2F7` (iOS `systemGroupedBackground`) + top pastel aurora wash `y:0..240` fading into `#F2F2F7`.
  - `content_cards`: 100% opaque `#FFFFFF`, `br:24` (Hero) / `20` (Bento), whisper shadow `0 2px 12px rgba(0,0,0,0.04)`, edge `0.5px rgba(0,0,0,0.04)`, internal dividers `0.5pt #E5E5EA`.
  - `liquid_glass_controls_only`: Floating `BottomTabBar` (`350x62, br:999, rgba(255,255,255,0.78), stroke 1px rgba(255,255,255,0.90), shadow 0 8px 24px rgba(0,0,0,0.08)`), active pill `rgba(120,120,128,0.12)`. Penpot rule: blur ONLY on separate backdrop rect behind crisp icons.
- **Hard vs Soft Balance (from user refs REF-USR-01..07):**
  - *Soft:* top aurora wash, opaque rounded `#FFFFFF` cards, thick `240°` rounded horseshoe arc, floating Liquid Glass tab capsule.
  - *Hard:* `1px` ruler ticks (`#8E8E93`), `2px` `#1C1C1E` `Meta/Basal` vertical markers (with `1px` `#FFFFFF` halo), `SF Pro Rounded` `tabular-nums`, `0.5pt` hairlines, 90/10 color restraint (90% neutral canvas/white, 10% semantic data).
- **Concentric Geometry:** screen `br:44` (`clipContent:true`, `1px rgba(0,0,0,0.08)` bezel) → hero card `24` → bento `20` → control `14` → subcard `12` → pill `999`.

## 2. DUAL CHROMATIC CALIBRATION (WCAG 2.1 AA >= 4.5:1 ON WHITE/PASTEL)
| Domain | Fill (Rings/Bars/Icons) | Ink (Text/Small Glyphs >=4.5:1) | Pastel Track (15-18%) |
| :--- | :--- | :--- | :--- |
| Recovery/Optimal/Carbs | `#34C759` | `#147A3A` | `#E8F8EE` |
| Cardio/Run/HRV/VO2/Prot | `#007AFF` | `#0066CC` (also primary CTA bg) | `#E6F2FF` |
| Peak/Gym/Hypertrophy | `#AF52DE` | `#7C3AED` | `#F3E8FF` |
| Sleep/Descanso/Bank | `#5856D6` | `#5856D6` | `#EEEEFC` |
| Maint/Caution/Fats | `#FF9500` | `#B25000` | `#FFF4E5` |
| Overload/Critical/HR | `#FF3B30` / `#FA114F` | `#D70015` / `#C81048` | `#FFEBEB` / `#FCE4EC` |
| TodayAct/REM/Weather | `#32ADE6` | `#006CA6` | `#E3F5FC` |
| Text/Chrome | Display `#000000` · Primary `#1C1C1E` · Secondary `#636366` · Axis/Inactive `#6E6E73` · Non-text chevron `#8E8E93` | — | Neutral `#E5E5EA` |

## 3. FITNESS SCORE REDESIGN (R5 — OPTION B SELECTED)
- **Evaluated:** Opt A (`360°` ring — collides visually with Kcal ring, passive) vs **Opt B (`240°` Horseshoe Arc + 3 weighted bars w/ `Meta` ticks + 1-line causal chip + 7D sparkline — WINNER)** vs Opt C (3-axis radar — poor scan at `390px`).
- **Math (exact deterministic 30/30/40):** `0.30×Descanso(88) + 0.30×Nutrición(79) + 0.40×Actividad(85) = 84.1 → 84/100`.
- **Utility Upgrades:** (1) `240°` horseshoe distinct from Kcal ring; (2) `Óptimo` + `+4 vs 7d` pills; (3) `#1C1C1E` `Meta` ticks (`75 / 80 / 75`) reveal `-1` Nutrición gap in <1s; (4) 1-line causal chip (`"Sueño 88 y VHR +8% impulsan tu nivel · Luz verde carga alta"`); (5) 7D sparkline `[78,80,79,82,81,80,84]` (`Media 6d: 80`).

## 4. VERIFIED SOURCES (22 WEB + 7 USER REFS)
- **Apple iOS 26 & HIG:**
  - NET-01: https://www.apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/
  - NET-02: https://www.apple.com/newsroom/2025/06/apple-elevates-the-iphone-experience-with-ios-26/
  - NET-03: https://developer.apple.com/design/human-interface-guidelines/materials
  - NET-04: https://developer.apple.com/design/human-interface-guidelines/tab-bars
  - NET-05: https://developer.apple.com/design/human-interface-guidelines/color
  - NET-06: https://developer.apple.com/design/human-interface-guidelines/typography
  - NET-07: https://developer.apple.com/design/human-interface-guidelines/charts | https://developer.apple.com/design/human-interface-guidelines/gauges | https://developer.apple.com/design/human-interface-guidelines/sf-symbols
  - NET-08: https://developer.apple.com/design/resources/
- **Apple Health & Fitness:**
  - NET-09: https://www.apple.com/health/
  - NET-10: https://support.apple.com/guide/iphone/view-your-health-data-iphe3d379c32/ios
  - NET-11: https://support.apple.com/en-us/108906 | https://www.apple.com/newsroom/2023/06/apple-provides-powerful-insights-into-new-areas-of-health/
  - NET-12: https://www.apple.com/newsroom/2024/06/watchos-11-brings-powerful-health-and-fitness-insights/
  - NET-13: https://support.apple.com/guide/watch/track-your-training-load-apde4c07a6cf/watchos | https://www.apple.com/newsroom/2024/09/watchos-11-is-available-today/
  - NET-14: https://support.apple.com/guide/iphone/see-your-activity-summary-iph4c34a8a95/ios
  - NET-15: https://www.apple.com/newsroom/2025/06/watchos-26-delivers-more-personalized-ways-to-stay-active-and-connected/
  - NET-16: https://support.apple.com/en-us/108790
  - NET-17: https://support.apple.com/guide/iphone/track-your-medications-iph811670c81/ios
- **Native iOS Health Benchmarks:**
  - NET-18 Gentler Streak: https://gentlerstreak.com/ | https://developer.apple.com/design/awards/
  - NET-19 Bevel: https://bevel.health/ | https://www.appshot.gallery/app/bevel-health-performance
  - NET-20 Athlytic: https://athlyticapp.com/
  - NET-21 Oura: https://ouraring.com/
  - NET-22 Ultrahuman/Livity/PeakWatch: https://ultrahuman.com/
- **User Refs:** `REF-USR-01..04` (WHOOP Healthspan/Sleep/Recovery/Home: precision ticks + causal driver + 90/10 restraint), `REF-USR-05..06` (Apple Health iOS 26 Summary & Exercise Ring: aurora wash + opaque `#FFFFFF` cards + floating Liquid Glass tab pill), `REF-USR-07` (Health Score `780`: `240°` horseshoe arc + `Baseline/Target` bar ticks).
