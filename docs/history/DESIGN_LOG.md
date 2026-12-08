# DESIGN LOG — DailyFitness

> **Área:** Diseño Visual, Penpot MCP, Tokens W3C DTCG y Rondas `AI_FEEDBACK`  
> **Regla de mantenimiento:** Registrar cada avance en el archivo de Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`), cada ronda de `AI_FEEDBACK` aplicada y cualquier evolución de los tokens o pantallas de `04-UI_UX_GUIDELINES.md`.

---

## [2026-12-08] — Niveles de atleta por disciplina en alta escritorio y móvil (`docs/penpot-levels`)
- Penpot (`DailyFitness_iOS26_Light`, 32 tokens W3C): en `03_Web_MVP_Desktop` (`PC_13_Onboarding_y_Estados`) se añade el paso obligatorio de nivel inicial con dos preguntas cerradas (`Carrera` y `Fuerza`), tres niveles con definición de una línea (`Principiante`, `Intermedio`, `Con experiencia`), sin selección por defecto, CTA deshabilitado y sin omisión; en `04_Onboarding_y_Sistema` (`Onboarding_03b_Principiante`) se sustituye «No, ya corro» por ambas elecciones de tres niveles sin valor por defecto, nota «Principiante: menos de 6 meses entrenando con regularidad.» y sin «Omitir por ahora».

## [2026-12-08] — Pregunta de principiante en el alta móvil
- Página `04_Onboarding_y_Sistema`: tablero nuevo `Onboarding_03b_Principiante` (encima del paso 3; «No, ya corro» por defecto, sin texto libre ni nivel intermedio) y enlaces del prototipo 3 → 3b → 4 y vuelta; «Omitir por ahora» y `PC_13_Onboarding_y_Estados` (escritorio) no cambian.

## [2026-12-07] — Corrección del texto de privacidad en las pantallas móviles
- **Contexto:** `docs/penpot-privacy-copy` | Página `04_Onboarding_y_Sistema`. La app final usa servidor e IA en la nube (`docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md`, ADR-003), así que era falso decir que los datos se calculan en el teléfono.
- **Cambios (solo capas de texto):**
  - `Onboarding_04_Permisos_Salud`: «Tus datos se calculan en tu teléfono» → «Solo usamos los datos necesarios para tu sesión»; «Nunca vendemos ni compartimos tu salud» → «No vendemos tus datos y la IA solo los recibe si lo autorizas». Ambas filas pasan a dos líneas (alto 32), sin recortes.
  - `Detail_Privacidad_Export_Borrar`, tarjeta «Tu privacidad»: «Cálculo en tu dispositivo: tus métricas se procesan localmente.» → «Solo lo necesario: usamos únicamente los datos que requiere tu sesión.»; «Sin anuncios ni venta de datos: tu salud nunca se comercializa.» → «Sin venta de datos: la IA solo recibe tus datos si lo autorizas.»
  - Se mantiene la frase sobre los registros de Apple Salud, que permanecen en el teléfono.
- **Pendiente de revisar (sin cambios):**
  - `PC_14_Coach_IA_BYOK_Evidencia`: «métricas numéricas anónimas (sin datos personales)»; los datos sin identificadores no son necesariamente anónimos.
  - La tarjeta ya no dice «sin anuncios».

---

## [2026-12-07] — Cierre Gate Diseño PC (`03_Web_MVP_Desktop`): Prototipo interactivo (`158` enlaces · `2` flujos) y relevo a Sprint 1 Frontend
- **Contexto:** Penpot MCP 2.15 | **Gate de Diseño Desktop = PASS (Congelado)**. Listo para View Mode y arranque de `apps/web` (Sprint 1).
- **Cambios:**
  - **Prototipo interactivo Desktop (`158` interacciones `click → navigate-to` + `2` flujos nombrados, `0` flujos residuales):**
    - `PC · DailyFitness Full App (15 Vistas)` (arranque en `PC_01_Resumen`): barra lateral completa enlazada en los `14` tableros (`Resumen`, `Salud`, `Entreno`, `Nutrición`, `Daily Briefing`, `Historial`, `Rutinas y catálogo`, `Coach IA`, dock `BYOK` y `Ajustes`) + enlaces contextuales (`Daily Briefing ›`, `Ver evidencia (3) ›`, `Plan | Progresión | Calendario`, `Empezar entrenamiento`, `Mapa GPS`, `Sueño`/`VHR`, `Guardar y volver`).
    - `PC · Onboarding y Estados` (arranque en `PC_13_Onboarding_y_Estados` → `Comenzar ›` a `PC_01_Resumen`).
  - **Relevo a Sprint 1 Frontend:** escrito handoff en `.ai-bus/next-prompt.md` y lanzada nueva conversación de implementación Frontend (`docs/frontend/06-COMPONENT_SPECS.md` + scaffold `apps/web` con React 19, Vite 8, TS 7, Tailwind v4 `@theme inline` y los 32 tokens W3C).
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `.ai-bus/next-prompt.md`, `.ai-bus/SCRATCHPAD.md`; Penpot (`03_Web_MVP_Desktop`).

## [2026-12-07] — Ronda `AI_FEEDBACK` #1 en `03_Web_MVP_Desktop`: Briefing animado 6 pasos, `PC_15_Calendario_Plan_Mensual` y `PC_07` scrollable (`1440×1420`)
- **Contexto:** Penpot MCP 2.15 | Nueva metodología `AI_FEEDBACK` persistente por página (vaciado de hijos sin eliminar la capa) | `15` tableros Desktop totales en `03_Web_MVP_Desktop`.
- **Cambios:**
  - **Correcciones `AI_FEEDBACK` (`6` marcas procesadas y vaciadas):**
    - `PC_01_Resumen`: pulido botón `Daily Briefing ›` en cabecera superior derecha.
    - `PC_03_Entreno_Plan`: eliminadas etiquetas ilegibles `Frontal`/`Posterior` de la miniatura muscular en `Última actividad`.
    - `PC_05_Nutricion`: reajustado el recuadro inferior `Ajuste automático en días de descanso` con márgenes limpios.
    - `PC_06_Daily_Briefing`: rediseñado como **flujo animado paso a paso (`Paso 1 de 6` + secuencia `DB_01 → DB_06` adaptada a 16:9)** al pulsar `Daily Briefing ›`.
    - `PC_12_Perfil_Ajustes_Conexiones`: sustituida la barra desplazada por barra nativa 5 zonas Garmin (`Z1..Z5`) alineada al píxel (`332px`).
  - **`PC_15_Calendario_Plan_Mensual` (`1440×1040`, `x: 6080, y: 2620`):** Calendario completo `Noviembre 2026` con códigos de color Running (`Rodaje`, `Tempo`, `Series`, `Largo`) y Fuerza (`Torso`, `Pierna`, `Full`), día `27` activo y panel lateral de sesiones + resumen mensual.
  - **`PC_07_Detail_Running_GPS` (`1440×1420`, scrollable):** Ampliado verticalmente con las 5 gráficas completas de `Detail_Sesion_Running_Rapida` (**Frecuencia cardíaca**, **Ritmo**, **Cadencia**, **Desnivel** `+94 m / -91 m` y **Potencia** `296 W / 334 W`), 6 KPIs (`Calorías 684 kcal`, `Desnivel +94 m`) y barra de scroll macOS.
  - **Vaciado `AI_FEEDBACK` y QA PNG:** eliminados los `6` hijos de `AI_FEEDBACK` manteniendo la capa vacía intacta; verificados `PC_06`, `PC_07`, `PC_12` y `PC_15` vía `export_shape` PNG (PASS).
- **Archivos afectados:** `.agents/rules/penpot-ai-feedback.md`, `.agents/workflows/review-penpot-feedback.md`, `docs/history/DESIGN_LOG.md`; Penpot (`03_Web_MVP_Desktop`).

## [2026-12-07] — Full PC / Desktop App en `03_Web_MVP_Desktop` (`14` tableros `1440×1040` · paridad total con Móvil) + promoción de `16` maestros en `00_Assets`
- **Contexto:** Penpot MCP 2.15 | Set nativo activo `DailyFitness_iOS26_Light` (`32` tokens W3C DTCG) | Arquitectura macOS/iPadOS Apple-native (barra lateral fija `244px` + lienzo Bento `#F2F2F7` con tarjetas elevadas `#FFFFFF`, `br: 22`, sombras suaves e iconografía semántica) | Copy 100 % `es-ES`.
- **Cambios:**
  - **Renumeración de página y promoción de activos (`00_Assets`):** renombrada `03_Onboarding_y_Sistema` → `04_Onboarding_y_Sistema`, creada **`03_Web_MVP_Desktop`** y promovidos *in-place* **16 instrumentos vectoriales móviles** a componentes nativos `DF/*` (`33` componentes locales en total): `Asset_Hypno`, `Asset_MuscleUpper`, `Asset_MuscleHeat`, `Asset_AppleMapGPS`, `Asset_Readiness5Z`, `Asset_NutBar`, `A4_Sleep7D`, `A4_SleepStacked`, `A4_BiBal`, `A4_RunVol`, `A4_StreakStates`, `A4_Spark`, `BigSleepScoreRing`, `VO2Dial_V1`, `Master_RunMetricChartCard_HR` y `Master_RunMetricChartCard_Pace`.
  - **Ola 1 — Núcleo 4 Tabs PC (`y: 0`, `x: 0..6080`):**
    1. **`PC_01_Resumen`:** Paridad total `Tab_01_Home` (Tri-Arco `84 Óptimo` + barras 30/30/40, *Coach IA* con aviso Art. 50 EU AI Act y botones `Aceptar`/`Posponer`/`Evidencia`, Constancia semanal `8 semanas` + Fatiga sistémica, `Series 5×800 m`, Última actividad con mapa Apple GPS Retiro, Nutrición `2.140 / 2.800 kcal` + combustible numérico, Sueño y VHR).
    2. **`PC_02_Salud`:** Paridad total `Tab_02_Salud` (Sueño 7D + `BigSleepScoreRing 86`, VHR Lollipop + barra 4 zonas, 4 tarjetas KPI `FC en reposo 49 lpm` con sparkline / `Sistema SNC 88%` / `Edad Fitness 24` / `Predisposición 82/100`, `Pasos diarios 9.420`, `Constantes nocturnas` y `Sensaciones de hoy` escalares `RF-05`).
    3. **`PC_03_Entreno_Plan`:** Plan semanal `23–29`, `Series 5×800 m`, `Tren Superior A` con mapa muscular esculpido naranja WCAG (`#E06500`/`#F5A665`), Última actividad y acceso a `Mis rutinas y catálogo`.
    4. **`PC_04_Entreno_Progresion`:** Dial Garmin 300° `VO2 Max 54 Superior` + tendencia 12 sem., Volumen semanal running `38,4 km`, Carga y fatiga combinada y Progresión de fuerza (`Asset_MuscleHeat` + 4 tarjetas sparkline por grupo muscular).
    5. **`PC_05_Nutricion`:** `Presupuesto de hoy` (`2.140 / 2.800 kcal` con `Asset_NutBar` y macros WCAG `fatInk #9A6700`), `Combustible de entreno`, `Balance calórico 7 días` (`A4_BiBal` `+220 kcal`) y `Peso y etapa` (`73,4 kg` → `Meta 72,0`).
  - **Ola 2 — Flujos Profundos y Analítica (`y: 1120` y `y: 2240`):**
    6. **`PC_06_Daily_Briefing`:** Unificación completa `DB_01..DB_06` (Agenda con ventana sugerida `18:30`, Hipnograma, VHR + Predisposición 5Z, decisión de entreno y Nutrición del día).
    7. **`PC_07_Detail_Running_GPS`:** Mapa Apple GPS Retiro, tabla de 10 parciales (km 8 mejor parcial), gráficas maestras FC y Ritmo + Zonas Garmin y tarjeta `Compartir con privacidad`.
    8. **`PC_08_Detail_Biometria_Extenso`:** Hipnograma extenso, VHR detallada, tendencia FC reposo 30D y Calendario mensual de constancia (`Noviembre 2026`).
    9. **`PC_09_Hub_Rutinas_Builders`:** Carpetas y catálogo de 96 ejercicios, Builder `Tren Superior A` (Superserie A + mapa muscular) y Detalle de ejercicio (`Press de banca 104,5 kg e1RM`).
    10. **`PC_10_Gimnasio_En_Vivo_y_Resumen`:** Temporizador activo `01:28`, registro serie a serie, flujos de sustitución/cierre y Resumen post-sesión (`6.949 kg · 2 PRs`).
    11. **`PC_11_Historial_y_Resumen_Semanal`:** Historial unificado filtrable + Resumen semanal (`Fitness Score medio 83`, `38,4 km`, lectura positiva sin culpa).
  - **Ola 3 — Ajustes, Onboarding y Coach IA / BYOK (`y: 2240`):**
    12. **`PC_12_Perfil_Ajustes_Conexiones`:** Ajustes estilo macOS: Perfil `CL`, conexiones (`Apple Salud`, `Garmin Connect`, `Google Calendar`), zonas FC Karvonen, preferencias/silencio y privacidad RGPD (export JSON/CSV y borrado).
    13. **`PC_13_Onboarding_y_Estados`:** Onboarding Desktop 1–4 + acceso Apple/Google, Calibración Día 1 (`1/7`), Skeleton, Error de permisos y Banner Offline.
    14. **`PC_14_Coach_IA_BYOK_Evidencia`:** Modal `Live (BYOK)` efímero en RAM (`Gemini`/`OpenAI`), tarjeta `Guardrail activo` (`demo-fatiga`, veto `Z4/Z5` y límite MDR), estado `Sesión pospuesta` (`CU-05` + `Restaurar sesión`) y cajón lateral `Evidencia utilizada` (`CU-04`, 3 citas verificadas).
  - **QA Automatizado + Visual PNG:** Auditoría sobre los `14` tableros: `badOrange: []`, `badTextColors: []`, `overflows: []`. Inspeccionados `13` PNGs vía `export_shape` y aplicada ronda de pulido geométrico: reconstrucción nativa sin deformación del deslizador calórico (`516px`/`518px` en `PC_05` y `PC_06`), reconstrucción proporcional de `Series 5×800 m` (`328px` en `PC_01`, `516px` en `PC_03` y `PC_06`), corrección de píldora superior, márgenes de `3 & 4 · VHR y Estado` y texto inferior de `5 · Tu entreno de hoy` en `PC_06`, mapa Retiro sin deformación en marco recortado en `PC_01`, y ajuste exacto de relación de aspecto en `PC_02`, `PC_03`, `PC_04`, `PC_08` y `PC_11`.
