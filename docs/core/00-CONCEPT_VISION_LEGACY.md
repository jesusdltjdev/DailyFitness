# Visión, Arquitectura y Concepto — Ecosistema Personal de Salud, Deporte y Productividad

> [!WARNING]
> **Documento Histórico / Borrador Conceptual (v0.1 — 2026-11-25, parcialmente superado)**  
> La estrategia **Web-First (PWA + Capacitor)** de la Sección 5 y las decisiones abiertas de la Sección 7 han sido **reemplazadas** por la arquitectura nativa oficial de DailyFitness (**React Native / Expo, TypeScript estricto, NativeWind, Reanimated, `react-native-mmkv`, `react-native-health` / `react-native-health-connect` y Supabase PostgreSQL + JSONB + RLS**). Asimismo, en el MVP v2.4 de Nutrición (ver `docs/frontend/04-UI_UX_GUIDELINES.md`), las comidas llegan sincronizadas desde apps externas en lugar de usar buscador manual interno.  
> **Uso actual:** Consúltese únicamente como referencia conceptual de dominio, filosofía de dos capas, sensores (Garmin / BIA 8 electrodos) y evolución futura. Para la arquitectura vigente, consultar `docs/core/01-ARCHITECTURE.md` y `docs/core/adr/ADR-001-mobile-native-expo-supabase.md`.

---

## 1. Filosofía Central: Arquitectura en Dos Capas

El sistema nace con una separación de responsabilidades muy clara sobre una **única fuente de verdad compartida** (misma base de datos accesible tanto por la aplicación móvil/web como por el agente de IA):

1. **Capa Operativa y Matemática (La App / Web PWA):**
   * **Captura diaria sin fricción:** comidas, peso/bioimpedancia, sesiones de gimnasio, sensaciones y edición rápida del calendario.
   * **Sincronización automática:** reloj deportivo, báscula, calendario y notificaciones.
   * **Motor determinista en tiempo real:** todo lo que se puede calcular con matemáticas puras lo resuelve la propia app (TDEE dinámico, ajuste diario de calorías/macros según entrenamiento, tendencia de peso, métricas de carga Banister `CTL/ATL/TSB`, HRV/SWC, volumen semanal de fuerza, modelo propio de bioimpedancia).
   * **Visualización limpia:** estado diario, semáforos, gráficas y progreso.

2. **Capa Estratégica y Cognitiva (Antigravity — Entrenador Jefe y Fisiólogo):**
   * **Trabajo pesado de razonamiento:** todo lo que requiere criterio experto, contexto largo y visión global.
   * Diseñar mesociclos y bloques de entrenamiento completos, analizar carreras y telemetría en profundidad, interpretar señales fisiológicas complejas (fatiga acumulada, recuperación post-enfermedad, desacoplamiento cardíaco), recalibrar zonas y replanificar cuando cambia la vida real.
   * Lee el estado actualizado que tú registras en la app y empuja los planes nuevos directamente a la base de datos compartida, a Garmin Connect y a Google Calendar.

---

## 2. Mapa Conceptual de Conexiones

