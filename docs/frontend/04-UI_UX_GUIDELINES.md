# Guía Maestra de Diseño UI/UX y Especificación de Interfaces — DailyFitness

- **Estado:** Histórico
- **Versión:** 2.5
- **Última revisión:** 2026-12-06
- **Responsable:** `jesusdltjdev`

> **AVISO DE ALCANCE (WEB MVP vs. FASE MÓVIL):** Este documento corresponde a la **Fase Móvil Futura (`ADR-001`)** y se conserva como referencia de flujos y paridad nativa. Para el **Web MVP activo**, prevalecen estrictamente `docs/core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md`, `docs/core/02-REQUIREMENTS_AND_USE_CASES.md` y los 32 tokens Light Mode iOS 26 de `tokens/dailyfitness.tokens.json`.

## Ficha de Control del Documento

| Campo de Control | Detalle / Especificación |
| :--- | :--- |
| **Proyecto** | DailyFitness (Plataforma de Salud Integral y Entrenamiento Híbrido) |
| **Tipo de Documento** | Especificación Maestra de Diseño Visual e Interfaces (*Single Source of Truth* UI/UX) |
| **Versión** | 2.5 (Paridad Android + iOS, Nuevo Orden Daily Briefing, Hipnograma Garmin, Daily Gimnasio y Vista Rápida de Sesión) |
| **Fecha de Actualización** | 26 de noviembre de 2026 |
| **Departamento Responsable** | Diseño de Producto, Estética e Interfaces (UI/UX) |
| **Alcance** | Filosofía estética, sistema de diseño (tokens W3C DTCG), arquitectura de información, especificación detallada de todas las pantallas en versión completa (Full), catálogo de componentes, coreografía de movimiento, estados de interfaz, accesibilidad y entregables visuales. |
| **Exclusiones de Alcance** | Este documento **NO** define el stack tecnológico, librerías de programación, arquitectura de código, almacenamiento ni infraestructura de servidor, los cuales corresponden a los departamentos de Arquitectura y Back-End. |

---

## Índice de Contenidos

