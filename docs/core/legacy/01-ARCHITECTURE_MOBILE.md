# Arquitectura Técnica Oficial — DailyFitness

- **Estado:** Histórico
- **Versión:** 1.1
- **Última revisión:** 2026-12-06
- **Responsable:** `jesusdltjdev`

> **AVISO DE ALCANCE (WEB MVP vs. FASE MÓVIL):** Este documento corresponde a la **Fase Móvil Futura (`ADR-001`)** y se conserva como referencia de flujos y paridad nativa. Para el **Web MVP activo**, prevalecen estrictamente `docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md`, `docs/core/02-REQUIREMENTS_AND_USE_CASES.md` y los 32 tokens Light Mode iOS 26 de `tokens/dailyfitness.tokens.json`.

> **Área:** Core / Arquitectura  
> **Relación:** Reemplaza la propuesta *Web-First PWA* de `docs/core/00-CONCEPT_VISION_LEGACY.md` (ver justificación en `docs/core/adr/ADR-001-mobile-native-expo-supabase.md`). Complementa a `docs/frontend/04-UI_UX_GUIDELINES.md`.

---

## 1. Principios Arquitectónicos Innegociables

1. **Nativo Multiplataforma Real (Android + iOS — Primera Prueba en Android):** Experiencia fluida a 60/120 fps sobre React Native (Expo con *Development Build / Prebuild* para módulos nativos). **Android** será la primera plataforma de validación en dispositivo físico (`react-native-health-connect`, gestos de navegación y superficies *Liquid Glass* optimizadas para GPU Android), manteniendo paridad total con **iOS** (`react-native-health` / HealthKit).
2. **Local-First `<300ms` (Cero Pantallas en Blanco):** Al abrir la app, el estado diario se hidrata de forma síncrona desde `react-native-mmkv` (JSI/C++) antes del primer frame interactivo; la sincronización remota y biométrica corre en segundo plano y anima transiciones sin parpadeos.
3. **Motor Matemático Puro y Determinista:** Toda lógica fisiológica y nutricional (Fitness Score, VHR/SWC, Carga Aguda vs. Crónica, fatiga sistémica cardio + SNC sRPE, Banco Semanal calórico) vive en TypeScript puro en `src/domain/`, desacoplado de React, Expo y Supabase, con 100 % de testabilidad unitaria.
4. **Privacidad y Seguridad por Diseño:** Row Level Security (RLS) obligatorio en todas las tablas de Supabase por `auth.uid()`, tokens de sesión en almacenamiento seguro del SO (`expo-secure-store`) y modo **Datos Sintéticos (`MockDataProvider`)** para simulador, tests y demos de portfolio.
5. **Solo Versión Full:** Sin feature-flags de paywall ni lógica condicional Free/Pro. El perfil de enfoque deportivo (*Salud General, Ganar Músculo, Correr, Atleta Híbrido*) solo reordena la prioridad vertical de tarjetas en Home y Entrenamiento.

---

## 2. Diagrama de Capas y Dirección de Dependencias

```mermaid
flowchart TB
    subgraph PRESENTATION["Capa de Presentación (UI Thread / React Native)"]
        ROUTER["app/ (Expo Router)<br/>Onboarding · Daily Briefing · 4 Tabs · Live Gym"]
        FEATURES["src/features/<br/>Pantallas y Hooks de Caso de Uso"]
        COMPONENTS["src/components/<br/>Diseño Atómico Liquid Glass + Garmin<br/>NativeWind + Reanimated Worklets"]
    end

    subgraph DOMAIN["Capa de Dominio Puro (Zero Framework Dependencies)"]
        MATH["src/domain/<br/>FitnessScore · HRVBaseline · LoadRatio<br/>SystemicFatigue · WeeklyCalorieBank · GymMetrics"]
        TYPES["src/domain/types/<br/>Contratos estrictos TypeScript"]
    end

    subgraph INFRA["Capa de Servicios y Adaptadores (src/services/)"]
        CACHE[("MMKV Store<br/>Hidratación síncrona <300ms<br/>+ Cola offline")]
        HEALTH["HealthAdapter<br/>react-native-health (iOS)<br/>react-native-health-connect (Android)"]
        GCAL["CalendarAdapter<br/>Google Calendar Read-Only (Hoy)"]
        SUPA["SupabaseAdapter<br/>Auth + PostgreSQL JSONB + RLS"]
        MOCK["MockDataProvider<br/>Datos sintéticos deterministas"]
    end

    ROUTER --> FEATURES
    FEATURES --> COMPONENTS
    FEATURES --> MATH
    FEATURES --> INFRA
    COMPONENTS --> TYPES
    INFRA --> TYPES
    MATH --> TYPES

    HEALTH -.->|"Modo Demo/Simulador"| MOCK
    SUPA -.->|"Modo Offline/Demo"| CACHE
```

### Regla Estricta de Límites de Módulos
- `src/domain/` **NO** puede importar `react`, `react-native`, `expo-*`, `@supabase/*` ni `react-native-mmkv`.
- `src/components/` recibe props tipadas y renderiza UI; **NO** realiza llamadas directas a Supabase ni a HealthKit/Health Connect.
- `src/features/` orquesta casos de uso consumiendo adaptadores de `src/services/` y funciones puras de `src/domain/`.

---

## 3. Stack Tecnológico Aprobado