```mermaid
flowchart TB
    subgraph FUENTES["Fuentes Externas y Sensores"]
        GARMIN["Reloj Garmin (Forerunner 265 + HRM)<br/><i>Extensible a Apple Watch</i>"]
        SCALE["Báscula Bioimpedancia 8 Electrodos<br/><i>Lepulse / Lefu BLE o Apple Health</i>"]
        GCAL["Google Calendar + Tasks<br/><i>Clases, deberes, entregas, entrenos</i>"]
        OFF["Open Food Facts<br/><i>Códigos de barras España</i><br/><i>(+ FatSecret opcional)</i>"]
    end

    subgraph CORE["Núcleo Central (0 €/mes personal/familiar)"]
        DB[("Base de Datos Compartida<br/>Single Source of Truth<br/>+ Caché Offline")]
        MATH["Motor Matemático Determinista<br/><i>TDEE, Macros dinámicos, Banister,<br/>HRV/SWC, BIA calibrada</i>"]
        LLM["Capa IA Intercambiable<br/><i>Gemini Flash API u otro LLM gratuito/barato<br/>(Voz, Visión, Daily, Function Calling)</i>"]
        SYNC["Backend / Automatizaciones<br/><i>Sync bidireccional y Cron diario</i>"]
    end

    subgraph APPS["Interfaces de Usuario (PWA / Modulares)"]
        HUB["App General (Hub)<br/><i>Estado, Daily, Gráficas,<br/>Calendario editable, Tendencias</i>"]
        FOOD["Food Log Propio<br/><i>Módulo rápido (/log) o App dedicada<br/>Voz · Escáner · Foto · Macros</i>"]
        GYM["Gym Log Propio<br/><i>Módulo rápido (/gym) o App dedicada<br/>Rutinas · Series · Peso · RIR · Voz</i>"]
    end

    subgraph COACH["Capa Estratégica"]
        AGY["Antigravity (Coach / Fisiólogo IA)<br/><i>Mesociclos, análisis profundo,<br/>replanificación, subida de workouts</i>"]
    end

    GARMIN <-->|"Actividades, sueño, HRV ↔ Workouts, peso/BIA"| SYNC
    SCALE -->|"BLE directo (10 impedancias) o puente Health"| HUB
    SCALE -.->|"Push composición corporal"| SYNC
    GCAL <-->|"Eventos, deberes ↔ Sesiones"| SYNC
    OFF -->|"Consulta de productos"| FOOD

    SYNC <--> DB
    DB <--> MATH
    DB <--> HUB
    DB <--> FOOD
    DB <--> GYM
    LLM <--> FOOD
    LLM <--> GYM
    LLM <--> HUB
    LLM <--> SYNC
    AGY <-->|"Lee histórico completo ↔ Escribe planes"| DB
    AGY -.->|"Sube workouts / eventos"| GARMIN
    AGY -.-> GCAL
```

---

## 3. Ecosistema de Integraciones (Abierto)

### 3.1. Reloj Deportivo y Fisiología — Garmin Connect *(+ apertura a Apple Watch)*
* **Lectura:** actividades completas (splits, zonas FC/potencia, Running Dynamics, telemetría 1 Hz y GPS) + biometría diaria (sueño, hipnograma, curva HRV nocturna, FC reposo, Body Battery, estrés, VO2max).
* **Escritura:**
  * Subida y programación de entrenamientos estructurados directos al reloj.
  * Escritura de peso y composición corporal completa (`add_body_composition`), apareciendo en Garmin Connect como una báscula nativa.
* **Sincronización sin fricción:** Bluetooth en segundo plano con Garmin Connect + Wi-Fi del propio reloj como respaldo bidireccional.
* **Extensibilidad futura (familia / otros dispositivos):** soporte opcional para **Apple Watch** vía *Atajos de iOS*, *Health Auto Export / HealthFit* o *Apple HealthKit* (si hubiera app iOS).

### 3.2. Báscula de Bioimpedancia (8 Electrodos — Lepulse / Fitdays)
La captura y el modelado quedan abiertos a evolucionar por niveles:
* **Nivel 1 — Captura directa por Bluetooth (BLE):** conexión directa desde la propia app (Web Bluetooth en Chrome Android o BLE nativo si se envuelve con Capacitor) leyendo el protocolo de básculas Lefu (`0xFFB0`): peso en vivo + **10 impedancias segmentales en 2 frecuencias (baja y alta)**.
* **Nivel 2 — Modelo propio de bioimpedancia calibrado al individuo:**
  * Aplicar ecuaciones científicas abiertas de BIA multifrecuencia (FFM, TBW, masa muscular apendicular, agua intra/extracelular `ECW/TBW`).
  * Calibración personalizada mediante mediciones pareadas con Fitdays, pruebas controladas de hidratación (pre/post-entrenamiento para aislar el ruido hídrico) y, opcionalmente, una referencia externa de anclaje (antropometría ISAK o DEXA).
* **Nivel 3 — Vías puente (iPhone o respaldo rápido):**
  * En iPhone: Fitdays → Apple Health → **Atajos de iOS (Shortcuts)** con automatización enviando un `POST` JSON directo a la app.
  * Respaldo universal: compartir captura/informe de Fitdays y extraer todas las métricas mediante visión por IA.
