# Prompt Maestro para Auditoría Externa y Rediseño Apple-Native de Máxima Calidad (DailyFitness)

> **Cómo usar este archivo:** Copia todo el contenido a partir de `--- INICIO DEL PROMPT ---` y pégalo en tu IA con búsqueda web profunda junto con las **capturas de pantalla actuales de Penpot** (`00_Assets`, `01_DailyBriefing` y `02_Core_Tabs`).  
> **Dónde guardar la respuesta de la otra IA:** Pega su respuesta completa en `docs/design/ai-prompts/EXTERNAL_AI_APPLE_DESIGN_SPEC.md` (o en este mismo archivo al final) y avísame para que la lea y la ejecute al píxel en Penpot MCP.

---

--- INICIO DEL PROMPT ---

Actúa como **Principal Product Designer de Apple (ex-Apple Health / Apple Fitness+ / iOS Human Interface Team)** y **Design Systems Architect** especializado en apps de salud, deporte y biometría de clase mundial (**Apple Health iOS 26, Apple Fitness, watchOS Vitals, Bevel, Gentler Streak, Oura, WHOOP, Hevy, Liftoff, MacroFactor, Strava y Garmin Connect**).

Te adjunto las **capturas de pantalla actuales** de mi app **DailyFitness** diseñadas en **Penpot** (en fase exploratoria de **Apple Light Mode / iOS 26**).  
**Problema crítico:** Aunque el diseño actual está limpio, **sigue sin sentirse como una app real diseñada y publicada por Apple**. Todavía transmite sensación de "mockup generado" o "app indie correcta" en lugar de **calidad absoluta de Apple Design Award**.

Quiero que realices una **búsqueda web muy extendida y exhaustiva** antes de responder, y que generes **todas las reglas, principios, tokens, layouts y pasos exactos** para que mi agente de programación/diseño (**Antigravity con Penpot MCP**) pueda ejecutar el rediseño completo **sin ningún tipo de duda ni ambigüedad**, llevando Penpot hasta el límite físico del propio software.

---

## 1. Contexto Obligatorio del Producto (No Negociable)
- **Producto:** **DailyFitness** — app móvil nativa híbrida (Running + Gimnasio + Sueño/VHR/Salud + Nutrición inteligente).
- **Plataformas:** **Android** (primer dispositivo físico de prueba) + **iOS** (paridad total). Stack final: React Native (Expo) + NativeWind + Reanimated + Skia + Supabase.
- **Modelo:** **Solo Versión Full** (prohibido diseñar paywalls, candados Pro ni banners de suscripción).
- **Idioma de la UI:** **Español impecable con tildes reales** (`Resumen`, `Salud`, `Entrenamiento`, `Nutrición`, `Sueño`, `Óptimo`, `Progresión`, `Variabilidad`).
- **Libertad total de rediseño:** Tienes **autoridad absoluta** para rehacer por completo los layouts, jerarquía, densidad de información, proporciones, gráficas, tipografía, uso del blanco/espacio negativo, estilo de tarjetas o identidad visual, siempre que se conserven los **apartados y métricas clave** listados abajo.
- **Restricciones técnicas de Penpot MCP (para que separes diseño real vs. límite del software):**
  - El agente construye pantallas en Penpot mediante JavaScript (`penpot` API + `createShapeFromSvg`, `createRectangle`, `createText`, `borderRadius`, `shadows`, `strokes`, `fills`).
  - **Lo que Penpot SÍ puede hacer al 100 %:** SVG vectoriales de alta precisión (arcos `<path>`, gradientes lineales/radiales, mallas atmosféricas, curvas Bezier suaves, gráficas tipo *SwiftUI Charts*, mapas vectoriales, ilustraciones limpias), jerarquía tipográfica `Inter` / `SF Pro`, sombras multicapa, divisores `0.5px`, cápsulas *Liquid Glass* simuladas con gradientes y bordes especulares, bisel móvil uniforme `390px` (`borderRadius: 44`, `clipContent: true`).
  - **Lo que Penpot NO puede hacer bien (límite del software):** `backdrop-filter` GPU en tiempo real sobre fondos complejos (en Penpot `shape.blur` difumina a los hijos de un contenedor), ejes ópticos variables de SF Pro nativo, físicas 120 fps o háptica. **Indica explícitamente qué corresponde resolver ahora en Penpot y qué queda para Expo/Skia/Reanimated.**

---

## 2. Inventario de Pantallas y Apartados Clave a Conservar
Debes cubrir **todas** estas 16 pantallas móviles (`390px` de ancho, bisel consistente `br: 44`, chrome iOS `#1C1C1E`, **0 capas `AI_FEEDBACK`**):

