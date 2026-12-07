# DailyFitness

> **ALCANCE ACTIVO (WEB MVP — `ADR-002`):** El desarrollo activo del proyecto sigue la arquitectura **Web MVP** definida en [`docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md`](docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md) (**React 19 + Vite 8 + TypeScript 7 + Tailwind v4** · **Python 3.14 + FastAPI + LangGraph** · **Neon Free UE PostgreSQL 17 + `pgvector` HNSW**) junto a los requisitos congelados de [`docs/core/02-REQUIREMENTS_AND_USE_CASES.md`](docs/core/02-REQUIREMENTS_AND_USE_CASES.md) y los 32 tokens Light Mode iOS 26 de [`tokens/dailyfitness.tokens.json`](tokens/dailyfitness.tokens.json). La arquitectura móvil descrita a continuación corresponde a la **Fase Móvil Futura (`ADR-001`)** y este `README.md` se reescribirá por completo para portfolio en la Semana 5.

> **Plataforma móvil nativa (Android + iOS) de salud integral, entrenamiento híbrido (Running + Fuerza) y nutrición dinámica.**  
> Diseño *Híbrido Premium* (*Liquid Glass* sobre OLED `#090A0F` + lenguaje visual Garmin), arquitectura *local-first* (`<300ms`) y gobernanza documental bajo metodología **OpenSpec**.