* **Destino automático:** la app guarda tanto las impedancias crudas como las métricas estimadas y empuja el resumen a Garmin Connect.

### 3.3. Calendario y Organización — Google Calendar *(+ Google Tasks opcional)*
* **Lectura:** clases, exámenes, entregas, deberes y compromisos personales del día y de la semana.
* **Escritura:** creación y reprogramación de sesiones de entrenamiento (tanto desde Antigravity al planificar un bloque como desde la propia app si necesitas mover una carrera de día).
* **Integración en la *Daily*:** el resumen matutino cruza tu estado físico con tu agenda real (recordando deberes/entregas y sugiriendo los mejores huecos para entrenar).

### 3.4. Capa de IA Multimodal (Gemini API u otro proveedor gratuito/económico)
Diseñada como un **adaptador intercambiable** (hoy Gemini Flash por su tier gratuito con audio + visión + salida JSON estructurada, pero fácilmente sustituible por otro modelo bueno y gratuito/barato en el futuro).
* **Entrada por voz:** dictar comidas, series de gimnasio, sensaciones o cambios de calendario en lenguaje natural → JSON estructurado listo para confirmar y guardar.
* **Entrada por imagen (Visión):** estimación orientativa de comidas fuera de casa por foto, lectura de etiquetas nutricionales o informes de báscula.
* **Generación de la *Daily* matutina:** sintetiza en pocos segundos recuperación (Garmin) + entreno del día + agenda/deberes (Google Calendar) + objetivo nutricional.
* **Acciones (*Function Calling*, opcional):** permitir pedir cambios por voz/chat que modifiquen el calendario o los registros.

---

## 4. Módulos Propios de la Aplicación

> **Decisión arquitectónica abierta:** Todos los módulos comparten la **misma base de datos y lógica central**, pero en el móvil pueden funcionar como **una sola app con vistas/accesos directos rápidos** (`/`, `/log`, `/gym`) **o dividirse en mini-apps independientes** para maximizar la ligereza y rapidez de uso diario.

### 4.1. App General (Panel de Control / Hub)
* Vista *Daily* matutina (semáforo fisiológico, resumen de IA, entreno del día, deberes de Calendar y objetivos de kcal/macros).
* Panel de rendimiento y recuperación (tendencias de sueño, HRV, carga de entrenamiento, VO2max, progreso del bloque actual).
* Calendario interactivo para ver y mover sesiones.
* Evolución corporal (peso real vs. peso tendencia EMA, composición corporal y bioimpedancia).

### 4.2. Food Log Propio (Nutrición estilo MacroFactor)
* **Objetivo:** registrar una comida en segundos con la mínima fricción posible, sin depender de APIs cerradas.
* **Métodos de entrada:**
  * Catálogo local propio con tus alimentos habituales (productos españoles: Mercadona, Lidl, etc.), instantáneo y offline.
  * Escáner de códigos de barras con la cámara conectado a **Open Food Facts** (gratis y amplio en España), guardando automáticamente cada producto nuevo en tu catálogo local.
  * Dictado por voz y foto de comida mediante la capa de IA (con tarjeta rápida de confirmación/ajuste).
  * *(Opcional/transitorio)*: sincronización o importación desde FatSecret mientras se desee mantener en paralelo.
* **Motor matemático nutricional:**
  * Peso suavizado (media móvil exponencial) para filtrar fluctuaciones de agua.
  * Cálculo del **TDEE real** cruzando tendencia de peso e ingesta calórica.
  * Ajuste automático de objetivos diarios de kcal y carbohidratos/proteínas/grasas según la carga de carrera y gimnasio del día (y objetivo de peso/composición corporal).

### 4.3. Gym Log Propio (Fuerza Custom)
* **Objetivo:** control total a coste `0 €`, pensado para usarse rápido con una mano entre series (sin pagar APIs de terceros ni depender de hacks inestables).
* **Funcionalidades base:**
  * Gestión de rutinas y plantillas de ejercicios.
  * Registro rápido de `ejercicio → series × peso × repeticiones × RIR/RPE` (por toque rápido o dictado por voz).
  * Cronómetro de descanso integrado e histórico inmediato de la última marca en cada ejercicio.
  * Cálculo automático de 1RM estimado, tonelaje y volumen semanal por grupo muscular.
