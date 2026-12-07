# ADR-001: Adopción de React Native (Expo) + MMKV + Supabase frente a Web-First PWA

- **Estado:** Sustituido por `ADR-003` (2026-12-07). Solo referencia histórica.
- **Fecha:** 2026-11-25
- **Área:** Core / Arquitectura
- **Sustituye a:** Sección 5 (*Estrategia Web-First PWA + Capacitor*) de `docs/core/00-CONCEPT_VISION_LEGACY.md`

---

## 1. Contexto

El borrador conceptual inicial (`00-CONCEPT_VISION_LEGACY.md`, v0.1) propuso comenzar con una **Web App / PWA** envoluble opcionalmente con Capacitor. Sin embargo, al madurar la especificación de producto en `docs/frontend/04-UI_UX_GUIDELINES.md` (v2.4), emergieron requisitos técnicos no negociables propios de una experiencia iOS-first de nivel nativo:

1. **Acceso directo y fiable a biometría del sistema operativo:** lectura nativa desde **Apple HealthKit** (`react-native-health`) y **Android Health Connect** (`react-native-health-connect`) sin depender de atajos manuales ni exportaciones web.
2. **Coreografía de movimiento y háptica nativa a 60/120 fps:** scroll orgánico de papel continuo en el *Daily Briefing*, desaceleración física (*slow-down*) en agujas de rango, llenado radial de anillos multicolor y retroalimentación háptica quirúrgica por serie/sRPE (`expo-haptics` + `react-native-reanimated`).
3. **Hidratación instantánea `<300ms` sin pantallas en blanco:** lectura síncrona desde almacenamiento local ultrarrápido al despertar la app.
4. **Persistencia segura multi-dispositivo y estándar de portfolio senior:** base de datos relacional moderna con soporte flexible para series/telemetría y aislamiento estricto por usuario.

---

## 2. Decisión

Adoptar el siguiente stack oficial para **DailyFitness**:

- **Cliente móvil:** **React Native con Expo** (usando *Expo Prebuild / Development Builds* para módulos nativos), **TypeScript en modo estricto**, **NativeWind (TailwindCSS)** y **React Native Reanimated**.
- **Caché y persistencia local:** **`react-native-mmkv`** (basado en JSI/C++ para lecturas síncronas `<300ms` y cola offline del Modo Gimnasio en Vivo).
- **Integración biométrica:** **`react-native-health`** (iOS) y **`react-native-health-connect`** (Android) detrás de un adaptador unificado.
- **Back-End y base de datos:** **Supabase** (**PostgreSQL + JSONB + Row Level Security**) con autenticación JWT.

---

## 3. Alternativas Evaluadas

| Alternativa | Ventajas | Motivo de Descarte |
| :--- | :--- | :--- |
| **Web PWA + Capacitor** *(propuesta v0.1)* | Un único despliegue web instantáneo y cero compilación nativa inicial. | Limitaciones graves en iOS Safari para HealthKit, háptica fina, animaciones a 120 fps sin jank del DOM y sensación *Liquid Glass* nativa. |
| **SwiftUI nativo exclusivo (iOS)** | Máxima integración nativa con Apple. | Cierra la puerta a Android (`Health Connect`) y exige reescribir todo si se desea soporte multiplataforma. |
| **Flutter + Firebase (Firestore)** | Excelente rendimiento gráfico nativo. | Menor sinergia con TypeScript end-to-end y modelado relacional/SQL (consultas agregadas de cargas 7D/28D y Banco Semanal son más limpias en PostgreSQL + JSONB + RLS que en NoSQL puro). |

---

## 4. Consecuencias y Compromisos (*Trade-offs*)

### Positivas
- **Experiencia nativa fluida en Android e iOS** con un único código base TypeScript, validando en **Android como primer dispositivo físico** (`react-native-health-connect`) con paridad completa para **iOS** (`react-native-health`).
- **Arribo inmediato de datos (`<300ms`)** gracias a MMKV, cumpliendo el principio de cero pantallas en blanco.
- **Seguridad auditable para portfolio:** PostgreSQL + RLS ofrece aislamiento demostrable a nivel de fila y migraciones SQL versionadas.
- **Testabilidad limpia:** el motor matemático en TypeScript puro se prueba con Jest/Vitest sin emulador móvil.

### Compromisos a Gestionar
- **Sin Expo Go para módulos nativos:** `react-native-mmkv`, `react-native-health` y `react-native-health-connect` requieren **Expo Development Builds** (`npx expo prebuild` / EAS Build) en lugar de Expo Go.
- **Permisos y revisión de tienda:** Apple HealthKit y Google Health Connect exigen declaraciones explícitas de uso de datos de salud (mitigado en el MVP mediante el *Muro de Confianza* del Onboarding y un `MockDataProvider` para demos sin hardware).
