# MASTER INDEX — DailyFitness (OpenSpec Single Source of Truth)

> **Última actualización:** 2026-12-02  
> **Rol:** Índice maestro y tabla relacional de toda la documentación del repositorio **DailyFitness**.

---

## Protocolo Obligatorio de Lectura Selectiva (*Lazy Context Loading*)

Todo chat (persistente o efímero) que trabaje en este repositorio **DEBE** seguir esta secuencia al iniciar cualquier tarea:

1. **Leer primero este archivo (`docs/MASTER_INDEX.md`).**
2. **Consultar las últimas entradas del log de su área** en `docs/history/` (y `GLOBAL_LOG.md` si la tarea cruza varias áreas) para recuperar el contexto de otros chats.
3. **Abrir únicamente los documentos estrictamente necesarios** según la columna *Cuándo leerlo*. Prohibido cargar toda la documentación del repositorio si no aplica a la tarea.
4. **Registrar todo documento nuevo** en la tabla correspondiente de este índice en el mismo turno en el que se cree.

---

## Árbol de Dependencias Documentales

```mermaid
flowchart TD
    INDEX["docs/MASTER_INDEX.md<br/>(Entrada obligatoria)"]
    GOV[".agents/rules/00-project-governance.md<br/>(Reglas globales always_on)"]
    README["README.md<br/>(Escaparate Portfolio)"]

    subgraph HIST["Continuidad Multichat (docs/history/)"]
        GLOG["GLOBAL_LOG.md"]
        FLOG["FRONTEND_LOG.md"]
        BLOG["BACKEND_LOG.md"]
        DLOG["DESIGN_LOG.md"]
    end

    subgraph CORE["Core & Arquitectura (docs/core/)"]
        VISION["00-CONCEPT_VISION_LEGACY.md<br/>(v0.1 Referencia de dominio)"]
        ARCH["01-ARCHITECTURE.md<br/>(Hito 0)"]
        ADR1["adr/ADR-001-mobile-native-expo-supabase.md<br/>(Hito 0)"]
        MATH["02-DOMAIN_MATH_ENGINE.md<br/>(Hito 1)"]
    end

    subgraph FE["Front-End & Diseño"]
        UIUX["docs/frontend/04-UI_UX_GUIDELINES.md<br/>(SSOT UI/UX v2.4)"]
        SPEC_F2["docs/design/Especificación AI-First Comprimida (Lossless).md<br/>(SSOT Fase 2 Diseño)"]
        PENPOT["docs/design/PENPOT_MCP_ANTIGRAVITY_SETUP.md"]
        PENPOT_RULE[".agents/rules/penpot-ai-feedback.md<br/>(Activo)"]
        PENPOT_WF[".agents/workflows/review-penpot-feedback.md<br/>(Activo)"]
        COMP["docs/frontend/06-COMPONENT_SPECS.md<br/>(Hito 2)"]
    end

    subgraph BE["Back-End & Datos (docs/backend/)"]
        DB["03-DATABASE_SCHEMA_RLS.md<br/>(Hito 1)"]
        SYNC["05-HEALTH_SYNC_CONTRACTS.md<br/>(Hito 1)"]
    end

    INDEX --> GOV
    INDEX --> HIST
    INDEX --> README
    INDEX --> CORE
    INDEX --> FE
    INDEX --> BE

    VISION -.->|"Evoluciona a"| ARCH
    ARCH --> ADR1
    ARCH --> DB
    ARCH --> SYNC
    ARCH --> MATH
    UIUX --> SPEC_F2
    SPEC_F2 --> PENPOT
    UIUX --> PENPOT
    UIUX --> COMP
    PENPOT --> PENPOT_RULE
    PENPOT_RULE --> PENPOT_WF
    MATH --> DB
    SYNC --> COMP
```

---

## 1. Documentos Activos (En el Repositorio)