![Status](https://img.shields.io/badge/status-Hito%200%20%E2%80%94%20Governance%20%26%20Architecture-3B82F6?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Android%20%2B%20iOS-090A0F?style=flat-square)
![Stack](https://img.shields.io/badge/stack-Expo%20%7C%20TypeScript%20%7C%20NativeWind%20%7C%20Reanimated%20%7C%20Supabase-10B981?style=flat-square)
![Design](https://img.shields.io/badge/design-W3C%20DTCG%20%7C%20Penpot%20MCP-A855F7?style=flat-square)

---

## 1. Propuesta de Valor

Los atletas híbridos y usuarios avanzados de salud suelen fragmentar sus datos entre 4 o 5 aplicaciones (reloj deportivo, app de gimnasio, contador calórico, calendario y métricas de recuperación). **DailyFitness** unifica descanso, carga cardiovascular, fatiga neuromuscular (SNC), agenda diaria y balance calórico dinámico en una sola experiencia móvil **Data-First**: máximo dato visual accionable, mínimo ruido textual y cero fricción al despertar o entre series.

### Pilares de Producto (Versión Full)
- **Daily Briefing (Coreografía de Papel Continuo — 7 bloques):** recorrido vertical orgánico al abrir la app cada mañana con transición ambiental cromática: Saludo + Mini Google Calendar → Sueño nocturno violeta con hipnograma cronológico Garmin → VHR nocturno con barra continua, aguja y banda basal → Estado de Entreno (estilo Garmin) → Entreno recomendado (Running con categorías Garmin o Gimnasio con Mapa Muscular) → Tendencias (VO2 Max Hero + Readiness) → Cierre directo con Fitness Score.
- **Home (Centro de Mando *Above the Fold*):** cuadrícula Bento *Liquid Glass* sin botones de ruido: Mini Google Calendar interactivo, Fitness Score horizontal (`30/30/40`), Entreno de Hoy con carrusel de 2 puntos en días de doble sesión, Nutrición completa (anillo Kcal multicolor + barras P/CH/G) y Fatiga Sistémica.
- **Salud (Biometría Accionable):** rangos basales actuales con aguja animada (*slow-down* orgánico), vistas extensas de Nivel 2 (ej. Sueño Extenso) y gráficas suaves de 7 días (Sueño, VHR, FC Reposo, Recuperación SNC, Edad Fit y Readiness).
- **Entrenamiento (Cross-Training + Modo Gimnasio en Vivo + Vista Rápida de Sesión):** sub-navegación `Plan | Progresión`, calendario `7D` desplegable a mes, bloques de intervalos de Running, **Vista Rápida de Sesión en 1 sola cara** (mapa GPS, métricas clave y gráfica ritmo/FC) y **Modo Gimnasio en Vivo estilo Hevy/Liftoff** para rutinas preestablecidas con columna `Anterior`, `Kg`/`Reps` tabulares, háptica por serie, cronómetro de descanso y cierre **sRPE (1–10)**.
- **Nutrición Dinámica:** barra única multicolor de Kcal (**base** + **compensación de Banco Semanal `#8B5CF6`** + **actividad de hoy `#06B6D4`**), desglose completo P/CH/G, Banco Semanal (`L–D`) y seguimiento de peso con curva proyectada.

---

## 2. Arquitectura del Sistema

```mermaid
flowchart TB
    subgraph CLIENT["Cliente Móvil Nativo (iOS-First — Expo / React Native)"]
        UI["UI Liquid Glass + Garmin<br/>NativeWind + Reanimated Worklets"]
        MMKV[("Caché Local Sincrónica<br/>react-native-mmkv (<300ms)")]
        MATH["Motor Determinista (TypeScript)<br/>Fitness Score · VHR/SWC · Carga · Banco Kcal"]
        HEALTH["Adaptadores Nativos<br/>react-native-health (HealthKit)<br/>react-native-health-connect"]
    end

    subgraph EXTERNAL["Fuentes Externas"]
        APPLE["Apple Health / Health Connect<br/>(Garmin, Sueño, VHR, Nutrición, Peso)"]
        GCAL["Google Calendar API<br/>(Agenda diaria interactiva)"]
    end

    subgraph CLOUD["Backend Seguro (Supabase)"]
        AUTH["Supabase Auth"]
        PG[("PostgreSQL + JSONB<br/>+ Row Level Security (RLS)")]
    end

    APPLE -->|"Lectura incremental"| HEALTH
    GCAL -->|"Eventos del día"| UI
    HEALTH --> MATH
    MATH <-->|"Hidratación instantánea"| MMKV
    MMKV -->|"Render sin pantalla en blanco"| UI
    UI <-->|"Sync autenticado (JWT)"| AUTH
    AUTH --> PG
    MATH <-->|"Persistencia y respaldo"| PG
```

---

## 3. Stack Tecnológico

| Capa | Tecnología | Propósito / Decisión de Ingeniería |
| :--- | :--- | :--- |
| **Framework Móvil** | React Native + Expo | Desarrollo iOS-first con despliegue nativo multiplataforma y módulos nativos modernos. |
| **Lenguaje** | TypeScript (modo `strict`) | Seguridad de tipos de extremo a extremo para contratos biométricos y dominio matemático. |
| **Estilos & Tokens** | NativeWind (TailwindCSS) + W3C DTCG | Sistema de diseño escalable sobre OLED `#090A0F` con superficies *Liquid Glass* (`1px` especular) y `tabular-nums`. |
| **Animaciones & Háptica** | React Native Reanimated + Expo Haptics | Coreografía de 60/120 fps en hilo UI: papel continuo, agujas con *slow-down* y llenado radial de discos. |
| **Caché Local** | `react-native-mmkv` | Lectura síncrona C++/JSI en `<300ms` al arranque para hidratación instantánea sin pantallas en blanco. |
| **Biometría Nativa** | `react-native-health` / `react-native-health-connect` | Integración directa con HealthKit (iOS) y Health Connect (Android). |
| **Back-End & BD** | Supabase (PostgreSQL + JSONB + RLS) | Persistencia relacional combinada con JSONB para telemetría/series y aislamiento estricto por usuario mediante RLS. |
| **Diseño Visual & IA** | Penpot MCP + OpenSpec | Flujo de diseño vectorial iterativo con capa de revisión visual `AI_FEEDBACK` y trazabilidad documental. |

---

## 4. Decisiones de Ingeniería Destacadas

1. **Hidratación Instantánea `<300ms` (Cero Pantallas en Blanco):** al abrir la app, los discos, agujas y barras se renderizan desde `react-native-mmkv` con el último estado conocido y transicionan suavemente al completarse la sincronización en segundo plano.
2. **Estabilidad Numérica (`tabular-nums`) y Accesibilidad WCAG:** cada cifra dinámica usa ancho de dígito fijo para eliminar desplazamientos horizontales en contadores, tablas de gimnasio y cronómetros; todo estado cromático se acompaña de icono y etiqueta.
3. **Motor Determinista Testeable:** toda la matemática fisiológica y nutricional vive desacoplada de la UI en módulos puros de TypeScript con cobertura unitaria.
4. **Seguridad y Privacidad por Diseño:** políticas RLS en todas las tablas de PostgreSQL, cero secretos en el repositorio y uso exclusivo de datos sintéticos en entornos de demostración y capturas.
5. **Gobernanza OpenSpec Multichat:** documentación viva indexada en [`docs/MASTER_INDEX.md`](docs/MASTER_INDEX.md) con carga selectiva de contexto y trazabilidad histórica por área en `docs/history/`.

---

## 5. Galería Visual y Prototipos

> *Sección reservada para capturas de alta resolución desde Penpot y grabaciones del simulador iOS generadas exclusivamente con datos sintéticos (Hitos 1–3).*

| Daily Briefing (7 Bloques) | Home (Bento Liquid Glass) | Modo Gimnasio en Vivo | Nutrición Dinámica |
| :---: | :---: | :---: | :---: |
| *Próximamente* | *Próximamente* | *Próximamente* | *Próximamente* |

---

## 6. Estructura del Repositorio

```text
dailyfitness/
├── .agents/                    # Reglas y workflows persistentes de gobernanza IA y Penpot MCP
│   ├── rules/
│   └── workflows/
├── app/                        # Rutas Expo Router (Hito 1+)
├── src/                        # Código fuente modular (domain, features, components, services, theme)
├── supabase/                   # Migraciones SQL, políticas RLS y seeds sintéticos (Hito 1+)
├── assets/                     # Iconografía SVG estilo Garmin, fuentes y mocks sintéticos
├── docs/                       # Única fuente de verdad OpenSpec
│   ├── MASTER_INDEX.md         # Índice maestro y árbol de dependencias
│   ├── core/                   # Arquitectura, ADRs y motor matemático
│   ├── frontend/               # Guía UI/UX v2.4 y specs de componentes
│   ├── backend/                # Esquema PostgreSQL/RLS y contratos de sincronización
│   ├── design/                 # Setup Penpot MCP y documentación visual
│   ├── infra/                  # Testing, CI/CD y gobernanza de releases
│   └── history/                # Logs de continuidad multichat por área
├── .env.example                # Plantilla segura de variables de entorno (sin secretos)
├── .gitignore                  # Blindaje para Expo, secretos y exportaciones reales de salud
└── README.md
```

---

## 7. Instalación Local (Preparado para Hito 1)

> El proyecto se encuentra actualmente en **Hito 0 (Gobernanza, Arquitectura y Sistema de Diseño)**. Una vez inicializado el código Expo en el Hito 1, el arranque local seguirá este flujo limpio:

```bash
# 1. Clonar el repositorio
git clone <URL_DEL_REPOSITORIO>
cd dailyfitness

# 2. Instalar dependencias
npm install

# 3. Configurar variables de entorno locales (nunca subir .env)
cp .env.example .env

# 4. Ejecutar en simulador iOS / Android (modo datos sintéticos disponible)
npx expo start
```

---

## 8. Hoja de Ruta (Roadmap por Hitos)

- [x] **Pre-Hito 0:** Especificación Maestra UI/UX v2.4, guía Penpot MCP y gobernanza OpenSpec (`MASTER_INDEX`, logs de historial, reglas y `.gitignore`).
- [x] **Hito 0 — Arquitectura y Fundación Visual:** `01-ARCHITECTURE.md`, `ADR-001`, `.env.example`, tokens W3C DTCG, 13 iconos SVG Garmin y prototipo completo en Penpot (`00_Assets`, 7 pantallas `01_DailyBriefing`, 5 pantallas `02_Core_Tabs` + capas `AI_FEEDBACK`).
- [ ] **Hito 1 — Scaffolding, Dominio y Datos:** Proyecto Expo + TypeScript estricto + NativeWind + Reanimated + MMKV, motor matemático determinista con tests unitarios, esquema Supabase + RLS y proveedor de mocks sintéticos.
- [ ] **Hito 2 — Daily Briefing y Home:** Coreografía de papel continuo (7 bloques), Bottom Tab flotante Garmin y Home *Above the Fold* con hidratación `<300ms`.
- [ ] **Hito 3 — Entrenamiento, Salud y Nutrición:** Modo Gimnasio en Vivo + sRPE, bloques de Running, rangos de Salud 7D y barra multicolor de Kcal + Banco Semanal.
- [ ] **Hito 4 — Integraciones Nativas y Pulido Portfolio:** HealthKit / Health Connect, Google Calendar interactivo, CI/CD en GitHub Actions, capturas/demos finales y release `v1.0.0`.

---

## 9. Privacidad y Datos de Demostración

Este repositorio no contiene datos biométricos reales, credenciales ni rutas locales. Todas las capturas, seeds de base de datos y pruebas automatizadas emplean **datos sintéticos**.
