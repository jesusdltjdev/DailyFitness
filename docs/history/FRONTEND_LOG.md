# FRONTEND LOG — DailyFitness

> **Área:** Front-End Móvil (React Native / Expo, TypeScript estricto, NativeWind, Reanimated, MMKV)  
> **Regla de mantenimiento:** Actualizar tras cada cambio significativo en pantallas, componentes, animaciones, navegación, estado o caché local, y al menos cada 3–5 prompts con modificaciones efectivas (y siempre antes de cerrar un chat efímero).

---

## [2026-11-25] — Ruta canónica y saneamiento de `04-UI_UX_GUIDELINES.md`
- **Chat / Contexto origen:** Arquitectura / Release Management (arranque validado)
- **Qué se cambió:**
  - Movida la especificación UI/UX v2.4 a `docs/frontend/04-UI_UX_GUIDELINES.md` y corregida la referencia obsoleta a Figma en Fase 1 (actualizada a Penpot vía Penpot MCP).
- **Por qué se decidió así:**
  - Establecer la ruta canónica sin espacios ni tildes para referencias desde reglas de Antigravity, Penpot MCP y futuros specs de componentes.
- **Archivos afectados:**
  - `docs/frontend/04-UI_UX_GUIDELINES.md`
  - `docs/history/FRONTEND_LOG.md`
- **Ideas / Pendientes para futuros chats:**
  - Tras cerrar Hito 0 (`01-ARCHITECTURE.md`), arrancar Hito 1 (scaffolding Expo + NativeWind + Reanimated + MMKV).

## [2026-11-25] — Línea base documental de Front-End y UI/UX v2.4
- **Chat / Contexto origen:** Arquitectura / Release Management (arranque del proyecto)
- **Qué se cambió:**
  - Indexada la especificación maestra `Guía Maestra UI UX — DailyFitness (v2.4).md` en `docs/MASTER_INDEX.md` (pendiente de mover a `docs/frontend/04-UI_UX_GUIDELINES.md`).
  - Fijados como pilares innegociables de implementación futura: React Native (Expo), TypeScript estricto, NativeWind, React Native Reanimated, `react-native-mmkv` (`<300ms` hidratación sin pantallas en blanco), estética *Liquid Glass* (`#090A0F` + borde especular `1px`) + paleta/iconografía Garmin, `tabular-nums` en toda cifra y Versión Full únicamente (sin Free/Paywall).
- **Por qué se decidió así:**
  - Mantener una única fuente de verdad antes de iniciar el scaffolding de Expo y asegurar coherencia entre los futuros chats de Front-End y Diseño.
- **Archivos afectados:**
  - `docs/MASTER_INDEX.md`
  - `docs/history/FRONTEND_LOG.md`
- **Ideas / Pendientes para futuros chats:**
  - Definir `docs/frontend/06-COMPONENT_SPECS.md` traduciendo los tokens W3C DTCG de v2.4 a configuración NativeWind/Tailwind.
  - En Hito 1 (tras cerrar Hito 0), inicializar proyecto Expo con TypeScript estricto, Expo Router, NativeWind, Reanimated y MMKV.
  - Planificar worklets Reanimated para: papel continuo Daily Briefing, `RangeNeedleBar` con *slow-down*, `MacroRingsPanel` / `StackedCalorieAdjustmentBar` multicolor (`#8B5CF6` + `#06B6D4`) y `LiveGymWorkoutView`.