1. [Filosofía Estética y Principios de Experiencia de Usuario](#1-filosofía-estética-y-principios-de-experiencia-de-usuario)
2. [Sistema de Diseño Visual y Tokens Estandarizados (Norma W3C DTCG)](#2-sistema-de-diseño-visual-y-tokens-estandarizados-norma-w3c-dtcg)
3. [Arquitectura de Información y Mapa de Navegación](#3-arquitectura-de-información-y-mapa-de-navegación)
4. [Especificación Detallada Pantalla por Pantalla](#4-especificación-detallada-pantalla-por-pantalla)
5. [Catálogo de Componentes UI Reutilizables (Diseño Atómico)](#5-catálogo-de-componentes-ui-reutilizables-diseño-atómico)
6. [Matriz de Estados de Interfaz y Casos Límite (Versión Full)](#6-matriz-de-estados-de-interfaz-y-casos-límite-versión-full)
7. [Accesibilidad, Criterios de Aceptación Visual y Entregables de Diseño](#7-accesibilidad-criterios-de-aceptación-visual-y-entregables-de-diseño)

---

## 1. Filosofía Estética y Principios de Experiencia de Usuario

### 1.1. Lenguaje Visual Apple-Minimalist con Paridad Nativa (Android + iOS)
* **Objetivo Multiplataforma Real:** La experiencia se diseña y construye para funcionar con fluidez nativa tanto en **Android** (primera plataforma de prueba en dispositivo físico) como en **iOS**, respetando gestos del sistema, áreas seguras (*safe areas*), tipografía nativa del SO (Roboto/Inter geométrica en Android, SF Pro en iOS) y superficies *Liquid Glass* optimizadas para GPU en ambos sistemas.
* **Claridad:** Jerarquía visual inequívoca y escaneable en segundos. El usuario debe interpretar su estado físico cada mañana sin esfuerzo cognitivo.
* **Deferencia al contenido:** La interfaz retrocede a un segundo plano para ceder el protagonismo absoluto a las métricas biométricas, gráficas y recomendaciones. Se elimina cualquier elemento decorativo superfluo y se prioriza el espacio negativo.
* **Profundidad espacial:** En lugar de usar sombras pesadas o bordes duros, las capas translúcidas comunican jerarquía y contexto de forma orgánica.

### 1.2. Modo Oscuro Estricto (Dark Mode por Defecto)
* Diseñado prioritariamente para pantallas OLED y lectura tanto en condiciones de baja luminosidad (al despertar o en interiores) como de alta luminosidad exterior (al correr).
* Fondo principal casi negro (`#090A0F`) para maximizar contraste y reducir la fatiga visual.
* **Regla anti-deslumbramiento:** El texto principal nunca usa blanco puro al 100%, sino un blanco suavemente atenuado (`#F8FAFC`) para evitar el efecto halo sobre fondos oscuros.

### 1.3. Estética "Liquid Glass" y Retícula Bento-Grid
* **Superficies Liquid Glass (Glassmorphism):** Las tarjetas de datos emplean fondos translúcidos sobre mallas de gradientes cromáticos muy sutiles en el fondo, con un desenfoque intenso y un borde especular de `1px` semitransparente que separa visualmente cada módulo sin recargar la vista.
* **Organización Bento-Grid:** La información se agrupa en módulos rectangulares y cuadrados proporcionales (tarjetas de ancho completo `1x1` y pares `2x1`), permitiendo jerarquizar métricas principales sobre datos secundarios.

### 1.4. Adaptabilidad Visual según Perfil del Usuario (Versión Full)
En la versión Full de la plataforma, **todas las métricas, tarjetas y módulos avanzados permanecen siempre visibles e íntegros para todos los usuarios**, garantizando transparencia biométrica sin ocultar datos técnicos ni bloquear funcionalidades. El perfil de enfoque elegido durante el Onboarding se utiliza exclusivamente para **reordenar de forma inteligente la prioridad vertical** de las tarjetas en las pestañas **Home** y **Entrenamiento**:

* **Salud General:** Prioriza arriba el Fitness Score, Sueño, minutos activos, constancia semanal y acciones rápidas del sistema nervioso, manteniendo disponibles el resto de módulos debajo.
* **Ganar Músculo:** Coloca en primer plano las tarjetas de Gimnasio (con mapa de grupos musculares objetivo), progresión de fuerza y Proteínas.
* **Correr:** Prioriza arriba los módulos de Running, barras de intervalos/progresión, VO2 Max, tiempos estimados y Carbohidratos.
* **Atleta Híbrido:** Muestra de forma equilibrada el cruce de fatiga sistémica (cardio + fuerza), sesiones combinadas y nutrición dinámica avanzada.

### 1.5. Principio "Data-First": Máximo Dato Visual, Mínimo Texto
Cada pantalla de la aplicación (con especial énfasis en **Home** y **Daily Briefing**) está diseñada bajo la premisa de maximizar la telemetría visual mediante anillos, medidores, barras de progreso, mini-gráficos, la iconografía colorida de Garmin y números tabulares universales, reduciendo al mínimo indispensable el texto en prosa. Las etiquetas son ultra-cortas (1 a 2 palabras), evitando frases completas salvo en alertas accionables o en la inducción inicial (Onboarding).

---

## 2. Sistema de Diseño Visual y Tokens Estandarizados (Norma W3C DTCG)

### 2.1. Gobernanza y Nomenclatura de Tokens
Siguiendo el estándar profesional del **W3C Design Tokens Community Group (DTCG)**, todas las decisiones visuales se documentan de forma agnóstica a la plataforma mediante tres capas: **Tokens Primitivos** (valores puros), **Tokens Semánticos** (significado e intención de uso) y **Tokens de Componente** (aplicación específica). Cada token se define con su valor (`$value`), tipo (`$type`) y criterio de uso (`$description`) para garantizar consistencia total entre diseño e implementación.

### 2.2. Paleta Cromática Base y Semántica Biométrica (Estética Garmin Global)
**Estética Limpia y Colorida (Paleta Semántica Estilo Garmin Global):** Toda la aplicación combina el fondo oscuro limpio OLED (`#090A0F`) con la codificación cromática viva e intuitiva de los estados biométricos de Garmin:
* **Verde:** Productivo / Óptimo / Equilibrado / Carbohidratos.
* **Púrpura / Morado:** *Peak* (Pico de forma) / Compensación de Banco Semanal.
* **Azul / Cian:** Cardio / Recuperación / Sueño Profundo / Proteínas / Calorías extra por actividad de hoy.
* **Amarillo / Ámbar:** Mantenimiento / Grasas / Precaución / Fatiga moderada-alta.
* **Naranja / Rojo:** Improductivo / Sobrecarga / Crítico / VHR Bajo.

| Categoría | Token Semántico | Valor (`$value`) | Uso Visual y Criterio (`$description`) |
| :--- | :--- | :--- | :--- |
| Superficies | `color.bg.canvas` | `#090A0F` | Lienzo principal ultra oscuro de toda la aplicación. |
| Superficies | `color.bg.elevated` | `#12141D` | Fondos de hojas modales, paneles desplegables y barra de navegación inferior. |
| Superficies | `color.surface.glass` | `rgba(255, 255, 255, 0.05)` | Fondo translúcido base para tarjetas Bento-Grid (con desenfoque de fondo intenso). |
| Superficies | `color.surface.glass.hover` | `rgba(255, 255, 255, 0.08)` | Estado activo o pulsado sobre tarjetas translúcidas. |
| Bordes | `color.border.specular` | `rgba(255, 255, 255, 0.10)` | Borde especular de 1px para perfilar tarjetas de cristal y separadores. |
| Bordes | `color.border.highlight` | `rgba(255, 255, 255, 0.18)` | Borde enfatizado para elementos seleccionados o enfocados. |
| Tipografía | `color.text.primary` | `#F8FAFC` | Titulares, cifras clave y contenido principal (contraste > 15:1, evita halo OLED). |
| Tipografía | `color.text.secondary` | `#94A3B8` | Etiquetas de métricas, descripciones y unidades de medida. |
| Tipografía | `color.text.tertiary` | `#64748B` | Metadatos, marcas de tiempo, estados inactivos y pistas de entrada. |
| Acento Biométrico | `color.accent.cardio` | `#3B82F6` (Azul Eléctrico) | Carga cardiovascular, running, VHR, VO2 Max y actividad general. |
| Acento Biométrico | `color.accent.recovery` | `#10B981` (Verde Esmeralda) | Readiness óptimo, estado Productivo, recuperación, sueño saludable y cumplimiento de objetivos. |
| Acento Biométrico | `color.accent.peak` | `#A855F7` (Púrpura Vivo) | Estado de Entreno *Peak* (pico de rendimiento estilo Garmin). |
| Acento Biométrico | `color.accent.stress` | `#F59E0B` (Ámbar) | Mantenimiento, precaución, fatiga moderada/alta, sugerencias de reprogramación y avisos del SNC. |
| Acento Biométrico | `color.accent.critical` | `#EF4444` (Rojo Coral) | Sobrecarga, recuperación crítica, VHR bajo severo o riesgo de sobreentrenamiento. |
| Nutrición (Macros) | `color.macro.protein` | `#3B82F6` | Anillo y barra de Proteínas. |
| Nutrición (Macros) | `color.macro.carbs` | `#10B981` | Anillo y barra de Carbohidratos. |
| Nutrición (Macros) | `color.macro.fats` | `#F59E0B` | Anillo y barra de Grasas. |
| Nutrición (Kcal) | `color.kcal.bankAdjustment` | `#8B5CF6` (Violeta Suave) | Segmento diferenciado (en disco externo y barra de Kcal) que muestra el ajuste o surplus proveniente de la compensación del Banco Semanal anterior. |
| Nutrición (Kcal) | `color.kcal.todayActivity` | `#06B6D4` (Cian Vivo) | Segmento diferenciado (en disco externo y barra de Kcal) que muestra las calorías extra sumadas por la actividad física de hoy. |
| Ambiente Daily | `color.ambient.sleepNight` | `#3B1E6D -> #090A0F` | Degradado violeta nocturno con destello sutil de estrellas al transicionar a la sección de Sueño en el Daily Briefing. |

### 2.3. Sistema Tipográfico y Estabilidad Numérica
* **Familia Tipográfica:** Tipografía nativa del sistema (San Francisco / SF Pro en iOS y equivalente geométrico limpio del sistema en Android).
* **Regla Crítica de Números Tabulares (Innegociable):** Todo valor numérico dinámico (Fitness Score, cronómetros, Kcal, gramos de macros, VHR, pulsaciones, kilos, tiempos de carrera) **DEBE** renderizarse con espaciado numérico tabular (`tabular-nums`). Esto asigna un ancho fijo a cada dígito, eliminando saltos horizontales al actualizarse los valores y garantizando alineación perfecta en listas, tablas de series y gráficos.
* **Escalado Dinámico:** Todos los estilos deben admitir el ajuste de tamaño de texto por accesibilidad del sistema (*Dynamic Type*) sin truncar métricas críticas ni romper la retícula de tarjetas.

| Nivel | Tamaño / Interlineado | Peso | Aplicación |
| :--- | :--- | :--- | :--- |
| **Display Score** | `56pt / 60pt` | Bold (700) | Número central del Fitness Score y métricas Hero del Daily Briefing (`tabular-nums`). |
| **Title 1 (Pantalla)** | `28pt / 34pt` | Bold (700) | Títulos principales de pestaña y saludo matutino ("Buenos días"). |
| **Title 2 (Sección)** | `20pt / 26pt` | Semibold (600) | Encabezados de bloques (Sueño, Progresión, Banco Semanal). |
| **Headline (Tarjeta)** | `16pt / 22pt` | Semibold (600) | Títulos internos de tarjetas Bento, nombres de ejercicios y entrenamientos. |
| **Body (Lectura)** | `15pt / 22pt` | Regular (400) | Recomendaciones accionables, alertas y textos del Onboarding. |
| **Metric Subvalue** | `14pt / 18pt` | Medium (500) | Unidades, valores secundarios y porcentajes (`tabular-nums`). |
| **Caption / Label** | `12pt / 16pt` | Medium (500) | Etiquetas cortas, Mini Calendar en Home, días de la semana y ejes de gráficos. |

### 2.4. Espaciado, Retícula y Radios de Borde
Sistema geométrico basado en múltiplos de `4pt` y `8pt`:
* **Margen lateral de pantalla:** `16pt` (`20pt` en pantallas grandes).
* **Separación entre tarjetas Bento (gutter):** `12pt`.
* **Relleno interno (padding) de tarjetas estándar:** `16pt` (`20pt` en tarjetas Hero).
* **Separación entre secciones principales:** `24pt`.
* **Radios de borde:**
  * Tarjetas Hero: `24pt`
  * Tarjetas Bento estándar: `20pt`
  * Controles y botones primarios: `14pt`
  * Pastillas, badges y etiquetas: `999pt` (cápsula completa)
  * Hojas modales inferiores: `28pt` en esquinas superiores

### 2.5. Iconografía
* Toda la interfaz (**Daily Briefing, Home, Salud, Entrenamiento, Nutrición y barra de navegación**) utiliza el lenguaje iconográfico completo de **Garmin** con un acabado limpio, nítido y colorido sobre fondo oscuro.
* Incluye los iconos reconocibles del ecosistema: muñeco corriendo con tres barritas de progresión para **Estado de Entreno**, icono de 3 nodos conectados para **Foco de Carga**, luna con ondas / `"zz"` con estrellita para **Sueño**, corazón con onda y `"zz"` para **VHR**, zapatilla/mancuerna para modalidades, mapa anatómico para **Gym Targets**, llama y anillos de macros para **Nutrición**, arco para **Readiness** e icono compacto de calendario. Esto permite identificar cada métrica de un vistazo sin texto largo.

### 2.6. Coreografía de Movimiento, Física de Componentes y Retroalimentación Háptica

* **Scroll de "Papel Continuo" y Ambiente Dinámico:** En el Daily Briefing, el deslizamiento vertical se comporta como un lienzo de papel continuo muy orgánico donde la iluminación ambiental de fondo muta progresivamente en función del desplazamiento del usuario (ej. del tono matutino al cielo nocturno violeta con estrellas sutiles en Sueño, o al color exacto del estado Garmin en Estado de Entreno). Cada módulo dispara la coreografía de su elemento destacado justo al entrar en foco.

* **Gramática Universal de Animación por Elemento Destacado:**
  1. **Métricas de Barra con Aguja / Marcador (VHR, Readiness, Rangos Basales, Fatiga):** El elemento protagonista es la barra de rangos cromáticos. Al entrar en pantalla, la barra revela sus zonas de color y la **aguja / marcador** se desplaza desde el origen hacia el valor actual aplicando un **frenado progresivo marcado al final (*slow-down* orgánico al asentarse en el punto exacto)**, acompañado de un micro-pulso háptico y un leve realce luminoso en la zona donde cae.
  2. **Métricas Circulares / Discos y Anillos (Kcal, Fitness Score, Sleep Score, VO2 Max, Carga Aguda vs. Crónica):** Se anima el llenado progresivo de la **parte externa del disco** (barrido radial en sentido horario con desaceleración suave al final) sincronizado con la subida progresiva de la cifra (`tabular-nums`). En el caso de **Calorías (Kcal)**, el arco externo del disco se carga mostrando los **tramos de color diferenciados** según correspondan al objetivo base, a la compensación del Banco Semanal anterior (`#8B5CF6`) o a las calorías extra por el ejercicio de hoy (`#06B6D4`).
  3. **Gráficos de Barras Verticales / Torres (Fases de Sueño, Intervalos/Progresión de Running, Banco Semanal):** Las barras o torres crecen desde la línea base hacia arriba en una oleada escalonada (*stagger*) de izquierda a derecha con ligera amortiguación suave en la cima.
  4. **Mini-Gráficos de Tendencia y Flechas (Tendencia 7 días de VHR, evolución de VO2 Max):** La línea se dibuja de izquierda a derecha de forma fluida culminando con la animación direccional de la punta de la flecha.
  5. **Mapa Anatómico de Grupos Musculares (Entrenamiento de Fuerza):** Al entrar en foco, los grupos musculares objetivo del día se iluminan progresivamente sobre la silueta minimalista con un suave resplandor del color de acento.

* **Transiciones sin Parpadeo:** Al llegar datos actualizados tras la lectura biométrica, los anillos, agujas y barras transicionan suavemente desde su posición previa hasta el valor definitivo sin parpadeos ni recargas bruscas.

* **Patrones de Retroalimentación Háptica (Uso Quirúrgico):**
  * **Impacto Ligero (Continuo):** Al asentarse una aguja de rango, en cada salto de número del deslizador sRPE (1–10), al deslizar el carrusel o calendario y al ajustar selectores de peso o ritmo nutricional.
  * **Confirmación Positiva:** Al marcar como completada una serie en el Modo Gimnasio en Vivo, finalizar una sesión, aceptar una reprogramación inteligente o alcanzar un hito diario.
  * **Alerta Cognitiva (Advertencia):** Pulso distintivo cuando aparece una alerta de sobrecarga, fatiga sistémica alta o recuperación crítica que sugiere modificar el entrenamiento del día.

---

## 3. Arquitectura de Información y Mapa de Navegación

### 3.1. Estructura Global de Navegación
La navegación minimiza los niveles de profundidad (máximo 2 niveles desde cualquier pestaña principal) para fomentar el hábito diario:

* **Flujo de Primera Vez:** Onboarding Psicológico (4 pasos secuenciales) -> Acceso al ecosistema.
* **Vista Inyectada Matutina (Daily Briefing):** Se presenta automáticamente en la primera apertura del día (y puede reabrirse en cualquier momento desde una pastilla compacta en la cabecera de Home).
* **Barra de Navegación Inferior (Bottom Tab Bar — 4 Pestañas Fijas):** Barra flotante translúcida con desenfoque *Liquid Glass* que utiliza **solo iconos Garmin grandes sin etiquetas de texto** (a color vivo Garmin en la pestaña activa y gris limpio en las inactivas):
  1. **Home**
  2. **Salud**
  3. **Entrenamiento**
  4. **Nutrición**
* **Acceso Secundario Global (Cabecera Superior de Home):** Icono de **Perfil / Ajustes** en la esquina superior derecha (cuenta, preferencias de enfoque deportivo, permisos de salud, notificaciones, sincronización manual y privacidad/legal).

---

## 4. Especificación Detallada Pantalla por Pantalla

### 4.1. Flujo de Onboarding Psicológico (4 Pantallas)
Diseñado para generar valor percibido y confianza antes de solicitar permisos sensibles de salud, reduciendo el abandono inicial:

* **Pantalla 1 — Promesa de Valor (Bienvenida):**
  * *Visual:* Composición minimalista oscura con un anillo luminoso del Fitness Score animado suavemente en el centro.
  * *Copy principal:* `"Tu salud integral, por fin en un solo lugar."`
  * *Subtítulo:* `"Descubre tu Fitness Score diario unificando descanso, entrenamiento y nutrición."`
  * *Acción:* Botón primario de ancho completo `"Comenzar mi evaluación"`.
* **Pantalla 2 — Segmentación y Adaptabilidad (Perfilado):**
  * *Copy principal:* `"¿Cuál es tu enfoque principal?"`
  * *Opciones en tarjetas seleccionables Liquid Glass:*
    1. **Salud General:** `"Mantenerme activo, dormir mejor y cuidarme sin complicaciones"`
    2. **Ganar Músculo:** `"Priorizar fuerza, progresión de cargas y superávit controlado"`
    3. **Correr:** `"Mejorar ritmos, VO2 Max, intervalos y carga aeróbica"`
    4. **Atleta Híbrido:** `"Equilibrar fuerza, resistencia y nutrición de forma integral"`
  * *Efecto visual:* Al pulsar una tarjeta, su borde se ilumina con el color de acento y habilita el botón `"Continuar"`.
* **Pantalla 3 — Personalización y Generación de Expectativa:**
  * Captura rápida de datos básicos (días deseados de entrenamiento por semana y objetivo nutricional inicial), seguida de una micro-animación de transición (2 segundos) con mensajes progresivos: `"Adaptando tu interfaz..."` y `"Calibrando tu motor de recuperación..."`.
* **Pantalla 4 — Muro de Confianza (Antes de Permisos de Salud):**
  * *Visual:* Icono de escudo biométrico limpio y minimalista.
  * *Copy principal:* `"Tus datos son solo tuyos."`
  * *Texto de garantía:* `"Para calcular tu Fitness Score con precisión, DailyFitness lee tu descanso, actividad y nutrición desde la app de Salud de tu teléfono. Todo se procesa de forma privada en tu dispositivo y jamás vendemos ni compartimos tu información."`
  * *Acción primaria:* Botón destacado `"Conectar de forma segura"`.
  * *Acción secundaria discreta:* Enlace de texto `"Omitir por ahora (experiencia limitada)"`.

---

### 4.2. Vista Inyectada: Daily Briefing ("Buenos Días" — Coreografía de Papel Continuo)
Es el corazón de la retención diaria. Utiliza el lenguaje visual, iconos y código cromático de **Garmin** adaptados al formato rectangular vertical del móvil. Funciona como un **recorrido vertical de papel continuo con deslizamiento muy orgánico** donde cada sección transforma el ambiente cromático y anima su **elemento visual destacado** al entrar en foco.

* **Indicador Sutil de Sincronización:** Línea fina o punto luminoso superior no bloqueante; cuando entran los datos nuevos, los discos, barras y agujas actualizan su posición suavemente.

#### Secuencia Exacta y Coreografía por Sección (7 Bloques)

1. **Bloque 1 — Buenos Días, Clima y Mini Google Calendar**
   * *Composición:* Saludo personalizado con fecha (`"Buenos días, [Nombre]"`), pastilla compacta de clima con micro-animación ambiental y módulo discreto en tamaño pequeño con el evento breve de Google Calendar del día (ej. `10:30 · Reunión equipo`).
   * *Coreografía:* Ambiente matutino muy sutil sobre `#090A0F` con entrada limpia en cascada del saludo, el clima y el evento.

2. **Bloque 2 — Sueño Rápido (Coreografía Nocturna Violeta + Hipnograma Garmin)**
   * *Composición:* Arriba izquierda, **círculo principal con el Sleep Score (0–100)** (ej. `84`). Arriba derecha, **horas totales dormidas** (ej. `7h 52m`), icono nocturno de **luna con ondas / `"zz"` con estrellita** de Garmin y la **franja horaria exacta durmiendo** (ej. `00:15 – 08:15`). Debajo a ancho completo, **hipnograma cronológico real de toda la noche** (4 carriles continuos: Despierto, REM, Ligero y Profundo con conectores de ciclo) y acceso a la vista extensa de sueño.
   * *Coreografía:* Al deslizar en papel continuo hacia Sueño, el fondo muta orgánicamente a **colores nocturnos violeta/índigo** (`#3B1E6D -> #090A0F`) con un destello sutil de **estrellas**. La parte externa del círculo de puntuación se carga con frenado final suave mientras la cifra sube en contador tabular y el hipnograma se revela cronológicamente de izquierda a derecha.

3. **Bloque 3 — VHR Nocturno (Protagonismo de Barra Continua y Aguja)**
   * *Composición:* Cabecera con título `VHR Nocturno`, icono de corazón con onda + `zz` y pill de estado (*Equilibrado / Desequilibrado / Bajo*). Cifra nocturna hero (`64 ms` + delta vs. 7d), **barra horizontal continua segmentada** (uniones cuadradas a ras dentro de cápsula) con **aguja/marcador móvil** señalando tu posición frente a la banda basal (`56–72 ms`). Debajo, **Tendencia 7 días** con curva Bezier suave, relleno degradado y banda basal sombreada.
   * *Coreografía:* El ambiente se tiñe sutilmente del color del estado actual. La **aguja/marcador** recorre la barra con una **desaceleración pronunciada al final (*slow-down* suave)** hasta asentarse con micro-háptica sobre el punto exacto del usuario. A continuación, se dibuja la curva de **Tendencia 7 días**.

4. **Bloque 4 — Estado de Entreno (*Training Status* — Estilo Garmin)**
   * *Composición:* Arco semicircular superior segmentado por estados Garmin (*Sobrecarga, Improductivo, Mantenimiento, Recuperación, Productivo, Peak*) con el icono de estado y la etiqueta prominente centrados con amplio aire interior (cero colisión con el arco). Debajo en par `2x1`: **anillo circular de relación Carga Aguda vs. Crónica** (ej. `1.12 · Óptimo`) a la izquierda y **Foco de Carga (*Load Focus*)** (Anaeróbica, Aeróbica Alta, Aeróbica Baja) a la derecha, seguido de la evolución de carga aguda de 7 días.
   * *Coreografía:* El color ambiental de fondo y el arco adoptan dinámicamente el color exacto del estado Garmin actual; el indicador recorre el semicírculo hasta la zona activa y el anillo Aguda vs. Crónica se carga en sentido horario con frenado suave al cierre.

5. **Bloque 5 — Entrenamiento Recomendado del Día (Cardio vs. Gimnasio + Confirmación / Reprogramación)**
   * *Si hoy toca Correr (Running):* Muestra la categoría oficial Garmin de beneficio principal (*VO2 Max, Umbral, Aeróbico Alto, Aeróbico Bajo, Recuperación, Anaeróbico*), las **barras de progresión / intervalos** por color de zona, duración, distancia y carga estimada.
   * *Si hoy toca Gimnasio (Fuerza):* Presenta una variante dedicada con el **mapa anatómico Frontal + Posterior de los grupos musculares objetivo** (músculos primarios y sinergistas iluminados), vista previa de los ejercicios principales de la rutina preestablecida, duración y carga SNC.
   * *Confirmación Normal vs. Alerta Condicional:* En días óptimos muestra los botones directos **`[Aceptar plan]`** y **`[No entrenar hoy]`**. Únicamente si sueño, Estado de Entreno o VHR indican fatiga alta/baja recuperación, cambia a borde Ámbar/Rojo (con háptica de advertencia) proponiendo **`[Aceptar cambio]`** o **`[Mantener plan]`**.

6. **Bloque 6 — Tendencias de Rendimiento (VO2 Max Hero Arriba-Izquierda + Training Readiness)**
   * *VO2 Max (Hero Arriba a la Izquierda en Círculo):* Ocupa la posición **arriba a la izquierda** como un **círculo/disco Hero prominente** estilo Garmin; su parte externa se carga progresivamente con el color de nivel mientras sube el valor tabular y se anima su flecha direccional de tendencia.
   * *Training Readiness (0–100):* Complementa la sección mediante su barra/arco cromático cuya **aguja/marcador** se desliza con *slow-down* final hasta el valor actual, seguido del despliegue suave de sus sub-factores.

7. **Bloque 7 — Cierre Directo (Sin Frase Motivacional)**
   * *Composición y Coreografía:* Presenta al centro el **Anillo luminoso del Fitness Score del día (0–100)** cuya parte externa se carga radialmente en sus 3 pilares (Descanso, Nutrición, Actividad) con desaceleración suave final hasta encender el halo global, habilitando el botón primario **`"Ir a Home"`**.

---

### 4.3. Pestaña 1: HOME (Centro de Mando Visual y Rápido)
Tablero principal en cuadrícula **Bento-Grid** con enfoque **Híbrido Premium** (tarjetas *Liquid Glass* con borde `1px` sobre `#090A0F` + iconografía y colores vivos de Garmin en cada módulo). **Sin botones de registro rápido (`+`) ni registro directo desde Home:** cada tarjeta sirve para lectura instantánea y navega a su pestaña correspondiente al tocarla.

#### Composición *Above the Fold* (Visible sin hacer scroll)
Diseñada para que entren de golpe **Cabecera + Mini Calendar + Fitness Score compacto + Entreno de Hoy + Nutrición completa**:

* **Cabecera Ultra-Compacta:** Fecha corta a la izquierda, pastilla compacta con icono Garmin para reabrir el **Daily Briefing** y botón de **Perfil/Ajustes** a la derecha.
* **Módulo Google Calendar Súper Pequeño (Interactivo):** Micro-franja de una sola línea fija bajo la cabecera (tipografía Caption `12pt`, ej. `10:30 · Reunión equipo (+2)`). **Al tocarla, despliega un pequeño panel con la agenda del día sin salir de Home.** Si no hay eventos hoy, se oculta automáticamente.
* **Tarjeta Hero — Fitness Score Horizontal Compacto (0–100):** Distribución horizontal para ahorrar altura vertical:
  * *Izquierda:* Anillo luminoso con carga animada del perímetro externo, puntuación en tipografía Display tabular y etiqueta de 1–2 palabras (`84 · Óptimo`).
  * *Derecha:* Las 3 micro-barras apiladas con icono Garmin + barra de color + porcentaje numérico (**Descanso 30%**, **Nutrición 30%**, **Actividad 40%**).
* **Tarjeta Entreno de Hoy (Carrusel Discreto `1x1`):**
  * Muestra por defecto la única sesión habitual del día: icono Garmin de modalidad, título corto, cifras clave y mini-gráfico de **barras de progresión/intervalos** (si es Running) o **mini-icono de grupos musculares objetivo** (si es Gimnasio). Sin botón de registro retroactivo; al tocar, navega a **Entrenamiento**.
  * *Soporte Multisesión:* Si excepcionalmente coinciden 2 sesiones el mismo día (ej. Running + Gym), la tarjeta actúa como un **carrusel deslizable lateralmente** y muestra **dos puntos indicadores de estado/paginación claramente visibles dentro de la tarjeta** para advertir que existe otra sesión al deslizar.
  * *Implementación actual (Resumen):* la tarjeta «Entrenamiento» es un pager (`SessionsPager`): diapositiva 1 = sesión de running de hoy; diapositiva 2 = vista previa de gimnasio (rutina, minutos, hasta 3 grupos musculares, primer ejercicio y «Abrir entrenamiento», que abre Live Gym). Los puntos (zona táctil 44 × 44 px) y el arrastre nunca activan el toque de la diapositiva. Con una sola sesión hoy no hay puntos; un día solo de fuerza muestra únicamente la vista previa de gimnasio. La diapositiva elegida se conserva al volver de un detalle.
  * *Alerta activa:* Si hay reprogramación pendiente, muestra borde Ámbar/Rojo con **`[Aceptar]`** y **`[Mantener]`**.
* **Tarjeta Nutrición Completa (Visual — Todos los Macros, Ancho Completo):**
  * *Izquierda:* Anillo grande principal de **Kcal** cuya **parte externa del disco se carga animadamente mostrando los segmentos de color diferenciados** (objetivo base + tramo **Violeta `#8B5CF6`** por compensación del Banco Semanal anterior + tramo **Cian `#06B6D4`** por calorías extra del ejercicio de hoy) con cifra tabular `consumido / objetivo`.
  * *Derecha:* 3 barras horizontales coloridas apiladas con llenado animado y frenado suave final más cifras exactas (`consumido / meta` en gramos): **P** (Proteínas, Azul), **CH** (Carbohidratos, Verde) y **G** (Grasas, Ámbar).
  * *Base compacta:* Línea inferior discreta con el saldo numérico del **Banco Semanal** (ej. `Banco semanal: +220 kcal`). Al tocar, navega a **Nutrición**.

#### Bloques Inferiores (Scroll Corto en Home)
* **Par Bento Biométrico Estilo Garmin (2 Columnas `2x1`):**
  * *Izquierda — Sueño y VHR:* Icono `"zz"`, mini-anillo Sleep Score + horas + VHR en `ms` y punto de estado (navega a **Salud**).
  * *Derecha — Estado de Entreno y Readiness:* Muñeco corriendo con 3 barritas + pill de estado + mini-arco Readiness (navega a **Entrenamiento/Salud**).
* **Tarjeta Fatiga Sistémica (Ancho Completo Compacto):** Medidor visual dual con iconos Garmin comparando Carga Cardio vs. Carga SNC (Gimnasio) sin texto narrativo.

---

### 4.4. Pestaña 2: SALUD (Biometría Accionable y Rangos Rápidos)
Diseñada para consulta rápida, revisable y accionable (el análisis histórico profundo se delega a otra instancia externa, por lo que **se elimina el selector temporal `7D | 30D | 90D`**). Reutiliza las tarjetas visuales coloridas estilo Garmin del Daily Briefing priorizando los **rangos y zonas actuales** (banda basal, óptimo vs. desequilibrado/bajo) acompañados de un **mini-gráfico visual limpio de 7 días** como contexto inmediato. Todas las métricas representadas en barra replican la coreografía de **aguja/marcador con *slow-down* al final** y trazado animado con flecha en los mini-gráficos de 7 días.

* **Módulo 1 — Sueño Actual y Contexto 7D:** Tarjeta estilo Garmin (`"zz"` + estrellita) con Sleep Score, duración total, franja horaria exacta, gráfico de fases de la última noche y mini-gráfico compacto de barras de los últimos 7 días con línea de rango objetivo.
* **Módulo 2 — VHR Nocturno y Banda Basal:** Valor actual en `ms` + barra/arco de rango con aguja animada frente a la banda basal personal (**Equilibrado / Desequilibrado / Bajo**) y mini-gráfico de 7 días sobre la franja verde de normalidad.
* **Módulo 3 — Frecuencia Cardíaca en Reposo y Recuperación SNC (Par Bento `2x1`):** Izquierda, FC en Reposo (`ppm`) con indicador visual de rango basal y mini-tendencia 7D; derecha, indicador rápido de Recuperación / Estrés del Sistema Nervioso.
* **Módulo 4 — Edad Fit y Readiness:** Comparativa visual limpia de Edad Fit frente a edad cronológica y arco/barra cromática de Training Readiness con aguja animada y sub-factores en formato de barras/rangos.
* **Módulo 5 — Acciones Rápidas del Sistema Nervioso:** 2 micro-tarjetas directas y accionables basadas en el estado actual (sin párrafos largos).

---

### 4.5. Pestaña 3: ENTRENAMIENTO (Cross-Training: Running + Modo Gimnasio en Vivo)
Organizada mediante una **sub-navegación superior en cápsula (`Plan | Progresión`)** para separar la ejecución diaria de las métricas de evolución sin scroll infinito.

* **Cabecera:** Título `"Entrenamiento"`, selector en cápsula **`Plan | Progresión`** e icono de configuración a la derecha para el Configurador de Plan.

#### Sub-pestaña 1: Plan
* **Módulo 1 — Planificador Semanal (Desplegable a Mes):** Tira superior `L M X J V S D` con fecha numérica y puntos de color por modalidad (Azul = Running, Morado/Blanco = Gimnasio, Verde = Completado). Incluye un **tirador visual sutil en el borde inferior** que despliega la vista mensual completa mediante deslizamiento o toque.
* **Módulo 2 — Banner de Alerta Inteligente (Condicional):** Aparece arriba del plan del día si hay conflicto entre fatiga alta y sesión exigente, con **`[Aceptar cambio]`** y **`[Mantener plan]`**.
* **Módulo 3 — Bloque de Cardio / Running:** Tarjeta destacada con la sesión sugerida (ej. *"Carrera VO2 Max · 5x100m"*). Muestra el **gráfico visual de bloques de intervalos por color de zona** (animados desde la base) y **3 cifras en fila** (*Tiempo total, Distancia estimada, Carga aeróbica*); el desglose escrito tramo a tramo se consulta únicamente al tocar la tarjeta. Debajo, resumen visual de sesiones cardiovasculares importadas automáticamente.
* **Módulo 4 — Bloque de Gimnasio (Rutinas Preestablecidas + Modo Gimnasio en Vivo estilo Hevy / Liftoff):** En la maqueta móvil actual, «Sesiones de hoy» es un *pager* horizontal (running primero, gimnasio después) con un punto por sesión; sin puntos si solo hay una sesión. El gimnasio es una **tarjeta breve** (nombre, grupos musculares, primer ejercicio, `"Empezar entrenamiento"` y «…», que abre «Elegir otra rutina»); la tarjeta grande con el mapa corporal descrita abajo se abre en el detalle de la rutina.
  * **Rutina Preestablecida (Fija) y Targets de Gimnasio (Mapa Muscular):** La tarjeta muestra la rutina asignada para hoy (ej. *"Tren Superior A"*) con sus ejercicios ya preestablecidos **sin opción de alterar la estructura de la rutina**, incorporando de forma destacada el **icono/mapa anatómico de grupos musculares objetivo (*Gym Targets*)** con los músculos a entrenar hoy iluminados en color de acento, junto al botón destacado **`"Empezar entrenamiento"`** (se elimina el registro retroactivo y el *Quick Log*).
  * **Modo Gimnasio en Vivo (Estilo Hevy / Liftoff):** Al pulsar `"Empezar entrenamiento"`, se abre la vista activa de sesión en vivo con cronómetro de entrenamiento en cabecera, listado secuencial de los ejercicios preestablecidos, tabla limpia por series con columna de referencia anterior (`Anterior`), campos rápidos numéricos (`tabular-nums`) para introducir **`Kg`** y **`Reps`**, casilla de verificación táctil (con háptica positiva) por cada serie completada y temporizador integrado de descanso entre series.
  * **Cierre de Sesión y Esfuerzo sRPE (1–10):** Al pulsar `"Finalizar entrenamiento"`, una hoja compacta de cierre muestra el resumen visual (duración, volumen total, series completadas) y el **deslizador táctil sRPE (1–10)** con gradiente cromático y háptica por número para registrar el impacto en el SNC.

#### Sub-pestaña 2: Progresión
* **Fatiga Sistémica Combinada:** Visualización clara y separada de Carga Cardiovascular, Carga Neuromuscular (SNC) y Balance Fisiológico Combinado.
* **Progresión de Running:** Evolución de VO2 Max, tiempos estimados de carrera (`5K`, `10K`, `21K`, `42K`), Récords Personales (PRs) y volumen semanal en kilómetros.
* **Progresión de Gimnasio:** Tendencia visual de pesos levantados y volumen semanal en los ejercicios clave de las rutinas preestablecidas.

#### Vista Rápida de Sesión Completada (Estilo Strava / Garmin — 1 Sola Cara)
* Al tocar cualquier sesión completada en **Entrenamiento** (o en el historial reciente), se abre una **vista rápida en una sola cara (sin sub-pestañas ni subsecciones anidadas)** diseñada para revisar lo esencial en 3 segundos:
  * **Cabecera nativa:** botón atrás (`‹ Entrenamiento`), título de la sesión, fecha/hora y pastilla del beneficio principal Garmin (ej. `VO2 Max`).
  * **Mapa GPS oscuro (Running / Exterior):** recorrido vectorizado con gradiente de ritmo, marcadores de inicio/fin, distancia y desnivel acumulado.
  * **Rejilla básica `2×3` (`tabular-nums`):** Distancia, Tiempo, Ritmo medio, FC media, Cadencia media y Calorías.
  * **1 Gráfica limpia superpuesta:** curva suavizada de Ritmo (`/km`) + Frecuencia Cardíaca (`ppm`) a lo largo de la distancia, rematada por una franja compacta de efecto Aeróbico/Anaeróbico y carga total.

#### Modal de Configuración del Plan de Entrenamiento
* Dos modos claros: **Modo Guiado (Principiantes)** paso a paso y **Modo Avanzado** para configurar días por modalidad, nivel y enfoque del plan.

---

### 4.6. Pestaña 4: NUTRICIÓN DINÁMICA
Estética clara, visual e "indulgente" sin buscador manual de alimentos (las comidas llegan sincronizadas desde apps externas). Se estructura en **vista vertical directa de 3 bloques visuales**:

* **Cabecera:** Título `"Nutrición"` y acceso directo al Configurador de Plan Nutricional.
* **Bloque 1 — Hoy (Barra Única Multicolor de Kcal + Macros Completos):**
  * **Barra Unificada Multicolor de Calorías y Ajustes:** En una **misma barra de progreso segmentada** (al igual que en el disco/anillo principal de Kcal), se muestran animando su llenado secuencial con desaceleración suave al final:
    1. El **objetivo calórico base** del día.
    2. Un **tramo de color diferenciado (Violeta Suave `#8B5CF6`)** para el **surplus o ajuste proveniente de la compensación del Banco Semanal anterior**.
    3. Otro **tramo de color diferenciado (Cian Vivo `#06B6D4`)** para las **calorías extra añadidas por la actividad física de hoy**.
    * Acompañado de la lectura tabular exacta del total consumido y cuánto margen adicional aporta cada ajuste.
  * **Desglose Visual de Macronutrientes:** Los 3 macros completos (**Proteínas** en Azul, **Carbohidratos** en Verde y **Grasas** en Ámbar) con barras/anillos coloridos y cifras exactas (`consumido / objetivo / restante` en gramos).
* **Bloque 2 — Banco Semanal de Calorías:** Gráfico semanal de barras (`L–D`) con línea horizontal punteada de Objetivo Deseado e insignia clara del saldo acumulado del Banco Semanal.
* **Bloque 3 — Seguimiento de Peso Corporal:** Tarjeta con Peso Actual (sincronizado automáticamente o editable con el botón **`"+ Registrar peso"`**), resumen de Peso Objetivo, diferencia restante, semanas estimadas y gráfico de tendencia real frente a curva proyectada.
* **Modal de Configuración del Plan Nutricional:** Selector visual en 3 tarjetas (**Volumen**, **Definición** o **Mantenimiento**) y deslizador de ritmo que recalcula en vivo Kcal diarias, gramos de P/CH/G y semanas estimadas.

---

### 4.7. Pantalla de Perfil y Ajustes
Accesible desde el icono superior derecho de Home, organizada en listas limpias agrupadas estilo iOS:
* **Perfil y Enfoque Deportivo:** Edición de datos básicos y cambio del perfil de prioridad visual (Salud General / Ganar Músculo / Correr / Atleta Híbrido).
* **Fuentes de Salud y Dispositivos:** Estado de conexión con la app de Salud del teléfono y botón manual `"Forzar sincronización completa"`.
* **Preferencias de Notificaciones:** Hora preferida para el aviso del Daily Briefing, recordatorios de entrenamiento y alertas de nutrición.
* **Privacidad y Legal:** Acceso directo a la Política de Privacidad, Términos de Servicio y explicación transparente del procesamiento local.

---

## 5. Catálogo de Componentes UI Reutilizables (Diseño Atómico)

| Nivel Atómico | Componente | Propósito Visual / Descripción | Estados Obligatorios |
| :--- | :--- | :--- | :--- |
| Átomo | `NumericMetricText` | Texto numérico con `tabular-nums` y soporte de unidad secundaria. | Normal, Actualizando (efecto contador), Vacío (`--`) |
| Átomo | `SemanticBadge` | Cápsula de estado con fondo tintado al 15% y texto de acento. | Óptimo (Verde), Peak (Púrpura), Cardio/Estable (Azul), Precaución (Ámbar), Crítico (Rojo) |
| Átomo | `ActionButton` | Botón con radio de `14pt` y zona táctil mínima de `48pt` de altura. | Primario, Secundario (cristal), Alerta, Deshabilitado, Pulsado |
| Molécula | `GlassBentoCard` | Contenedor Liquid Glass (fondo translúcido, blur intenso, borde `1px`). | Estándar, Hero, Alerta (borde ámbar/rojo), Interactivo |
| Molécula | `SyncHeaderIndicator` | Línea o punto luminoso superior de estado de sincronización. | Oculto, Sincronizando (pulso suave), Completado (desvanecimiento) |
| Molécula | `SRPE_Slider` | Control deslizante táctil 1–10 con gradiente semántico y háptica por número. | Reposo, Arrastrando (tooltip ampliado), Seleccionado |
| Molécula | `WeeklyDayStrip` | Selector horizontal `L–D` con puntos por modalidad y tirador visual inferior para desplegar vista mensual. | Día normal, Día seleccionado, Día completado, Vista mensual expandida |
| Molécula | `MiniCalendarEventPill` | Micro-franja interactiva de 1 línea en Home (despliega agenda del día al tocar) y resumen compacto en Daily Briefing; se oculta si no hay eventos. | Con evento, Varios eventos (`+N`), Sin eventos (oculto) |
| Molécula | `RangeNeedleBar` | Barra horizontal segmentada por zonas de color de estado con aguja/marcador animado con *slow-down* suave al asentarse en el punto actual (VHR, Readiness, Salud). | Óptimo, Equilibrado, Desequilibrado, Bajo, Calibrando |
| Molécula | `MuscleGroupTargetIcon` | Icono/mapa anatómico minimalista que ilumina en color de acento los grupos musculares a entrenar hoy (Daily Briefing, Home y sección Gym Targets de Entrenamiento). | Tren Superior, Tren Inferior, Fullbody, Grupos específicos |
| Molécula | `StackedCalorieAdjustmentBar` | Barra unificada multicolor de Kcal que diferencia visualmente objetivo base, ajuste por compensación de banco anterior (`#8B5CF6`) y extra por actividad de hoy (`#06B6D4`). | Solo base, Con ajuste de banco, Con extra actividad, Con ambos ajustes |
| Organismo | `FitnessScoreHero` | Versión horizontal compacta en Home (anillo izquierda + 3 micro-barras derecha) y anillo central de cierre en Bloque 7 del Daily Briefing. | Cargado, Actualizando, Datos parciales |
| Organismo | `SmartAlertBanner` | Tarjeta contextual de reprogramación por baja recuperación. | Activa (2 botones), Aceptada (confirmación), Descartada |
| Organismo | `RunningIntervalChart` | Gráfico de bloques/barras de progresión e intensidad de una sesión de carrera con animación escalonada desde la base. | Intervalos cortos, Rodaje continuo, Progresivo |
| Organismo | `MacroRingsPanel` | En Home, anillo grande de Kcal a la izquierda con carga animada del perímetro externo (base + compensación semanal Violeta + actividad hoy Cian) + 3 barras horizontales P/CH/G a la derecha + saldo de banco abajo; en Nutrición, integrado junto a la barra unificada multicolor de Kcal. | En objetivo, Ajuste dinámico activo (`+Kcal`), Excedido (aviso amable) |
| Organismo | `WeeklyCalorieBankChart` | Gráfico semanal de barras (`L–D`) con línea horizontal objetivo y saldo acumulado. | En equilibrio, Superávit/Déficit en banco, Semana iniciando |
| Organismo | `LiveGymWorkoutView` | Pantalla de Modo Gimnasio en Vivo estilo Hevy/Liftoff para rutinas preestablecidas (cronómetro, tabla series/`Anterior`/`Kg`/`Reps`, check háptico por serie, temporizador de descanso y cierre sRPE). | En curso, Descanso activo, Cierre sRPE |
| Organismo | `TodayWorkoutCarouselCard` | Tarjeta de Entreno de Hoy en Home con soporte de carrusel deslizable lateral y dos puntos indicadores visibles cuando coinciden más de 1 sesión. | 1 sesión (sin puntos), Multisesión (2 puntos visibles), Alerta reprogramación |
| Organismo | `VO2MaxHeroCircle` | Disco/círculo Hero ubicado arriba a la izquierda en la sección de Tendencias del Daily Briefing con carga animada del perímetro externo, color de nivel Garmin y flecha de tendencia. | Subiendo, Estable, Bajando |
| Organismo | `GarminTrainingStatusCard` | Tarjeta de Estado de Entreno estilo Garmin (icono muñeco corriendo + 3 barritas, estado Peak/Sobrecarga/Productivo, anillo carga aguda vs. crónica y foco de carga de 3 nodos). | Productivo, Peak, Sobrecarga, Mantenimiento, Recuperación, Sin datos suficientes |
| Organismo | `GarminSleepCard` | Tarjeta de Sueño estilo Garmin (círculo con Sleep Score, horas dormidas, icono `"zz"` con estrellita, franja horaria exacta y torres de fases debajo). | Datos completos, Sin registro nocturno |
| Organismo | `GarminHRVCard` | Tarjeta de VHR nocturno estilo Garmin adaptada a móvil (icono corazón/onda/`zz`, `RangeNeedleBar` con escalas, media en `ms` y tendencia 7 días con flecha). | Equilibrado, Desequilibrado, Bajo, Calibrando línea base |

---

## 6. Matriz de Estados de Interfaz y Casos Límite (Versión Full)

### 6.1. Comportamiento de Carga e Hidratación Visual
* Nunca se muestran pantallas en blanco ni indicadores de carga bloqueantes en el centro al abrir la aplicación.
* La interfaz presenta al instante la última información conocida mientras el indicador sutil superior confirma la actualización en curso; al recibirse nuevos registros, las gráficas, discos, agujas y cifras se animan suavemente hasta su valor final.

### 6.2. Estados Vacíos (Empty States) y Degradación Elegante ante Falta de Hardware

| Escenario de Falta de Datos / Hardware | Comportamiento Visual y Mensaje UX |
| :--- | :--- |
| **Usuario durmió sin reloj / sin datos de sueño** | La tarjeta de Sueño no muestra `"0"` ni alertas rojas falsas. Muestra estado neutro (`"Sin registro nocturno"`), mantiene la estimación del Fitness Score apoyándose en la media móvil reciente y ofrece un ajuste rápido manual de cómo se siente al despertar. |
| **Permisos de Salud omitidos en Onboarding** | Tarjeta discreta no intrusiva dentro de Salud y Home invitando a conectar en un toque; las funciones manuales (Modo Gimnasio en Vivo, sRPE, peso manual) siguen 100% operativas. |
| **Sin registros nutricionales del día** | Anillos y barras de macros en contorno translúcido sutil con mensaje orientativo: `"Cuando registres tus comidas en tu app de nutrición, aparecerán aquí automáticamente"`. |
| **Primer día sin historial de 7 días** | Los mini-gráficos de tendencia muestran un estado inicial claro (`"Recopilando tu línea base — Día 1 de 7"`) explicando cuándo se calibrarán las bandas personales. |
| **Sin conexión a internet (Offline)** | Píldora discreta en cabecera (`"Modo sin conexión — tus registros se guardarán al reconectar"`) sin impedir el uso del Modo Gimnasio en Vivo ni el registro de peso. |

---

## 7. Accesibilidad, Criterios de Aceptación Visual y Entregables de Diseño

### 7.1. Checklist de Accesibilidad y Calidad Visual (Criterios de Aceptación)
* **Contraste WCAG:** Mínimo `4.5:1` en todo texto legible y `7:1` en métricas críticas y textos pequeños sobre fondo oscuro (garantizando legibilidad bajo luz solar directa).
* **Zonas Táctiles (HIG):** Todo elemento interactivo (botones, días del calendario, controles del deslizador sRPE, checks de series en vivo, iconos de cabecera y barra inferior) debe contar con un área táctil mínima de `44x44pt`.
* **Independencia del Color:** Ningún estado crítico depende solo del color; cada color semántico (Verde / Púrpura / Azul / Ámbar / Rojo) va acompañado de icono, etiqueta textual corta o flecha direccional (compatible con daltonismo).
* **Estabilidad Dimensional:** Cero desplazamientos horizontales en cifras dinámicas gracias al uso universal de números tabulares (`tabular-nums`).
* **Consistencia de Superficie:** Todas las tarjetas respetan la misma escala de radios, márgenes y borde especular de `1px`.

### 7.2. Entregables de Diseño y Hoja de Ruta Visual
* **Fase 1 — Sistema de Diseño en Penpot (vía Penpot MCP):** Definición formal de variables y tokens W3C DTCG, estilos tipográficos, biblioteca de componentes atómicos (`00_Assets`), set de iconos estilo Garmin y variantes *Liquid Glass*.
* **Fase 2 — Wireframes y Prototipo Interactivo (Flujo Core):** Onboarding completo, Daily Briefing (papel continuo con coreografía completa y tarjeta de reprogramación) y pestaña Home (*Above the Fold* compacto con carrusel de entreno y macros).
* **Fase 3 — Interfaces de Módulos Especializados:** Vistas completas de Salud (rangos + mini-gráficos 7D), Entrenamiento (planificador semanal/mensual, bloques de intervalos, mapa de *Gym Targets*, Modo Gimnasio en Vivo estilo Hevy/Liftoff + cierre sRPE, progresión y configurador) y Nutrición Dinámica (barra multicolor de Kcal, macros, banco semanal, peso y configurador).
* **Fase 4 — Matriz de Estados y Handoff:** Pantallas de estados vacíos, degradación sin hardware, vistas reordenadas para los 4 perfiles de usuario y exportación final de tokens y guías para el equipo de implementación.