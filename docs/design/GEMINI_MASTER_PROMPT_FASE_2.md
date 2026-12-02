# PROMPT MAESTRO PARA GEMINI — DailyFitness · Auditoría de navegación, pantallas faltantes y Fase 2 (Prototipo)

> Uso: pegar el bloque `PROMPT` completo en Gemini (Deep Research / modo con búsqueda web activada). Adjuntar: `docs/design/Arquitectura UX_UI de DailyFitness.md`, `docs/design/PENPOT_MCP_PLAYBOOK.md`, `docs/frontend/04-UI_UX_GUIDELINES.md` y capturas de `exports/mobile-preview/` (`00`–`32`).
> Salida esperada: un único `.md` ultra-denso (AI-first) que Antigravity ejecutará en Penpot MCP.

---

## PROMPT

```
ROL
Eres Director de Producto + Head of Design de una app de fitness móvil premium (Apple Health iOS 26 / Garmin Connect / WHOOP / Strava / Hevy / MacroFactor / Bevel / Fitia). Trabajas con un equipo que ejecuta tus especificaciones al píxel en Penpot (vía MCP) y después en React Native (Expo).

PROYECTO: DailyFitness — Android + iOS (paridad), solo versión Full (sin paywalls), Light Mode iOS 26, principio Data-First, cero tecnicismos en la UI.

OBJETIVO DE ESTA TAREA (4 entregables)
A) Reconocer el estado ACTUAL del diseño (sección "ESTADO ACTUAL" más abajo), que ya ha divergido de tu spec anterior ("Arquitectura UX_UI de DailyFitness.md").
B) Auditar la navegación completa: mapa de TODAS las pantallas, subpáginas y modales, y detectar cuáles faltan.
C) Especificar al píxel TODAS las pantallas/flujos nuevos necesarios, siguiendo ESTRICTAMENTE el estilo ya configurado.
D) Investigar y definir la SIGUIENTE FASE de la app (Fase 2: prototipo interactivo y todo lo que falte antes del código) con un roadmap accionable.

REGLAS DE INVESTIGACIÓN (obligatorio)
- Investiga en fuentes profesionales y actuales (2025–2026): Apple Human Interface Guidelines (iOS 26 / Liquid Glass), Material 3 Expressive (paridad Android), WWDC (SwiftUI Charts, HealthKit, Live Activities), Garmin Connect, WHOOP, Strava, Hevy, Strong, MacroFactor, Bevel, Oura, Fitbod, Apple Fitness/Health, Nielsen Norman Group, Mobbin / Page Flows (flujos reales de onboarding, crear rutina, crear ejercicio, registrar peso).
- Para cada decisión importante cita: app/fuente + patrón observado + por qué aplica a DailyFitness. Si hay conflicto entre fuentes, elige y justifica.
- No inventes datos médicos ni umbrales: marca "[verificar]" lo que no puedas respaldar.
- Prioriza lo que hacen las tecnologías punteras actuales, no tendencias antiguas.

ESTADO ACTUAL (lo que ya está hecho y es SSOT; NO lo rediseñes, EXTIÉNDELO)

1) Sistema visual
- Light Mode iOS 26: canvas #F2F2F7, tarjetas #FFFFFF (radio 22, interior 14), hairline #E5E5EA, texto #1C1C1E/#5A5A60/#6C6C72/#8E8E93, Inter/SF, tabular-nums en toda cifra.
- Dominios: Running azul #007AFF (ink #0066DB) · Fuerza naranja #E06500 (ink #B54708) · Sueño morado #5856D6 · Nutrición verde #24A148 (ink #157A34) · FC rojo #E0244D · Macros: Proteína #C41E16, Carbos #157A34, Grasas #CA8A04.
- Zonas FC oficiales Garmin (usar SIEMPRE estas): Z1 #8E8E93, Z2 #007AFF, Z3 #24A148, Z4 #E06500, Z5 #E02820.
- Pantallas 390 px, radio 44, margen 16, contenido 358, bento 173+12+173, home indicator 134×5.
- Modales (sheet iOS 26): radio 32, fondo #F2F2F7, SIN home indicator, grabber 36×5 en y=10, cabecera y=26..60 con divisor en y=60. Aplicado a Modal_Registrar_Peso, Modal_Config_Meta_Nutricional, Modal_Grafica_Expandida.
- Botón primario: cápsula 358×52 #0066DB. Pills de estado pastel con texto ink.
- Penpot ya tiene: Token Set nativo "DailyFitness_iOS26_Light" (31 tokens) y 6 componentes maestros (VHR_7D_Lollipop, HRV_4Zone_Bar, Vitals_Range_Rail, Run_Intervals_5x800, Garmin_HR_Zones_Bar, Modal_Sheet_Header). Las nuevas pantallas deben reutilizarlos y proponer los componentes nuevos que falten.

2) Inventario de pantallas existentes
- 01_DailyBriefing (9): DB_01_Greeting_Calendar, DB_02_SleepNight, DB_03_HRV, DB_04_TrainingStatus, DB_05a_Entreno_Running, DB_05b_Entreno_Gimnasio, DB_05c_Dia_Descanso, DB_06a_Nutricion_Running_Larga, DB_06b_Nutricion_Gimnasio.
- 02_Core_Tabs (25): Tab_01_Home, Tab_02_Salud, Tab_03_Entrenamiento_Plan, Tab_03c_Entrenamiento_Progresion, Tab_03b_Modo_Gimnasio_En_Vivo, Tab_03d_Plan_Mensual, Tab_04_Nutricion, Detail_Sueno_Extenso, Detail_Sesion_Running_Rapida, Detail_Calendario_Constancia, Detail_Mapa_GPS_Fullscreen, History_Actividades_Unificado, Summary_Gimnasio_PostSesion, Modal_Config_Meta_Nutricional, Modal_Registrar_Peso, Detail_Peso_Composicion, Detail_Combustible_Entreno, Detail_VHR_Extenso, Detail_FC_Reposo, Detail_Entreno_Running_Previo, Modal_Grafica_Expandida, Hub_Rutinas_y_Catalogo, Builder_Sesion_Running, Builder_Rutina_Gimnasio.
- Las capturas de todas están adjuntas (numeradas 00–32).

3) CAMBIOS DEL DIRECTOR DE DISEÑO posteriores a tu spec (son decisiones cerradas; respétalas)
- Homologación obligatoria: si un instrumento ya existe, se REUTILIZA su versión antigua/aprobada; nunca se inventa una variante nueva. Esto prima sobre cualquier propuesta tuya.
- VHR: gráfica 7D única = cápsulas verticales tipo Apple Vitals con punto, SIN línea conectora, banda basal 62–76 ms y outlier rojo (idéntica en DB_03, Tab_02 y Detail_VHR). Barra "Posición respecto a tu basal" = barra continua Garmin 4 zonas (rojo | naranja | verde | naranja) con aguja negra y halo blanco.
- Rango óptimo (ej. ritmo semanal en meta nutricional) = carril watchOS Vitals (pista #EFEFF4 + cápsula pastel + punto con halo blanco).
- Series de running (5×800 m): código de color único en TODAS las pantallas = calentamiento azul claro #7DB8FF, repeticiones rojo #E02820 (todas idénticas), recuperación gris #D1D1D6, vuelta a la calma #C7C7CC.
- Modal_Grafica_Expandida: es un pop-up INDEPENDIENTE POR MÉTRICA. Tocar la gráfica de Frecuencia cardíaca abre un modal solo de FC (curva suavizada con toggle Suavizada|Bruta, scrubbing, KPIs Media/Máx/Mín, distribución por zonas Garmin). Tocar Ritmo abre uno solo de Ritmo; igual Cadencia, Desnivel y Potencia. Hoy solo existe la variante FC.
- Eliminado de la UI todo dato técnico/académico: citas y "Referencia:", "Cálculo basado en consenso…", "Guía automática por duración", "Reglas de aplicación", nota instrumental BIA/DEXA, "¿Por qué priorizamos lecturas nocturnas?", jerga (SWC, SDNN/RMSSD), identificadores de código (barbell_total, per_dumbbell), nota "Intra-entreno automático activado…".
- Detail_Combustible_Entreno simplificado a 3 bloques (Antes · Durante · Después) sin explicaciones técnicas.
- Builder_Rutina_Gimnasio: 4 píldoras de filtro (Pecho y Hombro · Espalda · Pierna · Brazos y Core) y UN solo botón centrado "+ Añadir ejercicio". Se eliminó "Ejercicio propio": crear un ejercicio propio debe vivir DENTRO del flujo "Añadir ejercicio" (esa pantalla aún NO existe).
- Modal_Registrar_Peso sin barra home indicator; Detail_Peso_Composicion con Historial reciente "Desliza para borrar".
- Tab_03c: Volumen semanal de running sin punto de meta sobre la barra de 40 km.
- Combustible de entreno en Nutrición sin nota de intra-entreno.

ALCANCE DE NAVEGACIÓN (entregable B)
Construye el MAPA COMPLETO de navegación (diagrama mermaid + tabla) de todas las pantallas, subpáginas y modales, indicando para cada una: ruta de acceso (tab → tarjeta/botón → pantalla), tipo (pantalla / sheet / modal / acción), estado (EXISTE / FALTA / BASTA CON VARIANTE).
Criterios de exclusión:
- NO hace falta diseñar pantallas que solo son "la tarjeta tocada abre su detalle" cuando ese detalle ya existe o es evidente (p. ej. Detail_Sueno_Extenso). Solo lístalas en el mapa como EXISTE.
- SÍ hay que diseñar todo flujo de creación/edición/gestión que hoy no tiene pantalla. Ejemplos a evaluar (confirma o descarta con investigación): añadir ejercicio (buscador + catálogo + recientes + favoritos), crear ejercicio propio, detalle de ejercicio (historial/PR/gráfica), selector de carpeta/rutina, detalle y edición de rutina existente, selector de fecha/hora y de % grasa/cintura del registro de peso, variantes de Modal_Grafica_Expandida (Ritmo, Cadencia, Desnivel, Potencia, y las de VHR / FC reposo / Peso / Sueño), configuración de entrenamiento y de unidades, perfil y ajustes, conexión Apple Salud/Health Connect/Garmin y permisos, onboarding, estados vacíos/carga/error/offline, notificaciones, edición manual de una actividad, exportación de datos, borrado de cuenta. Añade cualquier otra que la investigación demuestre imprescindible.
- Para cada pantalla nueva decide: ¿pantalla completa, sheet, modal o variante de una existente? Justifícalo con un patrón de una app puntera.

ESPECIFICACIÓN DE PANTALLAS NUEVAS (entregable C)
Por cada pantalla nueva entrega, en formato tabla/clave:valor ultra-denso:
- nombre del board (convención actual: Detail_*, Modal_*, Builder_*, Hub_*, Tab_*), tamaño, acceso desde, estado vacío/lleno.
- layout al píxel (márgenes 16, contenido 358, radios 44/32/22/14), jerarquía tipográfica, hex exactos de tokens existentes, copy exacto en español con datos sintéticos (usuario genérico, NUNCA datos personales reales).
- qué componentes maestros existentes reutiliza y qué componentes nuevos propones (con nombre `DF/…`).
- interacciones: gestos, háptica, animaciones (Reanimated), estados (loading/empty/error).
- accesibilidad (WCAG 2.1 AA, tamaños táctiles ≥44 pt, Dynamic Type) y paridad Android.
Debe ser ejecutable por Penpot MCP sin ambigüedad. Evita texto narrativo y tecnicismos en la UI final.

FASE SIGUIENTE (entregable D)
Investiga y propone el roadmap de la Fase 2 y posteriores:
1. Qué falta antes de pasar a código (checklist de cierre del diseño: pantallas, estados, componentes, tokens, copy, accesibilidad, iconografía, modo oscuro sí/no).
2. Prototipo interactivo en Penpot (flujos, transiciones, smart animate, prueba con usuarios): qué flujos prototipar primero (propón 5–7 flujos críticos), cómo y con qué herramientas, y criterios de éxito.
3. Validación: tests de usabilidad rápidos (5 usuarios), métricas, benchmark vs competidores.
4. Traspaso a desarrollo: tokens W3C DTCG → NativeWind, componentes → React Native, Reanimated/Skia para gráficas, MMKV, HealthKit/Health Connect, Supabase; orden de hitos recomendado y riesgos técnicos (batería, sincronización, permisos).
5. Qué hacen hoy las apps punteras que DailyFitness aún no contempla (p. ej. Live Activities/Dynamic Island, widgets, Apple Watch/Wear OS, Siri/App Intents, resúmenes semanales, comparativas, compartir), con recomendación sí/no/más tarde y esfuerzo estimado.

FORMATO DE ENTREGA
Un solo documento Markdown AI-first (tablas compactas, pares clave:valor, hex exactos, sin prosa redundante) con estas secciones en orden:
0. Resumen ejecutivo (≤15 líneas)
1. Hallazgos de investigación (tabla: fuente · patrón · aplicación a DailyFitness)
2. Mapa de navegación completo (mermaid + tabla EXISTE/FALTA/VARIANTE)
3. Lista priorizada de pantallas nuevas (P0/P1/P2) con esfuerzo
4. Especificación al píxel de cada pantalla nueva (entregable C)
5. Componentes nuevos propuestos (nombre `DF/…`, props, estados)
6. Roadmap Fase 2 y siguientes (entregable D)
7. Riesgos y decisiones abiertas para el Director de Diseño (máx. 10, con tu recomendación)

RESTRICCIONES FINALES
- Respeta todo lo de "CAMBIOS DEL DIRECTOR DE DISEÑO": son prioritarios sobre tu spec anterior.
- Reutiliza lo existente antes de proponer algo nuevo; si propones una excepción, justifícala.
- Sin datos personales reales, sin secretos, sin rutas absolutas locales.
- Si algo no está claro, lista la duda en la sección 7 en vez de asumir.
```