### A. `01_DailyBriefing` (8 pantallas de briefing matutino inmersivo, `390×844`)
1. `DB_01_Greeting_Calendar`: Saludo matinal + clima + agenda compacta del día + resumen rápido.
2. `DB_02_SleepNight`: Sueño de anoche (puntuación, duración, eficiencia, **hipnograma completo de toda la noche estilo Apple/Garmin** con fases `Despierto / REM / Ligero / Profundo` + desglose).
3. `DB_03_HRV`: Variabilidad cardíaca (VHR nocturna, banda basal, evolución 7D, FC reposo, pico VHR, estrés).
4. `DB_04_TrainingStatus`: Estado de entrenamiento (`PRODUCTIVO`, ratio aguda/crónica `1.12`, foco de carga anaeróbico/aeróbico alto/bajo, carga aguda 7D). **Cero colisiones texto/arco.**
5. `DB_05a_Entreno_Running`: Entreno del día de Running (categoría Garmin p. ej. `VO2 Max`, perfil de intervalos, explicación breve, acción `[Aceptar plan]` / `[No entrenar hoy]`).
6. `DB_05b_Entreno_Gimnasio`: Variante del entreno del día cuando toca Gimnasio (grupos musculares objetivo estilo **Liftoff / Hevy**, ejercicios principales, acción aceptar/posponer).
7. `DB_06_Trends_VO2_Readiness`: Tendencias VO2 Max + Predisposición (`Training Readiness` con subfactores).
8. `DB_07_Closing_FitnessScore`: Cierre con el **Fitness Score** (`84/100`, fórmula `30% Descanso + 30% Nutrición + 40% Actividad`, debe tener máximo impacto visual y utilidad real, tendencia 7D y CTA `"Ir a Resumen"`).

### B. `02_Core_Tabs` (8 pantallas)
9. `Tab_01_Home` (`Resumen`): Fitness Score (impactante y útil), Entreno de hoy, Nutrición resumen, biometría clave (Sueño + VHR), Fatiga sistémica, `BottomTabBar` flotante.
10. `Tab_02_Salud` (`Salud`): Acceso/resumen Fitness Score, Sueño 7D, VHR 7D con banda basal y marcas `Basal/Meta`, FC Reposo, SNC, Edad Fitness, Readiness, `BottomTabBar`.
11. `Tab_03_Entrenamiento_Plan`: Selector `Plan | Progresión`, tira semanal 7D con tirador de mes, Running planificado, Gimnasio con mapa muscular + CTA `"Empezar entrenamiento"`, `BottomTabBar`.
12. `Tab_03b_Modo_Gimnasio_En_Vivo`: Logger táctil en vivo estilo **Hevy / Liftoff** (cronómetro, descanso activo, tabla de series `Serie | Anterior | kg | Reps | ✓`, siguiente ejercicio, selector `sRPE 1–10`). **SIN `BottomTabBar`**, con `iOS_HomeIndicator` limpio.
13. `Tab_04_Nutricion`: Presupuesto calórico con **barra continua multicolor sin cortes semicirculares** (`Basal + Banco + Entreno` unidos a ras en cuadrado), 3 macros, **Banco Semanal de calorías**, gráfica pro de **Peso Corporal** con meta `72.0 kg`, `BottomTabBar`.
14. `Tab_03c_Entrenamiento_Progresion`: Fatiga sistémica, VO2 Max + predicciones de carrera (`5K / 10K / 21K / 42K`), volumen semanal de running, mapa muscular semanal + 1RM de fuerza, `BottomTabBar`.
15. `Detail_Sueno_Extenso`: Vista extensa de Sueño (navegación `‹ Salud`, hipnograma completo, fases vs. objetivo, biometría nocturna `2×2`, historial 7D). **SIN `BottomTabBar`**.
16. `Detail_Sesion_Running_Rapida`: Vista rápida post-carrera estilo **Strava / Garmin en una sola cara (sin subsecciones)** con mapa GPS claro estilo Apple Maps, métricas básicas (`Distancia, Tiempo, Ritmo, FC media, Cadencia, Desnivel`) y gráfica Ritmo + FC. **SIN `BottomTabBar`**.

---

## 3. Investigación Profunda Obligatoria (Usa Búsqueda Web Extendida)
Antes de redactar las especificaciones, investiga en profundidad y extrae patrones concretos y medibles de:
1. **Apple HIG iOS 26 (Liquid Glass, Materials, Vibrancy, Typography, Layout, Apple Health, Apple Fitness, watchOS Vitals, Apple Maps).**
2. **Apps referentes de nivel Apple Design Award:** **Bevel**, **Gentler Streak**, **Oura**, **WHOOP**, **Athlytic**, **Hevy**, **Liftoff**, **MacroFactor**, **Rise Sleep**.
3. **El "porqué" invisible del look Apple:**
   - Proporciones exactas de espacio negativo (*whitespace ratio* por pantalla).
   - Regla cromática **90/10** (por qué demasiados colores saturados a la vez hacen que una app parezca barata/amateur).
   - Equilibrio **"Componentes Blandos vs. Componentes Duros"** (superficies orgánicas y suaves frente a instrumentos milimétricos `0.5px`, escalas calibradas, tipografía tabular y micro-jerarquías).
   - Densidad de información: cuántas tarjetas y cifras caben realmente en un viewport de `390×844` sin agobiar.
   - Cómo diseñar gráficas (*SwiftUI Charts*) que parezcan instrumentos médicos/deportivos reales y no gráficos vectoriales genéricos.
   - Cómo hacer que el **Fitness Score** sea memorable, útil al instante y con estética verdaderamente Apple (no un velocímetro genérico).
   - Solución concreta para el **mapa muscular estilo Liftoff/Hevy** dentro de las capacidades SVG de Penpot (y recomendación para producción final).