| Capa | Tecnología | Notas Técnicas Clave |
| :--- | :--- | :--- |
| **Runtime Móvil** | React Native + Expo (Dev Client / Prebuild) | Necesario para enlazar módulos nativos JSI (`mmkv`, `health`, `health-connect`). |
| **Enrutamiento** | Expo Router | Flujo inicial condicional (Onboarding → Daily Briefing 1ª apertura/día → Bottom Tab Bar flotante de 4 pestañas). |
| **Lenguaje** | TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) | Cero `any` implícitos ni silencios de tipos en contratos de datos. |
| **Estilos** | NativeWind (TailwindCSS) + Tokens W3C DTCG | Traducción directa de los tokens de `04-UI_UX_GUIDELINES.md` (`#090A0F`, Liquid Glass, acentos Garmin, `tabular-nums`). |
| **Animaciones y Háptica** | React Native Reanimated + `expo-haptics` | Worklets en hilo UI: papel continuo del Daily Briefing, `RangeNeedleBar` con *slow-down*, anillos Kcal multicolor y háptica quirúrgica. |
| **Caché y Estado Local** | `react-native-mmkv` + Zustand (persistido en MMKV) | Lectura síncrona `<300ms` al arranque + cola de escritura offline para Modo Gimnasio en Vivo y peso manual. |
| **Biometría Nativa** | `react-native-health` (iOS) / `react-native-health-connect` (Android) | Encapsulados detrás de una interfaz única `HealthDataSource`. |
| **Back-End** | Supabase (Auth + PostgreSQL + JSONB + RLS) | Tablas normalizadas para entidades core + JSONB validado para series de gimnasio, fases de sueño e intervalos de carrera. |

---

## 4. Estrategia *Local-First* (`<300ms`) y Modo Offline

```mermaid
sequenceDiagram
    participant U as Usuario
    participant UI as App (Home / Daily Briefing)
    participant MMKV as react-native-mmkv
    participant SYNC as SyncOrchestrator
    participant HC as HealthKit / Health Connect
    participant DB as Supabase (RLS)

    U->>UI: Abre DailyFitness
    UI->>MMKV: Lectura síncrona de DailySnapshot (<50ms)
    MMKV-->>UI: Último estado conocido
    UI-->>U: Render completo sin pantalla en blanco (<300ms)

    par Sincronización no bloqueante (SyncHeaderIndicator)
        UI->>SYNC: Trigger background refresh
        SYNC->>HC: Lectura incremental (sueño, VHR, actividad, kcal, peso)
        HC-->>SYNC: Registros nuevos
        SYNC->>SYNC: Recalcula dominio (Fitness Score, Banco Semanal)
        SYNC->>MMKV: Actualiza caché local
        SYNC->>DB: Upsert autenticado (JWT + RLS)
        MMKV-->>UI: Emite nuevo snapshot
        UI-->>U: Transición animada suave sin parpadeos
    end
```

### Operaciones Offline Críticas (Garantía de Cero Pérdida)
- **Modo Gimnasio en Vivo (`LiveGymWorkoutView`):** Cada serie marcada (`Kg`, `Reps`, check háptico, temporizador y cierre `sRPE 1–10`) se persiste inmediatamente en `MMKV` y se encola en `pending_mutations`. Al recuperar conectividad, `SyncOrchestrator` sincroniza de forma idempotente (clave UUID generada en cliente) con Supabase.
- **Registro de Peso Manual y Decisiones de Reprogramación:** Mismo patrón *optimistic update* + cola idempotente.

---

## 5. Estrategia de Datos Sintéticos y Portfolio (`MockDataProvider`)

Para garantizar que cualquier reclutador, evaluador o simulador iOS/Android pueda experimentar la app completa **sin credenciales reales ni reloj físico**:

- Controlado por `EXPO_PUBLIC_USE_MOCK_DATA=true` en `.env` (valor por defecto en `.env.example`).
- Implementa exactamente las mismas interfaces (`HealthDataSource`, `CalendarDataSource`, `PersistenceRepository`) que los adaptadores reales.
- Genera un escenario realista coherente de 14 días (sueño con fases, VHR con banda basal, carrera por intervalos, rutina de gimnasio preestablecida con columna `Anterior`, nutrición con saldo de Banco Semanal y actividad del día, y 2 eventos de Google Calendar).

---

## 6. Seguridad, Privacidad y Presupuestos de Rendimiento

### Seguridad
- **Row Level Security (RLS):** 100 % de las tablas en Supabase activan `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` con políticas `auth.uid() = user_id`.
- **Variables de entorno:** Solo claves públicas diseñadas para cliente llevan prefijo `EXPO_PUBLIC_` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, OAuth Client IDs). Jamás exponer `SERVICE_ROLE_KEY` en la app móvil.
- **Almacenamiento sensible:** Tokens OAuth y sesión de Supabase guardados mediante `expo-secure-store` (Keychain en iOS / Keystore en Android), nunca en texto plano ni en logs.

### Presupuestos de Rendimiento (*Performance Budgets*)
- **Hidratación inicial (TTI desde caché MMKV):** `< 300 ms`.
- **Animaciones Reanimated (Daily Briefing, agujas, anillos):** `60 fps` sostenidos (`120 fps` en ProMotion) sin trabajo pesado en el hilo JS.
- **Estabilidad de diseño:** `0 px` de salto horizontal en cifras dinámicas (`fontVariant: ['tabular-nums']` obligatorio).
- **Resiliencia ante falta de hardware:** Degradación elegante según Sección 6.2 de `docs/frontend/04-UI_UX_GUIDELINES.md` (sin ceros falsos ni alertas rojas espurias).