- **Por qué:** Trasladar al 100 % la riqueza visual y el contenido completo de la app móvil a una experiencia Desktop/PC nativa estilo Apple, reutilizando los activos vectoriales reales de `00_Assets`.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `AGENTS.md`; Penpot (`00_Assets`, `03_Web_MVP_Desktop`, `04_Onboarding_y_Sistema`).
- **Pendientes:** Revisión visual interactiva del usuario en Penpot (posible ronda `AI_FEEDBACK`) y arranque de `apps/web` tomando `PC_01..PC_05` + `PC_14` como referencia del Web MVP.

## [2026-12-02] — Cierre Definitivo Fase de Diseño: Prototipo `F1`–`F6`, Gate `6.1` = PASS y Export W3C DTCG (`tokens/dailyfitness.tokens.json`)
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo secuencial (`1 execute_code` por flujo + auditoría binaria global + validación PNG @2x) | **Gate de Diseño (Checklist 6.1) = PASS**. Diseño cerrado y listo para test moderado con 5 usuarios (Penpot View Mode con hotspots en `Don't show`) y arranque de Hito 0 (Expo).
- **Cambios:**
  - **Prototipo interactivo `F1`–`F6` en Penpot 2.15 MCP (`124` interacciones + `6` flujos nombrados, con `Push`/`Slide` y botones `‹`/`Cancelar`/`Cerrar` operativos):**
    - Verificado que Penpot 2.15 restringe `NavigateTo`/`OpenOverlay` a tableros intra-página (`Value not valid ... Code: :addInteraction`). Enlazados los 6 flujos intra-página sin duplicar boards y documentados los **2 saltos *cross-page***: `DB_06a → Tab_01_Home` (`01_DailyBriefing` → `02_Core_Tabs`) y `Tab_01_Home (CL) → Hub_Perfil_Ajustes` (`02_Core_Tabs` → `04_Onboarding_y_Sistema`).
    - **F1** (`04_Onboarding_y_Sistema` · `F1 · Onboarding → Día 1`): `Onboarding_01` → `02` → `03` → `04` → `State_01_Calibracion_Dia1` (`Push`, `Ya tengo cuenta` → `Modal_Auth_Acceso` overlay, `CL` → `Hub_Perfil_Ajustes`, `Conectar Salud` → `Detail_Conexiones_Salud`).
    - **F2** (`01_DailyBriefing` · `F2 · Daily Briefing (DB_01 → DB_06a)`): `DB_01` → `DB_02` → `DB_03` → `DB_04` → `DB_05a` → `DB_06a` (`Posponer` → `DB_05c`, hotspots de vuelta en `DB_02..06a`; salto final a `Tab_01_Home` documentado *cross-page*).
    - **F3** (`02_Core_Tabs` · `F3 · Modo Gimnasio en Vivo`): `Tab_03_Entrenamiento_Plan` → `Tab_03b_Modo_Gimnasio_En_Vivo` → `Modal_Anadir_Ejercicio` (+ `(i)` → `Detail_Ejercicio`) → `Modal_Crear_Ejercicio` → `ActionSheet_Series_Incompletas` (overlay anidado de `Modal_LiveGym_Sustituir_y_Cierre`) → `Summary_Gimnasio_PostSesion`.
    - **F4** (`02_Core_Tabs` · `F4 · Running, Gráficas y Mapa GPS`): `Tab_01_Home` (`LastActivityCard` + tabs base + `Modal_Agenda_Dia`) → `Detail_Sesion_Running_Rapida` → `Modal_Grafica_Expandida` (FC), `Modal_Grafica_Expandida_Ritmo` (Ritmo), `Detail_Mapa_GPS_Fullscreen`, `Modal_Parciales_Completos` y `Modal_Compartir_Actividad`.
    - **F5** (`02_Core_Tabs` · `F5 · Nutrición, Peso y Meta`): `Tab_04_Nutricion` → `Modal_Registrar_Peso` → `Modal_Selectores_Peso_Avanzado` → `Detail_Peso_Composicion` → `Modal_Config_Meta_Nutricional`.
    - **F6** (`04_Onboarding_y_Sistema` · `F6 · Perfil, Conexiones y Privacidad`): `Hub_Perfil_Ajustes` → `Detail_Conexiones_Salud`, `Detail_Privacidad_Export_Borrar` → `Modal_Confirmar_Borrado`, además de `Detail_Config_Entrenamiento`, `Detail_Unidades_Notificaciones` y `Detail_Resumen_Semanal` (entrada desde `Tab_01_Home CL` documentada *cross-page*).
  - **Auditoría binaria global Gate `6.1` (`73` boards en `00_Assets` [11], `01_DailyBriefing` [9], `02_Core_Tabs` [39], `04_Onboarding_y_Sistema` [14]):**
    - Resultado final: `0` capas `AI_FEEDBACK`/`#FF00FF`, `0` `#F97316`, `0` textos `#8E8E93`, `overflow: []`, `0` datos personales reales.
    - Detectados y corregidos los únicos `3` textos residuales `#8E8E93` en `Tab_03c_Entrenamiento_Progresion` (`Baja`, `Zona óptima`, `Alta` → `#6C6C72`), re-validado vía `export_shape` PNG @2x (PASS).
  - **Consolidación W3C DTCG (`tokens/dailyfitness.tokens.json`):**
    - Exportado 1:1 el set nativo `DailyFitness_iOS26_Light` (`32` tokens con `color.macro.fatInk` `#9A6700` y `$extensions.dailyfitness.uiOnly: true` en `#8E8E93`/`#CA8A04`) a `tokens/dailyfitness.tokens.json`.
    - Eliminado el borrador exploratorio desincronizado `assets/design-tokens/dailyfitness.light-apple.tokens.json` y actualizado `docs/MASTER_INDEX.md` (única fuente de verdad activa; `assets/design-tokens/dailyfitness.tokens.json` queda como respaldo Dark Mode diferido a v1.2).
  - **Playbook MCP (`docs/design/PENPOT_MCP_PLAYBOOK.md` v1.2):** documentados los gotchas reales de interacciones intra-página, auto-creación de `Flow N`, overlays en boards anidados y hotspots sobre `svg-raw`.