| Ruta | Área | Propósito | Estado | Última actualización | Cuándo leerlo |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `docs/MASTER_INDEX.md` | Core | Índice maestro de toda la documentación y mapa de dependencias. | Activo | 2026-11-25 | **Siempre**, como primer paso de cualquier chat o tarea. |
| `.agents/rules/00-project-governance.md` | Infra/Git | Regla persistente (`always_on`) de gobernanza OpenSpec, historial multichat, privacidad y Git. | Activo | 2026-11-25 | Inyectada automáticamente; revisar si se ajustan políticas del repo. |
| `.agents/rules/penpot-ai-feedback.md` | Diseño/Penpot | Regla `model_decision` para el flujo obligatorio de 5 pasos de `AI_FEEDBACK` en Penpot MCP (enlazada a `docs/frontend/04-UI_UX_GUIDELINES.md`). | Activo | 2026-11-25 | Activada automáticamente al trabajar con Penpot MCP o revisar diseños. |
| `.agents/workflows/review-penpot-feedback.md` | Diseño/Penpot | Workflow `/review-penpot-feedback` bajo demanda para auditar, aplicar y archivar capas `AI_FEEDBACK`. | Activo | 2026-11-25 | Al ejecutar sesiones de revisión visual en Penpot. |
| `README.md` | Core | Portada pública del repositorio orientada a portfolio técnico (arquitectura, stack, roadmap). | Activo (v1) | 2026-11-25 | Al cerrar hitos, añadir capturas/demos o actualizar stack/setup. |
| `docs/frontend/04-UI_UX_GUIDELINES.md` | Front-End / Diseño | *Single Source of Truth* de UI/UX (tokens W3C DTCG, estética Liquid Glass + Garmin, paridad Android + iOS, nuevo orden 7 bloques Daily Briefing, 4 pestañas, Vista Rápida de Sesión 1 cara y Modo Gimnasio en Vivo). | Activo (v2.5) | 2026-11-26 | Antes de diseñar pantallas en Penpot o implementar cualquier vista, animación o componente UI. |
| `docs/design/PENPOT_MCP_ANTIGRAVITY_SETUP.md` | Diseño/Penpot | Guía de conexión Penpot MCP (remoto/local), estructura de páginas del archivo y protocolo `AI_FEEDBACK` en magenta `#FF00FF`. | Activo | 2026-11-25 | Al configurar Penpot MCP, crear boards o diagnosticar el puente MCP. |
| `docs/design/GEMINI_MASTER_PROMPT_FASE_2.md` | Diseño/Penpot | Prompt maestro para Gemini: cambios del Director de Diseño posteriores a `Arquitectura UX_UI`, auditoría de navegación completa, pantallas/flujos faltantes (añadir/crear ejercicio, etc.) y roadmap Fase 2 (prototipo). | Activo (v1.0) | 2026-12-02 | Al lanzar la investigación externa de pantallas faltantes y siguiente fase. |
| `docs/design/Especificación AI-First Comprimida (Lossless).md` | Diseño/Penpot | **SSOT activo de Fase 2 Diseño:** tokens WCAG AA recalibrados, flujos/navegación completos, 10 nuevos componentes `DF/*`, specs pixel-exactas de 24 boards nuevos (`P0`→`P2`) + 8 variantes expandidas, roadmap prototipo y stack Expo/Skia/MMKV/Supabase. | Activo (SSOT Fase 2) | 2026-12-02 | **Obligatorio** antes de construir pantallas Fase 2 en Penpot o implementar código; leer selectivamente por sección (`1`, `2`, `3`, `4` P0/P1/P2, `5`). |
| `docs/design/PENPOT_MCP_PLAYBOOK.md` | Diseño/Penpot | Playbook AI-First de Penpot 2.14/2.15 MCP: 32 Design Tokens nativos (`DailyFitness_iOS26_Light`), 6 Componentes Maestros Nativos (`Assets_09`) + 10 Fase 2 (`Assets_10`–`11`), estándar Sheet Modal, gotchas de prototipo y protocolo bajo consumo (~70 % menos tokens). | Activo (v1.2) | 2026-12-02 | **Siempre** antes de editar o crear pantallas en Penpot MCP. |
| `docs/design/00_ASSETS_BLUEPRINT.md` | Diseño/Penpot | Especificación exacta de las 3 páginas de Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`) y los 5 frames maestros de `00_Assets`. | Activo (v1.0) | 2026-11-26 | Antes de construir o auditar la página `00_Assets` y los boards de Penpot. |
| `tokens/dailyfitness.tokens.json` | Diseño / Front-End | **SSOT único W3C DTCG (Light Mode iOS 26 · `DailyFitness_iOS26_Light`, 32 tokens):** exportado 1:1 desde Penpot (`color.macro.fatInk` `#9A6700`, metadatos `uiOnly: true` en `#8E8E93`/`#CA8A04`), listo para Style Dictionary v4 → NativeWind + Skia (`src/theme/tokens.ts`). | Activo (SSOT v1.0) | 2026-12-02 | **Siempre** al mapear tokens a NativeWind/Skia (Hito 0+) o auditar contraste WCAG 2.1 AA. |
| `assets/design-tokens/dailyfitness.tokens.json` | Diseño / Front-End | Tokens W3C DTCG Modo Oscuro v1.0 (respaldo intacto; Dark Mode diferido a v1.2). | Legacy / Diferido v1.2 | 2026-11-26 | Solo al retomar Dark Mode en v1.2 o comparar contra la paleta oscura original. |
| `docs/design/APPLE_LIGHT_MODE_RESEARCH.md` | Diseño/Penpot | Research visual compacto AI-first (22 fuentes Apple HIG/Health + 7 refs usuario + selección Opción B Fitness Score). | Exploración (v1.0) | 2026-11-26 | Antes de tomar decisiones de identidad Apple Light Mode o Fitness Score. |
| `docs/design/APPLE_LIGHT_MODE_EXPLORATION.md` | Diseño/Penpot | Especificación compacta AI-first del rediseño exploratorio Apple Light Mode (bisel `44px`, aurora, SVG re-tint, Fitness Score Opción B, cero `AI_FEEDBACK`). | Exploración (v1.0) | 2026-11-26 | Antes de construir o verificar pantallas Light Mode en Penpot. |
| `docs/design/EXTERNAL_AI_APPLE_DESIGN_AUDIT_PROMPT.md` | Diseño/Penpot | Prompt maestro para auditoría externa profunda con capturas de Penpot y generación de especificación AI-first ejecutable al píxel. | Activo (v1.0) | 2026-11-27 | Para lanzar auditoría externa de calidad Apple y recoger la spec resultante en `docs/design/EXTERNAL_AI_APPLE_DESIGN_SPEC..md`. |
| `docs/design/EXTERNAL_AI_APPLE_DESIGN_SPEC..md` | Diseño/Penpot | Especificación Maestra Apple-Native iOS 26 Light Mode / Liquid Glass (tokens WCAG 2.1 AA, Tri-Arco Calibrado 360°, WWDC22 SwiftUI Charts, dataset Carlos, 16 pantallas y 12 puertas binarias PNG). | Activo (v1.0) | 2026-11-28 | SSOT de la ejecución Apple Light Mode iOS 26 en Penpot MCP (ignorar líneas 453/455 base64 al leer). |
| `docs/design/SeccionEntreno.md` | Diseño/Penpot | Spec de rediseño: Constancia Semanal estilo Strava (cero culpa, `8 semanas`), Análisis de Carrera completo (`Parciales` + 5 `RunMetricChartCard` `358×224`) y `Detail_Mapa_GPS_Fullscreen` (`390×844`). | Activo (v1.0) | 2026-11-29 | Al revisar o implementar Constancia Semanal, Análisis de Carrera o Mapa GPS maximizable. |
| `docs/design/Arquitectura UX_UI de DailyFitness.md` | Diseño/Penpot | Arquitectura UX/UI avanzada iOS 26 Light Mode: `LastActivityCard`, Historial Unificado, Resumen Post-Gimnasio, Casuísticas Live Gym, Meta Nutricional/BIA, Divulgación Progresiva, Scrubbing 60/120 fps y recalibración WCAG Fuerza (`#E06500`/`#B54708`). | Activo (v1.0) | 2026-11-29 | Al diseñar o implementar cualquiera de los 8 flujos avanzados (13 pantallas/modales nuevos + 6 actualizadas + `Assets_08`). |
| `docs/design/backups/dark-mode-v1/` | Diseño/Penpot | Respaldo completo del diseño oscuro v1 (`penpot_dark_snapshot.json` + 21 PNGs + `README.md` + versión fijada en Penpot). | Backup (v1.0) | 2026-11-26 | Solo para restaurar o comparar contra el modo oscuro previo (nunca leer el JSON de 4.5 MB en contexto). |
| `assets/icons/solar/` | Diseño / Front-End | Kit oficial de 19 SVGs **Solar Bold Duotone** (coloreados a paleta semántica Garmin + variantes inactivas `#64748B`), complemento de los 3 SVGs firma Garmin en `assets/icons/garmin/`. | Activo (v1.0) | 2026-11-26 | Al importar iconos en Penpot o integrarlos en React Native (`react-native-svg` / `react-native-solar-icons`). |
| `docs/core/01-ARCHITECTURE.md` | Core | Arquitectura técnica oficial: paridad nativa Android + iOS (primera validación en Android), capas limpias (`app/`, `src/domain/`, `src/features/`, `src/services/`), MMKV (`<300ms`), HealthKit/Health Connect, Supabase RLS y `MockDataProvider`. | Activo (v1.1) | 2026-11-26 | Antes de inicializar el código de la app, añadir dependencias o cruzar límites de módulos. |
| `docs/core/adr/ADR-001-mobile-native-expo-supabase.md` | Core | Registro de Decisión Arquitectónica: adopción oficial de React Native (Expo Dev Builds) + MMKV + Supabase frente a la PWA inicial de v0.1. | Aceptado | 2026-11-25 | Para consultar trade-offs del stack (Expo Dev Builds vs. Expo Go, PostgreSQL JSONB+RLS). |
| `.env.example` | Infra/Git | Plantilla segura con variables vacías y modo `EXPO_PUBLIC_USE_MOCK_DATA=true` para demos/simulador. | Activo | 2026-11-25 | Al configurar entorno local o añadir nuevas variables de entorno cliente. |
| `docs/core/00-CONCEPT_VISION_LEGACY.md` | Core | Borrador conceptual v0.1 (filosofía 2 capas, sensores Garmin/BIA, motor matemático). Stack web-first superado por React Native/Expo; conservado como referencia de dominio. | Legacy / Referencia | 2026-11-25 | Solo para consultar visión original de dominio, sensores externos y evolución futura. |
| `docs/history/GLOBAL_LOG.md` | Historial | Registro transversal de hitos, decisiones arquitectónicas globales y cambios estructurales del repo. | Activo | 2026-11-25 | Al abrir un chat general/arquitectura o al inicio de una tarea cross-area. |
| `docs/history/FRONTEND_LOG.md` | Historial | Registro evolutivo de la app móvil (Expo, React Native, NativeWind, Reanimated, MMKV, UI). | Activo | 2026-11-25 | Antes de iniciar cualquier tarea de Front-End y al cerrar cambios efectivos. |
| `docs/history/BACKEND_LOG.md` | Historial | Registro evolutivo de Supabase (PostgreSQL, JSONB, RLS), sincronización HealthKit/Health Connect y Calendar. | Activo | 2026-11-25 | Antes de iniciar cualquier tarea de Back-End/datos y al cerrar cambios efectivos. |
| `docs/history/DESIGN_LOG.md` | Historial | Registro evolutivo de Penpot, sistema de diseño, tokens W3C DTCG y rondas de `AI_FEEDBACK`. | Activo | 2026-11-25 | Antes de iniciar cualquier sesión de diseño visual en Penpot y al cerrarla. |