---

## 4. Formato Obligatorio de Tu Respuesta (AI-First, Ultra-Denso, Cero Ambigüedad)
Tu salida será leída directamente por mi agente de IA (**Antigravity**) para programar las 16 pantallas + `00_Assets` en Penpot MCP.  
**Reglas de redacción:**
- Escribe en **formato técnico ultra-denso y estructurado** (tablas compactas, pares `clave: valor`, hex exactos, coordenadas/espaciados exactos en `px`, tamaños/pesos/tracking exactos y reglas verificables). **Evita prosa genérica o consejos vagos como "mejora el contraste" o "usa más aire" sin cifras exactas.**
- Estructura tu respuesta en exactamente estas **6 secciones**:

### Sección 1: Autopsia Visual Implacable de las Capturas Actuales
- Lista numerada de los **10–15 fallos concretos** que ves en las capturas adjuntas y que delatan que NO es una app hecha por Apple (indicando pantalla exacta, causa raíz visual y corrección numérica exacta).

### Sección 2: Sistema de Diseño Definitivo (Design Tokens Exactos)
- **Paleta completa** (canvas, cards, elevaciones, hairlines, textos `Display / Primary / Secondary / Tertiary / Muted`, pares semánticos `fill / ink / soft-bg` validados WCAG 2.1 AA `>= 4.5:1` y presupuesto cromático estricto por pantalla).
- **Sistema tipográfico exacto** (escala `px`, `fontWeight`, `letterSpacing`, `lineHeight`, reglas de *mixed-baseline* número+unidad, `tabular-nums`, prohibiciones tipográficas).
- **Sistema de espaciado, radios y elevación** (márgenes horizontales, *gaps* entre secciones y tarjetas, `borderRadius` por nivel, sombras exactas `x y blur spread color opacity`, bordes especulares `0.5px`/`1px`).
- **Reglas de Auroras / Fondos y Materiales** (cuándo usar aurora, hex exactos, opacidad y altura; regla estricta *Content vs. Controls* para *Liquid Glass*).

### Sección 3: Especificación Milimétrica de Componentes e Instrumentos (SVG / Penpot)
Para cada componente crítico, entrega la **receta geométrica y visual exacta** (dimensiones, grosores de trazo, colores, tipografía interna, ticks, sombras, estados):
1. **Fitness Score (Hero en `DB_07` + Compacto en `Tab_01_Home`)** — diseño final ganador.
2. **Cabecera de tarjeta nativa Apple** (estructura exacta, iconos, alineación, chevron).
3. **Hipnograma nocturno completo** (carriles, alturas, radios, conectores/cortinas, ejes, colores exactos).
4. **Gráfico VHR / Vitals** (banda basal, cápsulas/curva, *callout*, ticks).
5. **Gráficos de barras y líneas (*SwiftUI Charts*)** (anchos de barra, opacidad histórico vs. activo, línea `Meta`, rejilla).
6. **Barra continua multicolor (Nutrición Kcal / Agujas de estado)** (uniones cuadradas a ras, aguja con halo).
7. **Mapa Muscular Anatómico estilo Liftoff/Hevy** (cómo estilizarlo en SVG en Penpot para máxima calidad + estrategia futura para app real).
8. **Mapa GPS claro estilo Apple Maps** (capas exactas: terreno, parques, agua, vías principales/secundarias, edificios, ruta con *casing*, pines).
9. **`BottomTabBar` flotante *Liquid Glass* iOS 26** (dimensiones exactas, capas de brillo/borde/sombra, cápsula activa, iconos y etiquetas).

### Sección 4: Blueprint Pantalla por Pantalla (Las 16 Pantallas + `00_Assets`)
Para **cada una de las 16 pantallas**, proporciona una especificación compacta y ejecutable:
- `Board`: nombre exacto, `390 × H`, aurora/fondo, `hasBottomTabBar: true/false`.
- **Arquitectura vertical en orden exacto (de `y: 0` hasta el final):** qué va sin caja (*unboxed*) sobre el lienzo y qué va en tarjeta blanca, altura aproximada de cada bloque, contenido textual exacto en español, métricas, componentes y reglas anti-solape.

### Sección 5: Checklist de Auditoría Visual (Criterios de Aceptación PNG)
- 12 reglas binarias (`PASS / FAIL`) que Antigravity debe comprobar en cada PNG exportado antes de dar una pantalla por terminada.

### Sección 6: Frontera Penpot vs. Código Nativo (Expo / Skia / Reanimated)
- Tabla breve separando qué debe quedar al **100 % perfecto ahora en Penpot** y qué efectos pertenecen exclusivamente a la implementación nativa (Hitos 1–3) para saber exactamente cuándo hemos tocado el techo del software de diseño.

--- FIN DEL PROMPT ---