* **Valor añadido al estar integrado:** la carga de fuerza (especialmente tren inferior) alimenta el cálculo de fatiga, los macros del día y el contexto que lee Antigravity para ajustar tus rodajes y sesiones de calidad.

---

## 5. Arquitectura de Software y Evolución Tecnológica

### Estrategia *Web-First* (PWA) con Puerta Abierta a Nativo
1. **Base inicial: Web App / PWA**
   * Un único código accesible desde **PC, Android e iPhone** mediante URL HTTPS gratuita (ej. `*.pages.dev`, `*.vercel.app`, `*.web.app` o red privada *Tailscale*), instalable en la pantalla de inicio como app a pantalla completa.
   * Soporta cámara (escáner + fotos), micrófono (voz), modo offline y Web Bluetooth (en Chrome Android).
2. **Aislamiento de Hardware (Adaptadores):**
   * Las llamadas a Bluetooth, cámara, micrófono y almacenamiento local se encapsulan detrás de pequeñas interfaces separadas.
3. **Evolución opcional sin reescribir (`Web + Capacitor`):**
   * Si más adelante se necesita Bluetooth silencioso sin popups en Android, lectura de Health Connect, widgets de pantalla de inicio o HealthKit en iOS, se envuelve exactamente la misma web con **Capacitor** cambiando solo los adaptadores de hardware.

---

## 6. Costes y Horizonte de Escalado

| Etapa | Coste estimado | Consideraciones clave |
| :--- | :---: | :--- |
| **Uso personal (1 usuario)** | **0 €/mes** | Todo entra en planes gratuitos (hosting, BD, automatizaciones, Gemini free tier, Open Food Facts, Google Calendar). |
| **Uso familiar (5–10 usuarios)** | **0–1 €/mes** | Mismos free tiers (Google OAuth permite hasta 100 usuarios de prueba sin auditoría). |
| **Producto comercial (futuro)** | Variable (escalable) | Infraestructura muy barata + LLM en pago por uso (~0,15–0,40 €/usuario/mes). **Únicos cambios obligatorios para vender:** migrar Garmin a la *Garmin Health API* oficial (y/o Strava/HealthKit), verificar Google OAuth, usar ecuaciones BIA abiertas/HealthKit y cumplir RGPD de datos de salud. |

---

## 7. Decisiones Abiertas para Redefinir Más Adelante

Espacio vivo para concretar cuando quieras pasar de concepto a plan de construcción:

- [ ] **Separación de apps:** ¿1 sola PWA con accesos directos dedicados (`/`, `/log`, `/gym`) o repositorios/apps independientes sobre la misma BD?
- [ ] **Stack técnico de BD y Hosting:** ¿Supabase (PostgreSQL), Firebase (Firestore) o Cloudflare (D1 + Workers + Pages)?
- [ ] **Sincronización con Antigravity:** ¿cómo consume y actualiza Antigravity la BD (API/CLI directa, sincronización con archivos locales JSON/Markdown en Drive, o ambos)?
- [ ] **Proveedor principal de IA:** ¿empezar con Gemini Flash API y dejar interfaz abierta para otros proveedores (OpenRouter, Groq, modelos locales, etc.)?
- [ ] **Báscula en Fase 1:** ¿empezar con Web Bluetooth directo (Android) / Atajos Apple Health (iPhone) o con captura de Fitdays mientras construimos el modelo calibrado?
- [ ] **Transición desde FatSecret:** ¿mantenerlo un tiempo como respaldo o arrancar directamente con el Food Log propio + Open Food Facts?
- [ ] **Orden de fases (MVP):** qué módulo construir primero para empezar a usarlo desde la primera semana (ej. *Fase 1: Núcleo + Daily + Garmin/Calendar → Fase 2: Food Log + MacroFactor → Fase 3: Báscula BIA → Fase 4: Gym Log*).