---

## 2. Documentos Previstos (Pendientes de Creación por Hito)

| Ruta prevista | Área | Propósito | Estado | Última actualización | Cuándo leerlo |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `docs/core/02-DOMAIN_MATH_ENGINE.md` | Core | Especificación formal del motor determinista: Fitness Score (30/30/40), VHR/SWC, Carga Aguda vs. Crónica, fatiga sistémica (cardio + sRPE SNC) y Banco Semanal calórico. | Previsto (Hito 1) | — | Al implementar la capa de dominio (`src/domain/`) y sus tests unitarios. |
| `docs/backend/03-DATABASE_SCHEMA_RLS.md` | Back-End | Esquema PostgreSQL en Supabase (tablas, columnas JSONB para series/fases de sueño/intervalos, índices y políticas RLS por `auth.uid()`). | Previsto (Hito 1) | — | Antes de escribir migraciones SQL, tipos de BD o consultas Supabase. |
| `docs/backend/05-HEALTH_SYNC_CONTRACTS.md` | Back-End | Contratos de lectura/escritura con `react-native-health`, `react-native-health-connect`, Google Calendar y estrategia de hidratación instantánea en `react-native-mmkv`. | Previsto (Hito 1) | — | Al construir adaptadores nativos de salud, caché local y sincronización. |
| `docs/infra/07-TESTING_AND_CI.md` | Infra/Git | Estrategia de tests (motor matemático, RLS, componentes UI), lint, typecheck estricto y pipelines de GitHub Actions. | Previsto (Hito 1) | — | Al configurar CI/CD o añadir suites de pruebas. |
| `docs/frontend/06-COMPONENT_SPECS.md` | Front-End | Mapeo de tokens W3C DTCG a NativeWind, contratos de props de componentes atómicos y worklets de Reanimated (agujas con *slow-down*, anillos multicolor, papel continuo). | Previsto (Hito 2) | — | Al implementar el sistema de diseño y componentes compartidos. |