- **Por qué:** Cerrar formalmente el Gate de Diseño previo a código (`PRE_CODE_DESIGN_GATE`), dejar el prototipo interactivo listo para validación NN/g con 5 usuarios y entregar un archivo W3C DTCG único y trazable para Style Dictionary v4 en Hito 0 de Expo.
- **Archivos afectados:** `tokens/dailyfitness.tokens.json`, `assets/design-tokens/dailyfitness.light-apple.tokens.json` (eliminado), `docs/MASTER_INDEX.md`, `docs/design/PENPOT_MCP_PLAYBOOK.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`01_DailyBriefing`, `02_Core_Tabs`, `04_Onboarding_y_Sistema`).
- **Pendientes:** Test moderado con 5 usuarios en Penpot View Mode (hotspots en `Don't show`), merge a `main` cuando el usuario lo apruebe y arranque de **Hito 0 de Expo** (Style Dictionary v4 → NativeWind + Skia, Dev Build, Supabase Auth/RLS).

## [2026-12-02] — Cierre Bloque P2 (`P2-01`..`P2-04b`): Agenda, Progresión Grupo, Parciales, Compartir y Resumen Semanal — **Fase 2 Diseño 100 % (P0 + P1 + P2)**
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo secuencial (`1 execute_code` por board + QA PNG @2x `export_shape` tras cada uno) en `02_Core_Tabs` (`39` boards; fila `y: 4900`, `x: 1760, 2200, 2640, 3080`, paso `440px`) y `04_Onboarding_y_Sistema` (`14` boards; fila `y: 0`, `x: 4840`), cero solapamientos. **100 % de las pantallas nuevas de Fase 2 (`P0 + P1 + P2`) completado.**
- **Cambios:**
  - **`Modal_Agenda_Dia` (`P2-01`, `02_Core_Tabs` `x: 1760, y: 4900`, SHEET `390×480`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instancia `DF/Modal_Sheet_Header` (`Cerrar | Agenda de hoy | Vie 27`), Card blanca (`y=72..376`) con 3 eventos Google Calendar (`09:30 Reunión de equipo`, `13:00 Comida con producto`, `16:00 Revisión de sprint`) + bloque destacado `18:30 · Ventana libre sugerida` (`Series 5×800 m · 42 min`, barra izq. `3 px #007AFF` + píldora `Sugerida`) y CTA `Ir a Entrenamiento` (`#0066DB`).
  - **`Detail_Progresion_Grupo` (`P2-02`, `02_Core_Tabs` `x: 2200, y: 4900`, SCREEN `390×880`, `br: 44`, `iOS_HomeIndicator` `y = 867`):**
    - StatusBar + NavBar (`‹ Progresión | Pecho y Hombro`), Hero `+8,2%` (`36 px Bold #157A34` + píldora `En progresión`) + `Fuerza estimada · Últimos 30 días`, Card `Tendencia 30 días` (curva `#24A148` + `⤢` + eje Y derecho), Card `Ejercicios que suman aquí` (4 filas `h: 72` con iconos fuerza `#E06500` y `›`: `Press de banca +10,2%`, `Press inclinado +7,8%`, `Elevaciones laterales +6,5%`, `Fondos en paralelas +5,4%`) y resumen `6 sesiones en 30 días · 16 series semanales de media`.
  - **`Modal_Parciales_Completos` (`P2-03`, `02_Core_Tabs` `x: 2640, y: 4900`, SHEET `390×740`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instancia `DF/Modal_Sheet_Header` (`Cerrar | Parciales · 10,42 km | Por km`), Card (`y=72..690`) con cabecera `KM · RITMO · PROGRESIÓN · FC`, 11 filas `h: 44` (`1..10` + `0,42`), mejor parcial destacado (`km 8 · 4:14` en `#0066DB Bold`, fila `#EAF3FF`, barra `100 % #007AFF`) y resumen inferior (`4:26 /km`, `km 8 · 4:14`, `158 lpm`).
  - **`Modal_Compartir_Actividad` (`P2-04a`, `02_Core_Tabs` `x: 3080, y: 4900`, SHEET `390×680`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instancia `DF/Modal_Sheet_Header` (`Cerrar | Compartir actividad`), vista previa limpia con ruta GPS y extremos recortados (`Inicio y fin ocultos`), selector de formato (`9:16 | 1:1`), selector de plantilla (`Ruta | Mapa muscular | Métricas`), toggle `Ocultar inicio y fin (privacidad)` activado ON por defecto (`#24A148`) y CTA `Compartir` (`#0066DB`).
  - **`Detail_Resumen_Semanal` (`P2-04b`, `04_Onboarding_y_Sistema` `x: 4840, y: 0`, SCREEN `390×980`, `br: 44`, `iOS_HomeIndicator` `y = 967`):**
    - StatusBar + NavBar (`‹ Resumen | Resumen semanal`), `Semana del 23 al 29 nov`, Hero `Fitness Score medio 83` (`Estable · +2` + Tri-Arco), 4 mini-casillas 2×2 (`5 sesiones`, `38,4 km`, `7h 20m sueño`, `Balance +220 kcal`), `Ritmo de la semana` (`8 semanas`, tono cero culpa), `Lectura de la semana` neutra y CTA `Compartir resumen` (`#0066DB`).
  - **QA PNG @2x y Playbook:** verificados los 5 boards vía `export_shape` PNG @2x (`overflows: []`, `badOranges: []`, `badGreyTexts: []`, `tabular-nums`, copy `es-ES` con tildes y cero datos personales reales); anotado en `docs/design/PENPOT_MCP_PLAYBOOK.md` el patrón `createShapeFromSvg()` para tablas densas en páginas `35+` boards.
- **Por qué:** Cerrar los 5 flujos secundarios del Bloque `P2` y completar el **100 % de las pantallas nuevas de Fase 2 (`P0 + P1 + P2`)** con homologación Apple-native iOS 26 Light Mode y contraste WCAG 2.1 AA antes de iniciar implementación móvil (Hito 1).
- **Archivos afectados:** `docs/design/PENPOT_MCP_PLAYBOOK.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`02_Core_Tabs` → `Modal_Agenda_Dia`, `Detail_Progresion_Grupo`, `Modal_Parciales_Completos`, `Modal_Compartir_Actividad`; `04_Onboarding_y_Sistema` → `Detail_Resumen_Semanal`).
- **Pendientes:** Validar puerta de salida de diseño (`PRE_CODE_DESIGN_GATE`), exportar capturas si el usuario lo solicita y arrancar Hito 1 (Expo + NativeWind + MMKV + Supabase).

## [2026-12-02] — Cierre Bloque P1 (`P1-07` y `P1-08`): Preferencias/Notificaciones y Modal Auth (`04_Onboarding_y_Sistema`) — **Bloque P1 100 %**
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo secuencial (`1 execute_code` por board + QA PNG @2x `export_shape` tras cada uno) en `04_Onboarding_y_Sistema` (`13` boards en página; fila `y: 0`, `x: 3960` y `4400`, paso `440px`, cero solapamientos). **Bloque P1 de Diseño (`8` tableros + `2` plantillas base de gráfica expandida + variante `Builder_Rutina_Gimnasio_Edicion`) completado al 100 %.**
- **Cambios:**
  - **`Detail_Unidades_Notificaciones` (`P1-07`, `x: 3960, y: 0`, SCREEN `390×920`, `br: 44`, `iOS_HomeIndicator` en `y = 907`):**
    - StatusBar + NavBar (`‹ Ajustes` | `Preferencias`), `Card_Unidades` (`Sistema métrico`, 4 filas `h: 48` con segmented compacto `110×30`: `Distancia km|mi`, `Peso kg|lb`, `Energía kcal|kJ`, `Temperatura °C|°F`), `Card_Notificaciones` (5 filas `h: 52` instanciando `DF/Settings_Grouped_Row` con toggle ON `#24A148` e iconos semánticos: `Resumen matutino` / `07:30 ›` `#0066DB`, `Recordatorio de entreno` / `1 h antes`, `Aviso de combustible` / `Pre-sesión`, `Fin de descanso en gimnasio`, `Reprogramación por fatiga`), `Card_Horas_Silencio` (instancia `DF/Settings_Grouped_Row` toggle ON `#24A148` + `Horario activo` `De 22:30 a 07:00 ›` `#0066DB`) y `Card_Calendario` (`Inicio de semana: Lunes | Domingo`).
  - **`Modal_Auth_Acceso` (`P1-08`, `x: 4400, y: 0`, SHEET `390×540`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instancia `DF/Modal_Sheet_Header` (`Cancelar | Tu cuenta`), cabecera `Guarda tu progreso` (`22 px Bold`) + `Sincroniza tus rutinas y preferencias entre dispositivos`, botón `Continuar con Apple` (`358×52 br: 26 #1C1C1E` texto `#FFFFFF`, cumplimiento Apple Guideline 4.8) + gap `12` + `Continuar con Google` (`358×52 br: 26 #FFFFFF` borde `1 px #D1D1D6`), separador `o con correo`, `Card_Campos_Correo` (`Correo electrónico` sintético `carlos@ejemplo.com`, `Contraseña` enmascarada con icono ver/ocultar) y CTA `Continuar` (`#0066DB`).
  - **QA PNG @2x y Playbook:** verificados ambos boards vía `export_shape` PNG @2x (`overflows: []`, `badOranges: []`, `badGreyTexts: []`, `tabular-nums`, copy `es-ES` con tildes y cero datos personales reales; detectada y corregida selección inicial de variante `Disabled` vs `Normal/Toggle` en `DF/Settings_Grouped_Row` con re-verificación PNG PASS, y anotado el gotcha en `docs/design/PENPOT_MCP_PLAYBOOK.md`).
- **Por qué:** Cerrar las preferencias de unidades/notificaciones/horas de silencio (`P1-07`) y el acceso opcional con Apple/Google/correo conforme a Guideline 4.8 (`P1-08`), completando el **100 % del Bloque P1 de Diseño**.
- **Archivos afectados:** `docs/design/PENPOT_MCP_PLAYBOOK.md`, `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`04_Onboarding_y_Sistema` → `Detail_Unidades_Notificaciones`, `Modal_Auth_Acceso`).
- **Pendientes:** Arrancar Bloque `P2` (`P2-01..04`: `Modal_Agenda_Dia`, `Detail_Progresion_Grupo`, etc.) o validar cierre de diseño hacia Hito 1 (Expo + MMKV + Supabase).

## [2026-12-02] — Bloque P1 (`P1-04`, `P1-05`, `P1-06a` y `P1-06b`): Edición de Actividad, Selectores Peso Avanzado y Plantillas Gráfica Expandida (`02_Core_Tabs`)
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo secuencial (`1 execute_code` por board + QA PNG @2x `export_shape` tras cada uno) en `02_Core_Tabs` (`35` boards; nueva fila `y: 4900`, paso `440px`, `x: 0, 440, 880, 1320`, cero solapamientos).
- **Cambios:**
  - **`Modal_Editar_Actividad` (`P1-04`, `x: 0, y: 4900`, SHEET `390×780`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instancia `DF/Modal_Sheet_Header` (`Cancelar | Editar actividad | Guardar`), `SegmentedControl` (`Running` `[ACTIVE]` | `Gimnasio` | `Otro`), `Card_Datos_Generales` (`Título`, `Fecha y hora ›`, `Duración ›`), `Card_Metricas` (`Distancia 10,42 km`, `Desnivel +94 m`, `FC media 158 lpm`), `Card_sRPE_Nota` (`Esfuerzo percibido (sRPE)` escala `1–10` con `7` activo + píldora `7 · Exigente` `#FFF2E6/#B54708` + `Nota personal`), CTA `Guardar cambios` (`#0066DB`) y enlace destructivo `Eliminar actividad` (`#D7261E`).
  - **`Modal_Selectores_Peso_Avanzado` (`P1-05`, `x: 440, y: 4900`, SHEET `390×640`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instancia `DF/Modal_Sheet_Header` (`‹ Volver | Detalles del registro | Aplicar`), instancia directa variante `iOS_InlineCal_TimePill` de `DF/Date_Time_Picker_Card` (`Noviembre 2026`, día `27` resaltado `#0066DB`, hora `07:30`), `Card_Medidas_Opcionales` (`% Grasa corporal 14,8 %`, `Perímetro de cintura 81,0 cm`, sin notas técnicas) y CTA `Aplicar al registro` (`#0066DB`).
  - **`Modal_Grafica_Expandida_Ritmo` (`P1-06a`, plantilla Running, `x: 880, y: 4900`, SHEET `390×844`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instancias `DF/Modal_Sheet_Header` (`Ritmo | Cerrar`) y `DF/Scrub_Chart_Header` (`KM 4,2 · RITMO EN VIVO`, `4:14 /km`, píldora `Más rápido que media` `#EAF3FF/#0066DB`), toggle `Suavizada | Bruta`, gráfica `h: 296` con curva `#007AFF` y eje Y derecho invertido (`4:00` arriba → `5:00` abajo, línea media `4:26`, hairline `1 px` + halo en `km 4,2`), Card 3 KPIs (`Medio 4:26 | Mejor km 4:14 | Ajust. pend. 4:21`), Card `Distribución por ritmo (Z2–Z5)` (paleta oficial Garmin `Z2–Z5`) y pie `Arrastra para explorar · Toca dos veces para reiniciar`.
  - **`Modal_Grafica_Expandida_VHR` (`P1-06b`, plantilla Biometría, `x: 1320, y: 4900`, SHEET `390×844`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instancias `DF/Modal_Sheet_Header` (`Variabilidad FC (VHR) | Cerrar`), `DF/Scrub_Chart_Header` (`DOM 22 · VHR NOCTURNA`, `54 ms`, píldora `Fuera de basal` `#FDEBF0/#BE183D`), toggle `7D | 30D`, gráfica `h: 296` instanciando `DF/VHR_7D_Lollipop` (cápsulas + punto SIN línea conectora, outlier `#E0244D`, hairline `1 px` acotado al plot + halo y leyenda cromática alineada), Card 3 KPIs (`Media 67 ms | Pico 94 ms | Basal 62–76`), Card `Estado de VHR` instanciando `DF/HRV_4Zone_Bar` homologada y el mismo pie de interacción.
  - **QA PNG @2x:** verificados los 4 boards vía `export_shape` PNG @2x (`overflows: []`, `badOranges: []`, `badGreyTexts: []`, `tabular-nums`, copy `es-ES` con tildes y cero datos personales reales; re-verificados tras ajuste de selección día `27` en `P1-05` y acotado de hairline + leyenda en `P1-06b`).
- **Por qué:** Completar los modales de edición de actividad (`P1-04`), selectores avanzados de peso (`P1-05`) y las 2 plantillas maestras de gráfica expandida (`P1-06a` Running + `P1-06b` Biometría) con reutilización de componentes nativos `DF/*` y contraste WCAG 2.1 AA.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`; Penpot (`02_Core_Tabs` → `Modal_Editar_Actividad`, `Modal_Selectores_Peso_Avanzado`, `Modal_Grafica_Expandida_Ritmo`, `Modal_Grafica_Expandida_VHR`).
- **Pendientes:** Cerrar Bloque `P1` (`P1-07` `Detail_Unidades_Notificaciones` y `P1-08` `Modal_Auth_Acceso`).

## [2026-12-02] — Arranque Bloque P1 (`P1-01a`, `P1-01b`, `P1-02` y `P1-03`): Rutinas de Gimnasio, Carpetas y Configuración de Entrenamiento
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo secuencial (`1 execute_code` por board + QA PNG @2x `export_shape` tras cada uno) en `02_Core_Tabs` (`31` boards) y `04_Onboarding_y_Sistema` (`11` boards).
- **Cambios:**
  - **`Detail_Rutina_Gimnasio` (`P1-01a`, `02_Core_Tabs` `x: 3960, y: 3700`, SCREEN `390×960`, `br: 44`, `iOS_HomeIndicator` `y = 947`):**
    - StatusBar + NavBar (`‹ Rutinas` | `Rutina` | `Editar` + `•••`), hero `Tren Superior A` (`Torso / Pierna` `#FFF2E6/#B54708`, `5 ejercicios · 16 series · ~48 min`), tarjeta `Músculos de la rutina` con `MuscleMap_SVG` dual esculpido (`260×160` clonado de `Summary_PlanMuscle` + leyenda `Principal`/`Secundario`), tarjeta `Ejercicios (5)` (`16 series totales`, 5 filas con chevron `›` y barra lateral `4 px #007AFF` + píldora `Superserie A` en ejercicios 2–3) y CTA `Empezar entrenamiento` (`#0066DB`).
  - **`Builder_Rutina_Gimnasio_Edicion` (`P1-01b`, `02_Core_Tabs` `x: 4400, y: 3700`, SCREEN `390×980`, `br: 44`, `iOS_HomeIndicator` `y = 967`):**
    - Variante clonada/adaptada de `Builder_Rutina_Gimnasio` con NavBar `Cancelar | Editar rutina | Guardar`, CTA primario `Guardar cambios` (`#0066DB`) y acción destructiva `Eliminar rutina` (`#D7261E` con icono papelera) al pie.
  - **`Modal_Selector_Carpeta_Rutina` (`P1-02`, `02_Core_Tabs` `x: 4840, y: 3700`, SHEET `390×560`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instanciado `DF/Modal_Sheet_Header` (`Cancelar | Carpeta | Listo`), tarjeta de 4 filas radio (`Torso / Pierna · 4 rutinas` seleccionada con `#EAF3FF@45%` + `✓ #0066DB`, `Fuerza para corredores · 3 rutinas`, `Fullbody · 2 rutinas`, `Sin carpeta · 1 rutina`), tarjeta `+ Nueva carpeta` inline (`#F5F5F9` `h: 42 br: 12` + botón `Crear`) y CTA `Guardar ubicación` (`#0066DB`).
  - **`Detail_Config_Entrenamiento` (`P1-03`, `04_Onboarding_y_Sistema` `x: 3520, y: 0`, SCREEN `390×960`, `br: 44`, `iOS_HomeIndicator` `y = 947`):**
    - StatusBar + NavBar (`‹ Ajustes` | `Entrenamiento` | `Guardar`), Card `Enfoque principal` 2×2 (`Atleta híbrido` activa `#EAF3FF/#0066DB` + `✓`), Card `Objetivo semanal` (`Días de running 3` azul, `Días de gimnasio 2` naranja WCAG `#E06500`/`#B54708`, `Día de tirada larga · Sábado ›`), Card `Zonas de frecuencia cardíaca` (`FC máx. 190 lpm`, instancia `DF/Garmin_HR_Zones_Bar` con espectro continuo 5 zonas `Z1 #8E8E93`..`Z5 #E02820`, 5 filas editables `Z1 < 114 lpm`..`Z5 > 171 lpm` + `Recalcular automático`) y Card `Modo Gimnasio en Vivo` (3 instancias directas `DF/Settings_Grouped_Row`: `Descanso por defecto 90 s ›`, `Mantener pantalla activa` ON, `Auto-scroll en superseries` ON).
  - **QA PNG @2x:** verificados los 4 boards vía `export_shape` PNG @2x (`overflows: []`, `badOranges: []`, `badGreyTexts: []`, `tabular-nums`, copy `es-ES` con tildes y cero datos personales reales; corregido ajuste 1 línea de título `Zonas de frecuencia cardíaca` en `Detail_Config_Entrenamiento` con re-verificación PNG PASS).
- **Por qué:** Completar el flujo de detalle/edición/organización de rutinas de fuerza (`P1-01..02`) y la configuración integral de entrenamiento y zonas FC (`P1-03`) manteniendo 100 % homologación iOS 26 Light Mode y WCAG 2.1 AA.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`; Penpot (`02_Core_Tabs` → `Detail_Rutina_Gimnasio`, `Builder_Rutina_Gimnasio_Edicion`, `Modal_Selector_Carpeta_Rutina`; `04_Onboarding_y_Sistema` → `Detail_Config_Entrenamiento`).
- **Pendientes:** Continuar Bloque `P1` (`P1-04` `Modal_Editar_Actividad` → `P1-08` `Modal_Auth_Acceso`).

## [2026-12-02] — Cierre Bloque P0 (`P0-08` y `P0-09`): Privacidad, Borrado Irreversible y Estados Core (`04_Onboarding_y_Sistema`) — **Bloque P0 100 %**
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo secuencial (`1 execute_code` por board + QA PNG @2x `export_shape` tras cada uno) en `04_Onboarding_y_Sistema` (`10` boards en página; **Bloque P0 de Diseño — 12 tableros / `P0-01..09` — completado al 100 %**).
- **Cambios:**
  - **`Detail_Privacidad_Export_Borrar` (`P0-08a`, `x: 2640, y: 0`, SCREEN `390×920`, `br: 44`, `iOS_HomeIndicator` `y = 907`):**
    - StatusBar + NavBar (`‹ Ajustes` | `Privacidad y datos`), `Card_Tu_Privacidad` (3 garantías locales/sin anuncios/control total), `Card_Exportar_Datos` (selector `JSON completo` `[ACTIVE #EAF3FF/#0066DB]` vs `CSV (hoja de cálculo)` + CTA `Generar exportación` `#0066DB`), `Card_Documentos_Legales` (2× instancia `DF/Settings_Grouped_Row` `Normal/Chevron` con iconos semánticos escudo/documento: `Política de privacidad ›` y `Términos de servicio ›`) y `Card_Eliminar_Cuenta` (borde `1px #E02820@25%`, aviso Apple Salud intacto, CTA destructivo `Eliminar mi cuenta` `#D7261E`).
  - **`Modal_Confirmar_Borrado` (`P0-08b`, `x: 3080, y: 0`, SHEET `390×420`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instanciado `DF/Modal_Sheet_Header` (`Cancelar | Confirmar eliminación`), tarjeta de aviso irreversible (`<24 h` con confirmación por correo), tarjeta de reautenticación (`Escribe ELIMINAR` + opción `Confirmar con Face ID / Apple`) y CTA `Eliminar definitivamente` (`#D7261E` deshabilitado hasta validar, cero patrones oscuros de retención).
  - **`State_01_Calibracion_Dia1` (`P0-09a`, `x: 0, y: 1140`, SCREEN `390×844`, `br: 44`, `BottomTabBar` `y=761..823`, `iOS_HomeIndicator` `y = 831`):**
    - Header `Resumen` (`Día 1`, `CL`), banner `#EAF3FF` (`Calibrando tu perfil · Día 1 de 7` + progreso `1/7`), Tri-Arco en pista `#E5E5EA` con centro `—` y píldora `Calibrando` (cero `0` y cero alertas rojas), tarjeta `Entrenamiento` operativa Día 1 (`Activo hoy`, `Iniciar entreno` / `Registrar peso`) y Bento 2×1 `Sueño —` / `VHR —` con píldoras `Conectar Salud`.
  - **`System_Estados_Core` (`P0-09b`, `x: 440, y: 1140`, lámina `1306×1016` con los 3 estados transversales):**
    - `State_02_Carga_Skeleton` (`390×844`, espejo geométrico de `Tab_01_Home` con bloques `#E5E5EA/#EFEFF4 br:8` + píldora `Sincronizando…`).
    - `State_03_Error_Permiso` (`390×844` en `Tab_02_Salud`, instanciando `DF/System_State_Card` variante `Error` centrada en `y=160..420` con icono `#BE183D` sobre `#FDEBF0` `48×48`, ruta exacta `Ajustes › Privacidad y seguridad › Salud › DailyFitness`, CTAs `Reintentar` + `Ver instrucciones` y ayuda Android Health Connect Two-Strike).
    - `State_04_Offline_Banner` (preview contextual sticky `y=108..140` + espécimen 1:1 `358×32 br:16 #E5E5EA` texto `#5A5A60` 5,46:1 AA `Sin conexión · Tus registros se guardan en el teléfono` + contrato técnico MMKV/Reanimated).
  - **QA PNG @2x:** verificados los 4 tableros vía `export_shape` PNG @2x (`overflows: []`, `badOranges: []`, `badGreyTexts: []`, `tabular-nums`, copy `es-ES` con tildes y cero datos personales reales).
- **Por qué:** Cerrar cumplimiento Apple 5.1.1(v)/5.1.3, Google Play Account Deletion, GDPR Art. 17/20 y estados de resiliencia/calibración Día 1, completando el **100 % del Bloque P0 de Diseño**.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/history/GLOBAL_LOG.md`; Penpot (`04_Onboarding_y_Sistema` → `Detail_Privacidad_Export_Borrar`, `Modal_Confirmar_Borrado`, `State_01_Calibracion_Dia1`, `System_Estados_Core`).
- **Pendientes:** Arrancar Bloque `P1` (`P1-01` `Detail_Rutina_Gimnasio` → `P1-08` `Modal_Auth_Acceso`) o revisión global de `P0` con el usuario.

## [2026-12-02] — Construcción `P0-05`, `P0-06` y `P0-07`: Action Sheets Live Gym, Perfil/Ajustes y Conexiones de Salud
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo secuencial (`1 execute_code` por board + QA PNG @2x `export_shape` tras cada uno) en `02_Core_Tabs` y `04_Onboarding_y_Sistema`.
- **Cambios:**
  - **`Modal_LiveGym_Sustituir_y_Cierre` (`P0-05`, `02_Core_Tabs` `x: 2640, y: 3700`, lámina `1270×488`):**
    - Instanciados 3× `DF/Action_Sheet_iOS26` (`LiquidGlass`, `br: 32`, SIN `iOS_HomeIndicator`, acciones `h: 50 br: 25`): `ActionSheet_Sustituir_Alcance` (`390×310`, `Solo en esta sesión` `#0066DB` / `Actualizar también la rutina` `#FFFFFF` / `Cancelar` `#E5E5EA`), `ActionSheet_Series_Incompletas` (`390×340`, `Descartar incompletas y finalizar` `#0066DB` / `Completar rellenas y finalizar` `#E9F8EE/#157A34` / `Seguir entrenando` `#E5E5EA`) y `ActionSheet_Actualizar_Rutina` (`390×310`, `Actualizar rutina` `#0066DB` / `Mantener original` `#FFFFFF` / `Cancelar` `#E5E5EA`).
  - **`Hub_Perfil_Ajustes` (`P0-06`, `04_Onboarding_y_Sistema` `x: 1760, y: 0`, SCREEN `390×1040`, `br: 44`, `iOS_HomeIndicator` `y = 1027`):**
    - StatusBar + NavBar (`‹ Resumen` | `Perfil y ajustes`), `Card_Perfil` sintético (`CL`, `Carlos`, `carlos@ejemplo.com`, pill `Atleta híbrido` `#EAF3FF/#0066DB`), 4 secciones agrupadas con 11 instancias `DF/Settings_Grouped_Row` alineadas a raíl derecho exacto (`342px`): `SALUD Y CONEXIONES` (`Apple Salud / Dispositivos` `Conectado` `#157A34`, `Google Calendar` `Activo · 2 eventos hoy`), `PLAN Y ENTRENAMIENTO`, `PREFERENCIAS` (`Apariencia · Modo claro` sin chevron), `PRIVACIDAD Y CUENTA` (`Eliminar cuenta` `#D7261E ›`), botón `Cerrar sesión` (`358×44 #FFFFFF/#D7261E`) y `DailyFitness v1.0`.
  - **`Detail_Conexiones_Salud` (`P0-07`, `04_Onboarding_y_Sistema` `x: 2200, y: 0`, SCREEN `390×980`, `br: 44`, `iOS_HomeIndicator` `y = 967`):**
    - StatusBar + NavBar (`‹ Ajustes` | `Conexiones`), 3 instancias `DF/Integration_Status_Card` integradas sin borde duplicado: `Apple Salud` (`Conectado`, `Última lectura: hoy 07:14`, 4 categorías con check verde, `Gestionar permisos` + nota Android Health Connect `>30 días`), `Garmin Connect` (`Opcional`, explicación llana sobre VHR/recuperación y CTA `Conectar Garmin`), `Google Calendar` (toggle ON `#24A148`), tarjeta `Sincronización` (`Activa`, `Hoy, 07:14`, CTA `Forzar sincronización completa`) y tarjeta azul `#EAF3FF` de ayuda para permisos iOS/Android.
  - **QA PNG @2x y Playbook:** verificados los 3 boards vía `export_shape` PNG @2x (`overflows: []`, `badOranges: []`, `badGreyTexts: []`, `tabular-nums`, copy `es-ES` con tildes); documentado en `docs/design/PENPOT_MCP_PLAYBOOK.md` el gotcha de hidratación asíncrona de `component.instance()` en Penpot 2.15 MCP.
- **Por qué:** Cerrar el flujo de sustitución/cierre en Live Gym (`P0-05`) y el hub de perfil, ajustes y conexiones biométricas (`P0-06..07`) manteniendo 100 % consistencia iOS 26 Light Mode y contraste WCAG 2.1 AA.
- **Archivos afectados:** `docs/design/PENPOT_MCP_PLAYBOOK.md`, `docs/history/DESIGN_LOG.md`; Penpot (`02_Core_Tabs` → `Modal_LiveGym_Sustituir_y_Cierre`, `04_Onboarding_y_Sistema` → `Hub_Perfil_Ajustes`, `Detail_Conexiones_Salud`).
- **Pendientes:** Continuar secuencia `P0` (`P0-08` `Detail_Privacidad_Export_Borrar`, `P0-09` `System_Estados_Core`).

## [2026-12-02] — Construcción `P0-02`, `P0-03` y `P0-04`: Flujo de Ejercicios y Detalle (`02_Core_Tabs`)
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo secuencial (`1 execute_code` por board + QA PNG @2x `export_shape` tras cada uno) en fila gimnasio `y = 3700` junto a `Builder_Rutina_Gimnasio` (`x = 1320, 1760, 2200`, paso `440px`).
- **Cambios:**
  - **`Modal_Anadir_Ejercicio` (`P0-02`, `x: 1320, y: 3700`, SHEET `390×780`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instanciados maestros nativos `DF/Modal_Sheet_Header` (`Cancelar | Añadir ejercicio | + Crear`), `DF/Search_Bar_Pill` (`Idle`, placeholder bilingüe `Buscar ejercicio (ej. Press, Remo, Squat)…`), `DF/Filter_Chip_Row` (`Todos` activo `#1C1C1E`, `★ Favoritos`, `Equipo ▾`, `Pecho y Hombro`, `Espalda`) y `DF/Exercise_Picker_Row` en `RECIENTES` (`3` filas: `Press de banca con barra` `[SEL]`, `Remo con barra` `[SEL]`, `Sentadilla búlgara`) y `CATÁLOGO (96)` (`4` filas: `Aperturas en polea`, `Dominadas pronas` `[Fav]`, `Elevaciones laterales`, `Extensión tríceps en polea`).
    - Área táctil `44×44` para botón `(i)` (`Detail_Ejercicio`) en cada fila, miniaturas fuerza en `#E06500` sobre `#FFF2E6`/`#FFE4CC`, dock inferior con gradiente `#F2F2F7@0→100%` y CTA `Añadir 2 ejercicios` (`#0066DB`).
  - **`Modal_Crear_Ejercicio` (`P0-03`, `x: 1760, y: 3700`, SHEET `390×760`, `br: 32`, SIN `iOS_HomeIndicator`):**
    - Instanciado `DF/Modal_Sheet_Header` (`‹ Volver | Crear ejercicio | Guardar`), `Card_Identidad` (`Press máquina convergente` + `Peso y reps` `[ACTIVE #0066DB] | Peso corporal | Tiempo`), `Card_Grupo_Muscular` 2×2 (`Pecho y Hombro` `[ACTIVE #E06500/#FFFFFF]`, `Espalda`, `Pierna`, `Brazos y Core`), `Card_Equipamiento` 6 chips (`Máquina` activo `#1C1C1E`), `Card_Secundarios` (`Tríceps` `#FFF2E6/#B54708`, `Hombros`, `Core`, `Nota breve (opcional)`) + `MuscleMap_SVG` mini `96×104` (frontal+dorsal en `#E06500`/`#F5A665` derivado de `00_Assets` → `Asset_MuscleUpper`) y CTA `Guardar y añadir` (`#0066DB`).
  - **`Detail_Ejercicio` (`P0-04`, `x: 2200, y: 3700`, SCREEN `390×1020`, `br: 44`, `iOS_HomeIndicator` en `y = 1007`):**
    - StatusBar + NavBar (`‹ Volver | Ejercicio | ★ + •••`), hero `Press de banca con barra` + píldoras `Pecho y Hombro` (`#FFF2E6/#B54708`) y `Barra` (`#E5E5EA/#5A5A60`), control segmentado `Resumen | Historial | Guía`, tarjeta `Fuerza estimada (1RM)` (`30D | 90D | Todo` + `⤢`, `104,5 kg` `+3,1%` `#157A34`, curva `#E06500` alineada a eje Y derecho `90/100/105/110`), tarjeta `Récords personales` 2×2 (`Mayor peso 82,5 kg`, `Mejor 1RM 104,5 kg`, `Mejor serie 660 kg (82,5×8)`, `Mejor sesión 2.580 kg`), `Mejores marcas por reps` (`1 rep —`, `5 reps 87,5 kg`, `8 reps PR 82,5 kg`, `10 reps 77,5 kg`) y `Nota fijada` (`Pausa de 1 s en el pecho · Agarre a anchura media`).
  - **QA PNG @2x y Playbook:** auditados los 3 boards vía `export_shape` PNG @2x (`badGreys: []`, `badOranges: []`, `hiY: 1007` en `Detail_Ejercicio`, sin `iOS_HomeIndicator` en modales, tildes `es-ES` verificadas); documentados en `docs/design/PENPOT_MCP_PLAYBOOK.md` los 4 gotchas runtime de Penpot 2.15 MCP (`openPage` async, `switchVariant` async, `createText` fixed width y SES sin comentarios HTML en SVG).
- **Por qué:** Cerrar el flujo completo de búsqueda, creación y analítica de ejercicios (`P0-02..04`) conectado a `Builder_Rutina_Gimnasio` y `Tab_03b_Modo_Gimnasio_En_Vivo`, respetando WCAG 2.1 AA en fuerza (`#E06500`/`#B54708`).
- **Archivos afectados:** `docs/design/PENPOT_MCP_PLAYBOOK.md`, `docs/history/DESIGN_LOG.md`; Penpot (`02_Core_Tabs` → `Modal_Anadir_Ejercicio`, `Modal_Crear_Ejercicio`, `Detail_Ejercicio`).
- **Pendientes:** Continuar secuencia `P0` (`P0-05` `Modal_LiveGym_Sustituir_y_Cierre`, `P0-06` `Hub_Perfil_Ajustes`, `P0-07` `Detail_Conexiones_Salud`, `P0-08` `Detail_Privacidad_Export_Borrar`, `P0-09` `System_Estados_Core`).

## [2026-12-02] — Construcción `P0-01`: 4 Pantallas de Onboarding (`04_Onboarding_y_Sistema`)
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo secuencial (`1 execute_code` por board + QA PNG @2x `export_shape` por pantalla).
- **Cambios:**
  - **Nueva página Penpot `04_Onboarding_y_Sistema`** (`4` boards `390×844`, `br: 44`, `clipContent: true`, `hasBottomTabBar: false`, `iOS_HomeIndicator` en `y=831`, paso horizontal `x = 0, 440, 880, 1320`):
    1. **`Onboarding_01_Bienvenida` (`x: 0`):** `DF/Stepper_Onboarding_4` (`Step: 1`), Tri-Arco SSOT promovido a componente nativo `DF/Asset_FS_Hero_TriArc` en `00_Assets` e instanciado a `180×180` sobre aurora `#DCEBFF@40%→0%`, H1 `Tu salud y entreno, en un solo lugar`, tarjeta 3 pilares (`Descanso`, `Actividad`, `Nutrición`), CTA `Comenzar` (`#0066DB`) y enlace `Ya tengo cuenta`.
    2. **`Onboarding_02_Enfoque_Perfil` (`x: 440`):** `DF/Stepper_Onboarding_4` (`Step: 2`), `‹ Atrás`, H1 `¿Cuál es tu enfoque principal?`, 4 tarjetas `br: 20 h: 92` (`Salud general`, `Ganar músculo`, `Correr`, `Atleta híbrido` `[ACTIVE]` con borde `2px #0066DB` y `#EAF3FF@45%` + `✓`), nota `#6C6C72` y CTA `Continuar`.
    3. **`Onboarding_03_Datos_Ritmo` (`x: 880`):** `DF/Stepper_Onboarding_4` (`Step: 3`), H1 `Calibra tu punto de partida`, tarjeta `Datos básicos` (`1995`, `178 cm`, `73,4 kg` en `#0066DB` `tabular-nums`), tarjeta `Ritmo semanal` (`Días de running: 3` azul `#007AFF`, `Días de fuerza: 2` naranja WCAG `#E06500`), tarjeta `Objetivo nutricional` (3 píldoras `106×44`: `Perder grasa` `[ACTIVE]`, `Mantener`, `Ganar músculo`), CTA `Continuar` y enlace `Omitir por ahora`.
    4. **`Onboarding_04_Permisos_Salud` (`x: 1320`):** `DF/Stepper_Onboarding_4` (`Step: 4`), escudo privacidad `56×56` (`#E9F8EE/#157A34`), H1 `Conecta tus datos con privacidad`, tarjeta con 3 garantías + tip box `#EAF3FF` (`h: 56`) mitigación ventana 30D (`"Todos los datos"`), instancia maestra `DF/Integration_Status_Card` (`Pending` → `Apple Salud · Sin sincronizar todavía`), CTA `Conectar Apple Salud` y `Ahora no` (`#5A5A60`).
  - **QA visual PNG @2x y auditoría automatizada:** verificados los 4 boards vía `export_shape` PNG @2x (`overflows: []`, `badGreyTexts: []` — cero `#8E8E93` en texto, `badOrange: []` — cero `#F97316`, `hiY: 831`, instancias `component.instance()` válidas); ajustado tip box `h: 56` y padding derecho de garantías en Paso 4 y confirmada limpieza de `00_Assets` (`11` boards).
- **Por qué:** Completar el flujo de entrada `P0-01` de Fase 2 reutilizando los componentes maestros nativos y manteniendo 100 % homologación Apple-native iOS 26 Light Mode y contraste WCAG 2.1 AA.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`; Penpot (`04_Onboarding_y_Sistema` → `Onboarding_01..04`, `00_Assets` → `DF/Asset_FS_Hero_TriArc`).
- **Pendientes:** Continuar secuencia `P0` en Penpot (`P0-02` `Modal_Anadir_Ejercicio`, `P0-03` `Modal_Crear_Ejercicio`, `P0-04` `Detail_Ejercicio`, `P0-05` `Modal_LiveGym_Sustituir_y_Cierre`, `P0-06..09`).

## [2026-12-02] — Creación de los 10 Componentes Maestros Nativos Fase 2 (`00_Assets` → `Assets_10` y `Assets_11`)
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo secuencial (Penpot MCP 2.14/2.15 · tokens nativos `DailyFitness_iOS26_Light` · `VariantContainer` + Flex Layout).
- **Cambios:**
  - **`Assets_10_DF_Master_Components_Part1` (`1320×736`, `x:2520, y:3880`, componentes 1–5 · 22 variantes):**
    1. `DF/Search_Bar_Pill` (`358×44`, `radius.inner`): `State` = `Idle`, `Focus` (`1.5px #0066DB`), `Filled` (`×`).
    2. `DF/Filter_Chip_Row` (`auto×34`, `radius.pill`): `State` (`Off`/`On`) × `Domain` (`Neutral`/`Run`/`Gym`) × `Chevron` (`Off`/`On`) (6 variantes).
    3. `DF/Exercise_Picker_Row` (`358×60`, `pad:12_16`): `State` = `Normal`, `Selected` (`#EAF3FF` + `✓ #0066DB`), `Fav` (`★`).
    4. `DF/Settings_Grouped_Row` (`358×52`, `pad:0_16`): `Normal` (`Chevron`, `Value`, `Toggle`), `Pressed` (`#F5F5F9`), `Destructive` (`#D7261E`), `Disabled` (6 variantes).
    5. `DF/Stepper_Onboarding_4` (`358×4`, `gap:8`): `Step` = `1..4` (`#1C1C1E` / `#D1D1D6`).
  - **`Assets_11_DF_Master_Components_Part2` (`1320×1404`, `x:2520, y:4656`, componentes 6–10 · 14 variantes):**
    6. `DF/System_State_Card` (`358×auto`, `radius.card`): `Variant` = `Calibration` (`#EAF3FF`), `Empty` (`#FFFFFF`), `Error` (`#FDEBF0`), `Offline` (`#E5E5EA`).
    7. `DF/Scrub_Chart_Header` (`358×84`, `br:20`): `State` = `Idle` (`GlobalAvg`), `Scrubbing` (`LiveTabularNums`).
    8. `DF/Action_Sheet_iOS26` (`358×auto`, `radius.modal`): `State` = `LiquidGlass` (`#FFFFFF@90%`), `Destructive` (`#D7261E`); incluye acciones `primary`, `default`, `destructive`, `cancel`.
    9. `DF/Date_Time_Picker_Card` (`358×300`, `radius.card`): `Platform` = `iOS_InlineCal_TimePill`, `Android_M3_ModalTrigger`.
    10. `DF/Integration_Status_Card` (`358×auto`, `radius.card`): `Status` (`Connected` `#E9F8EE/#157A34`, `Pending` `#F5F5F9`, `Error` `#FDECEC/#C41C16`) × `Provider` (`AppleHealth`, `Garmin`, `HealthConnect`, `Calendar`).
  - **QA y verificación:** `component.instance()` verificado `true` en los 10 componentes (`strayRemoved: 0`), `variantError: null` en las 36 variantes, `overflow: []`, `overlaps: []`, contraste WCAG AA auditado (migración `#8E8E93` → `#6C6C72` en fechas secundarias del calendario iOS y corrección `growType: 'auto-height'` en subtítulo de `DF/Action_Sheet_iOS26` confirmada en PNG @2x `export_shape`).
  - **Playbook actualizado:** catálogo de los 10 componentes maestros Fase 2 añadido en `docs/design/PENPOT_MCP_PLAYBOOK.md`.
- **Por qué:** Habilitar instanciación rápida (`component.instance()` + `switchVariant()`) con bajo consumo de tokens y 100 % consistencia visual antes de construir las 24 pantallas Fase 2 (`P0`→`P2`).
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/design/PENPOT_MCP_PLAYBOOK.md`; Penpot (`00_Assets` → `Assets_10_DF_Master_Components_Part1`, `Assets_11_DF_Master_Components_Part2`).
- **Pendientes:** Construir secuencialmente las pantallas `P0` (`P0-01` `Onboarding_01..04`, `P0-02` `Modal_Anadir_Ejercicio`, `P0-03` `Modal_Crear_Ejercicio`, `P0-04` `Detail_Ejercicio`, etc.) instanciando estos 10 componentes maestros.

## [2026-12-02] — Registro SSOT Fase 2, Auditoría `02_Core_Tabs` (`24`), Calibración Tokens (`32`) y Limpieza Previa Penpot
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo (1 `execute_code` por board + QA visual PNG).
- **Cambios:**
  - **Registro SSOT Fase 2 (`docs/MASTER_INDEX.md`):** registrada `docs/design/Especificación AI-First Comprimida (Lossless).md` como SSOT activo de Fase 2 Diseño; sincronizados `docs/design/PENPOT_MCP_PLAYBOOK.md` y `assets/design-tokens/dailyfitness.light-apple.tokens.json`.
  - **Inventario real `02_Core_Tabs`:** verificado en Penpot `24` tableros reales (`others: 0`), sumando `33` pantallas móviles junto a los `9` de `01_DailyBriefing` (`47` tableros totales en archivo incluyendo `9` de `00_Assets` y `5` de `03_Propuestas_y_Planes`; `25` era errata de cabecera).
  - **Calibración `DailyFitness_iOS26_Light` (`32` tokens) y purga `#F97316`:**
    - Añadido `color.macro.fatInk` (`#9A6700`, `4,61:1` sobre `#FEF9E6`).
    - Etiquetados `color.text.tertiary` (`#8E8E93`) y `color.garmin.z1` (`#8E8E93`) como **exclusivo UI/iconos (NO texto)**; `color.macro.fat` (`#CA8A04`) restringido a barra/gráfica.
    - Purgado el único `#F97316` residual global detectado en `Builder_Rutina_Gimnasio` (`svg-rect` → `#E06500`; `0` ocurrencias restantes en las 4 páginas).
  - **Limpieza previa y QA PNG (`export_shape`):**
    - `Assets_09_Native_Master_Components`: eliminados los 6 grupos `Lbl_*` duplicados encimados, recreados 3 rótulos limpios (`DF/Run_Intervals_5x800`, `DF/Garmin_HR_Zones_Bar`, `DF/Modal_Sheet_Header`) y actualizado `Header_09` (`32 tokens`).
    - `Assets_04_Components_Cards` (`A4_RunVol`): sustituidas `S42–S47` por eje humano (`19 oct · 26 oct · 2 nov · 9 nov · 16 nov · Hoy`) y retirado el punto azul sobre `40 km`.
    - `Assets_06_Daily_Nutrition_Components`: confirmado `#E06500` (sin `#F97316`) y eliminada la nota de intra-entreno en `Estado A`.
    - `Detail_Calendario_Constancia`: verificado `Días activos` (`16 días` · `3,8 días/sem · Noviembre`, sin `›`) y `Sesiones: 18` limpio.
    - `DB_05c_Dia_Descanso`: verificado único CTA inferior `Ir a Resumen` (`358×52 #0066DB`).
- **Por qué:** Cerrar la puerta previa de calidad SSOT (`PRE_CODE_DESIGN_GATE` §5) antes de iniciar la construcción de los 24 nuevos boards Fase 2 (`P0`→`P2`) en Penpot.
- **Archivos afectados:** `docs/MASTER_INDEX.md`, `docs/design/PENPOT_MCP_PLAYBOOK.md`, `assets/design-tokens/dailyfitness.light-apple.tokens.json`, `docs/history/DESIGN_LOG.md`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Construir secuencialmente `P0` (`Onboarding_01..04`, `Modal_Anadir_Ejercicio`, `Modal_Crear_Ejercicio`, `Detail_Ejercicio`, etc.) y `P1` en Penpot según `Especificación AI-First Comprimida (Lossless).md`.

## [2026-12-02] — Limpieza de Datos Técnicos, Estandarización Global de Modales, Zonas Garmin y Protocolo Bajo Consumo de Tokens
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo (bajo consumo: 1 inspección JSON + 2 batches `execute_code` + QA selectivo 4 PNGs).
- **Cambios:**
  - **Limpieza total de textos técnicos y referencias:**
    - `Detail_Combustible_Entreno` (`390×844`): eliminados subtítulo de consenso (`ACSM/ISSN/GSSI`), todas las líneas `Referencia:`, recuadro `GUÍA AUTOMÁTICA POR DURACIÓN` y tarjeta `Reglas de aplicación`.
    - `Detail_VHR_Extenso` (`390×844`): eliminada tarjeta `¿Por qué priorizamos lecturas nocturnas?` y jerga técnica (`SWC` → `Dentro de tu rango`, `SDNN/RMSSD` → `Promedio nocturno`).
    - `Detail_Peso_Composicion` (`390×1072`): eliminada `Nota instrumental BIA (±3–5% vs DEXA)` y compactado `Historial reciente`.
    - `Tab_04_Nutricion` (`390×1302`): eliminada nota `Intra-entreno automático activado en sesiones ≥ 1h 30m` en `Combustible de entreno`.
  - **Estándar unificado de Modales Sheet iOS 26 (`br: 32`, fondo `#F2F2F7`, SIN `iOS_HomeIndicator`, grabber `36×5` en `y:10`, cabecera `y:26..60` + divisor `y:60`):** aplicado de forma idéntica a **`Modal_Registrar_Peso`**, **`Modal_Config_Meta_Nutricional`** y **`Modal_Grafica_Expandida`**.
  - **Zonas FC oficiales Garmin en `Modal_Grafica_Expandida`:** `Z2` Azul `#007AFF` | `Z3` Verde `#24A148` | `Z4` Naranja `#E06500` | `Z5` Rojo `#E02820` (alineado con banda `Z4 Umbral` naranja en la curva suavizada).
  - **`Builder_Rutina_Gimnasio`:** recalibradas las 4 píldoras (`Pecho y Hombro`, `Espalda`, `Pierna`, `Brazos y Core`) al píxel sobre `358px`, eliminado `+ Ejercicio propio` dejando un único botón centrado **`+ Añadir ejercicio`**, y eliminados identificadores de código (`barbell_total`, `per_dumbbell`).
  - **`Tab_03c_Entrenamiento_Progresion`:** eliminado el punto azul sobre la barra que alcanza `40 km` en `Volumen semanal de running`.
  - **Fixes puntuales + Regla de Bajo Consumo:** reconstruido `WeightDetail_Content` en `Detail_Peso_Composicion` (`390×1068`) fijando `Historial reciente` dentro de su tarjeta; normalizadas las 5 barras rojas `5×800 m` de `Detail_Entreno_Running_Previo` a altura/opacidad uniforme; guardado protocolo de bajo consumo + palancas Penpot 2.14/2.15 MCP en `.agents/rules/penpot-ai-feedback.md`.
  - **Penpot 2.14/2.15 Native Tokens & Master Components:** creado Token Set nativo activo **`DailyFitness_iOS26_Light`** (`31` tokens: superficies, texto, dominios WCAG AA, 5 zonas FC Garmin, radios y espaciado) y lámina **`Assets_09_Native_Master_Components`** en `00_Assets` con **6 Componentes Maestros Nativos** instanciables (`VHR_7D_Lollipop`, `HRV_4Zone_Bar`, `Vitals_Range_Rail`, `Run_Intervals_5x800`, `Garmin_HR_Zones_Bar`, `Modal_Sheet_Header`); creado `docs/design/PENPOT_MCP_PLAYBOOK.md` y registrado en `docs/MASTER_INDEX.md`.
  - **QA Visual PNG selectivo:** verificados `Detail_Combustible_Entreno`, `Modal_Grafica_Expandida`, `Builder_Rutina_Gimnasio`, `Modal_Registrar_Peso`, `Detail_Peso_Composicion`, `Detail_Entreno_Running_Previo` y `Assets_09_Native_Master_Components`.
  - **Exports a Drive (`exports/mobile-preview/`) + Prompt Maestro Fase 2:** actualizadas `7` capturas modificadas y añadidas `14` nuevas (`20`–`32` + `00_Assets_09`); creado `docs/design/GEMINI_MASTER_PROMPT_FASE_2.md` (registrado en `docs/MASTER_INDEX.md`) para lanzar auditoría externa de navegación, pantallas faltantes y roadmap de Fase 2 (prototipo).
- **Por qué:** Eliminar ruido académico/técnico para una experiencia de usuario limpia y directa, unificar el contenedor de todos los modales iOS 26, adoptar los colores de zonas Garmin estándar y reducir >65 % el consumo de tokens por ronda en Penpot.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`, `docs/design/PENPOT_MCP_PLAYBOOK.md`, `docs/design/GEMINI_MASTER_PROMPT_FASE_2.md`, `docs/MASTER_INDEX.md`, `.agents/rules/penpot-ai-feedback.md`, `exports/mobile-preview/*.png`; Penpot (`00_Assets`, `01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Ejecutar `GEMINI_MASTER_PROMPT_FASE_2.md` en Gemini (Deep Research) y traer el `.md` resultante para diseñar pantallas faltantes y arrancar Fase 2 (Prototipo).

## [2026-12-01] — Auditoría de Homologación Visual, VHR Unificada, Modal 1 Métrica Suavizada y Cero Overflows
- **Contexto:** `design/hito-0-penpot-assets` | Monohilo | Revisión integral de coherencia entre los 13 boards nuevos de `02_Core_Tabs` y el sistema predefinido (`01_DailyBriefing` + `02_Core_Tabs`).
- **Cambios:**
  - **Gráfica VHR 7D unificada (Apple Vitals sin curva conectora):** propagado el estilo limpio de cápsulas verticales de `Detail_VHR_Extenso` a **`DB_03_HRV`** (`01_DailyBriefing`) y **`Tab_02_Salud`** (`02_Core_Tabs`) manteniendo banda `Basal 62–76 ms` y outlier rojo.
  - **Barra VHR 4 Zonas oficial en `Detail_VHR_Extenso`:** sustituida la barra de 4 pastillas separadas (con zona azul errónea) por la barra continua Garmin 4 Zonas oficial de `DB_03_HRV` (`Rojo Bajo | Naranja | Verde 62–76 ms · Equilibrado | Naranja Desequil.` + aguja negra con halo blanco).
  - **Carril watchOS Vitals oficial en `Modal_Config_Meta_Nutricional`:** sustituida la barra de `Ritmo semanal` por el carril oficial de `DB_04_TrainingStatus` (`#EFEFF4` + cápsula pastel `#DCFCE7` + punto `#24A148` con halo blanco), corregido padding de píldora `Sostenible · Preserva músculo` y espaciado `<tspan>` en `VISTA PREVIA EN VIVO`.
  - **Rediseño `Modal_Grafica_Expandida` (pop-up independiente de 1 métrica):** sustituida la vista multi-gráfica sincronizada por modal dedicado a **Frecuencia cardíaca** (`Suavizada | Bruta`, curva Bezier suavizada, banda `Z4 Umbral`, scrubbing `KM 4,2 · 164 lpm`, KPIs `Media/Máx/Mín`, distribución por zonas continua y pie sin overflow).
  - **Homologación Color Coding `Series 5×800 m` (igual que `Tab_03_Entrenamiento_Plan`):** actualizadas las barras de intervalos a **Rojo `#E02820`** (calentamiento azul `#7DB8FF`, recuperaciones `#D1D1D6`, vuelta a la calma `#C7C7CC`) en **`Detail_Entreno_Running_Previo`**, **`Hub_Rutinas_y_Catalogo`** y **`Builder_Sesion_Running`**.
  - **Otras homologaciones y corrección de overflows de texto (0 desbordamientos):**
    - `Detail_FC_Reposo` (`390×1016`) y `Detail_VHR_Extenso`: textos explicativos envueltos en 2–3 líneas con margen interior limpio.
    - `Detail_Combustible_Entreno` (`390×1280`): eliminados 2 overflows horizontales, arreglados 5 espacios `<tspan>` y homologado color de **`Proteína (híbrido)`** a **Rojo `#C41E16`** (SSOT Nutrición).
    - `Summary_Gimnasio_PostSesion` (`390×1296`): clonado el mapa anatómico esculpido oficial `PlanMuscle` de `Tab_03_Entrenamiento_Plan`, corregida píldora superior `SESIÓN COMPLETADA · FUERZA` y espacios `<tspan>`.
    - `Tab_03_Entrenamiento_Plan` y `Builder_Rutina_Gimnasio`: separada colisión `48 min` vs `•••`, ampliadas píldoras `Carpeta: Torso / Pierna ▾` y `Pecho y Hombro`, y normalizada fuente sans-serif en todos los SVGs actualizados.
  - **QA Visual PNG:** verificadas `DB_03_HRV`, `Tab_02_Salud`, `Detail_VHR_Extenso`, `Detail_FC_Reposo`, `Modal_Config_Meta_Nutricional`, `Modal_Grafica_Expandida`, `Detail_Combustible_Entreno`, `Summary_Gimnasio_PostSesion`, `Detail_Entreno_Running_Previo`, `Hub_Rutinas_y_Catalogo` y `Builder_Sesion_Running`.
- **Por qué:** Unificar 100 % el lenguaje visual y clínico entre las pantallas nuevas y los instrumentos maestros ya aprobados, asegurar exploración individual fluida de gráficas suavizadas y eliminar todo recorte o desbordamiento de texto.
- **Archivos afectados:** `docs/history/DESIGN_LOG.md`; Penpot (`01_DailyBriefing`, `02_Core_Tabs`).
- **Pendientes:** Revisión del Director de Diseño sobre los ajustes aplicados o siguiente ronda / merge a `main` → Hito 1.

> Entradas anteriores al 2026-12-01: [`archive/DESIGN_LOG-2026-11.md`](archive/DESIGN_LOG-2026-11.md).
