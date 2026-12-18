# FRONTEND LOG — DailyFitness

> **Área:** `apps/web` (React 19, Vite, TypeScript estricto, Tailwind v4, cliente generado desde OpenAPI)  
> **Regla de mantenimiento:** Actualizar tras cada cambio significativo en pantallas, componentes, navegación o estado, y antes de cerrar un chat efímero.

---
## [2026-12-18] — Barrido mecánico de hex a tokens en `src/mobile` (F-010)
- Claude Code (worker), rama `chore/design-token-hex-sweep`: el informe contaba 320 hex que no son token; el recuento completo era 1074 literales (con valor de token 746 y sin él 328). Solo se tocó el subconjunto seguro: clases `bg|text|border|divide|ring|outline|from|via|to|fill|stroke-[#hex]` y atributos SVG `fill|stroke|stopColor="#hex"` cuyo valor es exactamente un token de `index.css` (583 sustituciones, 25 archivos) → 491 literales. Comprobado con las 28 capturas del recorrido principal a 390×844 con movimiento reducido: idénticas byte a byte antes y después.
- Quedan 134 hex con valor de token en props y datos de JavaScript (`color="#007AFF"` de los iconos, `fill:` de gráficos SVG como objetos) y 357 sin token (azules `#EAF3FF` y `#005EC4`, rojos `#E02820`, fondos suaves de aviso…), que exigen decidir tokens nuevos o aceptar un cambio visual. `designTokenLeaks.test.ts` fija el techo en 491 y prohíbe literales con valor de token.

## [2026-12-18] — Objetivos táctiles, contraste, textos completos y leyenda de Resumen (F-007, F-008, F-009, F-012)
- Claude Code (worker), rama `fix/touch-targets-contrast-truncation`: se midió de nuevo cada afirmación del probador visual. F-007 era cierto salvo en Resumen, Salud, Entreno y Nutrición (ya tenían áreas de pulsación `after:`; el script solo medía la caja del elemento). Nueva utilidad Tailwind `hit-area` en `index.css` (pseudoelemento centrado de `max(100%, 44px)`; el elemento debe estar posicionado) aplicada a ~45 controles; `min-h-11` donde el diseño lo admitía (Añadir serie, Avanzar semana, Ver evidencia, Omitir). Auditoría propia en 28 pantallas a 390×844: de ~300 controles bajo 44 px a 0.
- F-008: la tinta `fatInk` baja de luminosidad a `#8A5C00` (`tokens/dailyfitness.tokens.json`, `index.css`, doc 06 y playbook de Penpot; el archivo de Penpot sigue con `#9A6700`). En el ajuste de entrenamiento (solo lectura en la demo) los textos ya no se atenúan con `opacity-*` (los controles deshabilitados están exentos de WCAG 1.4.3, pero el gris doble `#6C6C72` + opacidad daba 2,6:1); las letras de día sin marcar pasan de `#8E8E93` a `#6C6C72`.
- F-009: `truncate` pasa a `line-clamp-2` en la duración del combustible (Nutrición), las cifras de la última carrera (Resumen), el subtítulo del objetivo (Entreno) y el subtítulo del veto del briefing. Los demás «desbordes» del informe eran textos `sr-only`. F-012: la tira de Resumen es la estructura ilustrativa de la sesión de hoy (no una tira semanal): `role="img"`, leyenda (Calentamiento, Series, Pausas y vuelta a la calma) y nota «Estructura ilustrativa de la sesión».
- Pruebas: `phone-a11y.spec.ts` ahora comprueba 44×44 (caja o `::after`) en Live Gym, hoja del plan, modal de meta, briefing con cajón de evidencia y los pasos del onboarding.
## [2026-12-18] — La trampa de foco no se salta los `<summary>` (auditoría de lógica web)
- Claude Code (worker, Opus), rama `fix/focus-trap-summary`: `FOCUSABLE_SELECTOR` de `useModalA11y` añade `details > summary`. Comprobado en Chromium que en el cajón de evidencia de la demo los `summary` quedan entre enlaces DOI (la lista de referencias va al final) y ya se alcanzaban; el fallo aparece cuando ninguna cita tiene enlace: el único botón era a la vez primer y último elemento y Tab nunca salía de él. Prueba nueva en `useModalA11y.test.tsx` (falla en `main`); `phone-a11y.spec.ts` sin cambios y en verde.

## [2026-12-18] — Fechas de carrera relativas en las e2e contra FastAPI (auditoría de lógica web)
- Claude Code (worker, Opus), rama `fix/e2e-relative-race-dates`: cierra el pendiente del 2026-12-17. `pickRaceDayFromToday` devuelve la etiqueta («18 abr 2027»); `phone-main-flow` (pasada híbrida), `training-and-gym` y `data-views` eligen hoy + 134 o + 141 días en lugar del 18 y el 25 abr 2027 y comprueban esa etiqueta en el resumen y en Entreno. No dependen del día de la semana. Suite completa en local contra FastAPI + Vite: 60 pasadas, 1 omitida.

## [2026-12-18] — Ningún mensaje interno de JavaScript llega a la pantalla (auditoría de lógica web)
- Claude Code (worker, Opus), rama `fix/raw-error-messages`: los `catch` de `MockStoreContext` (8) y `TrainingConfigOverlay` mostraban `error.message` de cualquier `Error`; un fallo del *mapper* (p. ej. `HRV_STATUS_META[estado desconocido].label`) acababa en la tarjeta de error en inglés. Nuevo `DataSourceError` como base de los siete `*ApiError` y `userFacingErrorMessage(error, fallback)`, que solo deja pasar su texto. Prueba nueva `ErrorMessages.test.tsx` (falla en `main`): estado de VFC desconocido vía `createApiDataSource`, `TypeError` directo y un `DashboardApiError` que conserva su texto. Pendiente para el propietario: no hay ningún *error boundary*, así que un fallo durante el render deja la página en blanco.

## [2026-12-18] — La fecha de carrera cuenta desde el «hoy» de la API (auditoría de lógica web)
- Claude Code (worker, Opus), rama `fix/race-date-today`: `RaceDateModal` tenía fijos el mínimo (5 dic 2026) y el máximo (dic 2028) y contaba las semanas desde `CANONICAL_MOCK_DATE_ISO`, mientras `apiDataSource` envía `today` con la fecha local y la API exige `today < race_date ≤ today + 730`. `PhoneDataSource.getTodayIso()` (API: fecha local; simulación: día canónico) llega por `useMockStore().todayIso` a `OnboardingFlow` y `TrainingConfigOverlay`; el calendario limita días y meses a ese rango, sustituye una fecha por defecto caducada por hoy + 134 días y cuenta semanas desde ese hoy (`calculateWeeksUntilRace` ya no tiene referencia por defecto). Nuevo `planWeeksUntilRace` (días // 7 + 1, como `periodize`) para el aviso de plazo corto. Pruebas: hostiles de `formatLocalIsoDate` con `TZ` (Madrid en los cambios de hora, fin de año, 29 feb 2028, Los Ángeles, Kiritimati), límites del calendario, umbral 48/49 días y el envío tras caducar la fecha por defecto; las pruebas de integración fijan `Date` al 5 dic. `phone-main-flow.spec.ts` elige la carrera corta a hoy + 40 días (`pickRaceDayFromToday`) en vez del 24 ene 2027 caducable; siguen fijos el 18 y el 25 abr 2027.

## [2026-12-18] — Deriva de documentación de la ronda 2 de QA y dato muerto con codificación rota (F-005, C-01) También se retira de las versiones antiguas del CHANGELOG la viñeta de F-006 que una edición automática había repetido bajo cada «Corregido».
- Claude Code (worker), rama `docs/run2-drift`: la tabla de plantillas de `03-DATABASE_SCHEMA_RLS.md` pasa de 10 a las 16 de `knowledge/query_templates.json` (con su disparador, comprobado en `query_synthesizer.py` y `training_plan.py`) y una prueba (`test_query_templates_doc.py`) falla si las claves o los dominios de la tabla y del JSON dejan de coincidir; los tres `display_label` de `dashboardFixtures.ts` (dato espejo de la API que ninguna pantalla muestra) recuperan sus tildes («Atleta Óptimo», «Fatiga / VHR Crítica», «Día Doble Sesión») igual que `seed_base.sql`; ADR-002 recibe una nota de actualización sobre Recharts (retirado en #248) sin reescribir la historia; el README usa las cifras de la CI de `main` (`ce2e030`: 2393 pruebas de la API, 23 omitidas, 5 fallos esperados; 316 de la web) en vez de las del 16 de diciembre. La línea del último despliegue (`b7e5bc3`) no se toca: la corregirá el próximo despliegue.

## [2026-12-18] — Un único «hoy» (sáb 5 dic) en la maqueta móvil y la API demo (F-006)
- Claude Code (worker), rama `fix/demo-date-consistency`: la ronda 2 de QA vio la maqueta con dos «hoy» (briefing y Entreno: vie 4 dic; Resumen, Salud y Nutrición: sáb 5 dic de la API demo) y otra puntuación Fitness en el briefing. Dirección elegida: la maqueta sigue a la API (el `as_of` 2026-12-05 está fijado en `seed_base.sql` y en los contratos, no se toca). `CANONICAL_MOCK_DATE_ISO` (`onboarding/dateUtils.ts`) es la única constante; `CANONICAL_MOCK_DATE`, `BRIEFING_DATE_LABEL`, el título de «Plan mensual», el historial de actividad, «Registrar peso», el resumen de gimnasio y la última actividad se derivan de ella (nuevo `formatLongDateNoYearEs`). En `scenarios.ts` el sábado pasa a ser el día de hoy en los cuatro perfiles con sesión: la sesión de hoy y su narrativa de veto/cambio se conservan, y el viernes pasa a ser la tirada larga ya hecha (`longRunDay` «V»; Elena sigue con descanso hoy y día libre el domingo); la puntuación Fitness de cada perfil usa las cifras de la API. La diapositiva de descanso solo muestra «Próxima sesión» si hay una planificada. Pruebas: nuevo `demoToday.test.ts` (as_of, un solo «hoy», etiquetas de día y Fitness frente a los *fixtures* de la API) y ajustes en 6 pruebas que daban por hecho que hoy era viernes; 60 pruebas E2E Playwright contra FastAPI + Vite reales en verde.

## [2026-12-18] — Aviso Art. 50: `RNF-05` alineado con el texto único de la maqueta (F-004)
- Claude Code (worker), rama `fix/mobile-ai-notice-wording`: la ronda 2 de QA reportó que la vista móvil no mostraba la variante «Propuesta generada con IA…» de `RNF-05`. Verificado: la unificación fue deliberada (#273, 2026-12-14; el aviso móvil es idéntico al `ai_disclaimer` de la API y al README) y `RNF-05` estaba obsoleto, así que se corrige el requisito en lugar de reintroducir dos textos. `copyConsistency.test.ts` comprueba además que README, `RNF-05` y `06-COMPONENT_SPECS` citan `MOBILE_AI_NOTICE` y que no reaparece la variante antigua; el *fixture* de `mockDataSource` usa la constante en vez de repetir la cadena. Sin cambios visibles en la UI.

## [2026-12-18] — Espacio antes de `%` unificado en los textos de la app

- Doce textos de `apps/web/src/mobile` escribían «91%» donde el resto de la app usa «91 %» (convención es-ES): `dashboardMapper` (eficiencia de sueño), `BriefingDataSlides` (eficiencia y fases de sueño), `SleepDetailView`, `WeightDetailView` (grasa y agua corporal), `HrvDetailView` (delta de VFC), `NutricionTab` (progreso del objetivo) y `ResumenTab` (pesos de descanso, nutrición y actividad); además `SaludTab` (grasa corporal), que no estaba en el informe. Se usa el espacio normal, igual que el resto de la app (no hay ningún espacio duro en el código).
- Sin ayudante `formatEsPercent`: son literales sueltos y el hallazgo de la triple `formatEsOneDecimal` es otro tema. Pruebas actualizadas: `DashboardTabsApi.test.tsx` y `phone-dashboard.spec.ts`.

## [2026-12-18] — Cajón de evidencia: «Detalles técnicos» con `chunk_id` y relevancia

- `EvidenceSheet.tsx`: cada cita lleva un `<details>` «Detalles técnicos», cerrado por defecto y accesible con teclado y lector de pantalla, con el `chunk_id` (monoespaciado, seleccionable) y «Relevancia 0,87» (similitud coseno en es-ES) más una línea que la explica. La lectura normal sigue sin jerga de RRF. Hallazgo F-002 de la ronda de QA nocturna (RF-10 / CU-04).
- `EvidenceSheet.test.tsx`: la prueba que ocultaba la jerga ahora comprueba además el apartado plegado, los valores y que «RRF» no aparece. README y `docs/core/02` alineados con lo que se ve.

## [2026-12-17] — Prueba e2e del flujo principal independiente del día de la semana

- `phone-main-flow.spec.ts`: la prueba de incorporación se ejecuta dos veces («día de sesión» y «día de descanso»). El servidor construye el plan con la fecha real del navegador (admite ±1 día), así que en un día de descanso la tarjeta del día 1 muestra «Ver briefing» y no «Empezar sesión». Cada variante fuerza el caso con las respuestas del paso 4 (hoy es el día de tirada larga u hoy no está entre los días disponibles) y comprueba lo que debe verse: «Empezar sesión» abre la pre-sesión de running; «Ver briefing» abre el briefing.
- Auditoría del resto de `e2e/` y de vitest: sin más suposiciones de día de la semana (los specs con reloj fijo usan `fixtures.ts`; vitest repetido con `VITEST_FAKE_NOW` en domingo, lunes y miércoles). Pendiente conocido: las fechas de carrera fijas (24 ene, 18 y 25 abr 2027) caducan frente a la fecha real del servidor.

## [2026-12-16] — README rehecho para quien revisa el proyecto

- Cabecera con el bloque «Para quien revisa el proyecto» (qué es, demo, dónde está la prueba, uso de IA, límites) antes de la portada; índice compacto antes de «Pruébala en un minuto»; «Cómo se construyó» sube tras la demo; resumen en inglés con una viñeta sobre el uso de IA.
- El material largo (flujo de una petición, grafo y *flags*, RAG, modelo de datos y RLS, canal de CI, tablas de `eval-rag`, arranque local y pruebas completas) pasa tal cual a `docs/core/14-DETALLE-TECNICO.md`, con un enlace de una línea en el README. «Sin verificar» y «Limitaciones conocidas» siguen en el README sin cambios.
- Se corrige una afirmación: no todas las PR cierran un *issue* (0 de las últimas 60 fusionadas), así que «cada cambio va de *issue* a PR» pasa a «el trabajo se planifica en *issues*», con `CU-10` como ejemplo completo. Solo documentación.

## [2026-12-16] — Preparación de `v0.6.1`: capturas y demo al día

- `movil-portada.webp` (Resumen, Resumen deslizado a la vista previa de gimnasio, Entreno con las dos tarjetas y Nutrición) y la demo (`demo-movil.webp` y `.mp4`, ~64 s, más las imágenes fijas) se volvieron a tomar con datos inventados; `record-demo.spec.ts` añade el deslizamiento de la tarjeta «Entrenamiento» del Resumen y el desplazamiento a las dos tarjetas de Entreno. Versión única `0.6.1` y `CHANGELOG` `[0.6.1]`.


## [2026-12-16] — Resumen: tarjeta «Entrenamiento» como pager

- `ResumenTab.tsx`: la tarjeta deja de ser un único `<button>`; reutiliza `SessionsPager` (nuevas props `label` y `testId`) con la diapositiva de running (misma acción que antes) y una vista previa de gimnasio (`GymPreviewSlide`, abre `live_gym` con `returnTo: "resumen"`). `resolveTrainingSlides` decide las diapositivas (solo fuerza → solo gimnasio; una sesión → sin puntos). La página seleccionada vive en el store (`resumenTrainingPage`, acción `SET_RESUMEN_TRAINING_PAGE`) y se reinicia al cambiar de escenario.
- Pruebas: `ResumenTrainingPager.test.tsx`, `resolveTrainingSlides` y `phone-resumen-pager.spec.ts`.

## [2026-12-15] — Guía de la demo: cambio de rutina tras el pager

- El paso 3 de la guía de pruebas de la demo (`scenarios.ts`) ya no manda a «Elegir otra rutina» en Entreno a secas: indica deslizar a la sesión de gimnasio, pulsar «···» y elegir la rutina.

## [2026-12-14] — Documentación e imágenes tras el pager de Entreno

- `movil-portada.webp` y la demo (`demo-movil.webp` y `.mp4`, ~60 s) se regrabaron con la pantalla Entreno como pager (puntos visibles y deslizamiento a la tarjeta de gimnasio); `record-demo.spec.ts` añade ese tramo y usa `exact: true` en «Briefing de hoy». README, `04-UI_UX_GUIDELINES.md` y `08-GRABAR_LA_DEMO.md` describen el pager; `CHANGELOG.md` pasa el pager y las correcciones #292, #294, #297 y #298 a `[0.6.0]`.

## [2026-12-14] — Entreno: «Sesiones de hoy» es un pager con puntos

- Con running y gimnasio el mismo día, las dos tarjetas se deslizan en horizontal (scroll-snap, arrastre con ratón, flechas, puntos de 44 × 44 px); la segunda es una vista breve del gimnasio (rutina, músculos, primer ejercicio, «Empezar entrenamiento»). Con una sola sesión, sin puntos. La tarjeta abre el detalle de la rutina (`RoutinesCatalogDetail` con `routineDetailId`) y «...» abre «Elegir otra rutina». La tarjeta activa se conserva al volver (`entrenoSessionPage` en el store). Tests: `SessionsPager.test.tsx`, `e2e/phone-sessions-pager.spec.ts`.

## [2026-12-14] — «Empezar sesión» del Día 1 abre la sesión de hoy

- La tarjeta de calibración del Día 1 abría el briefing; ahora abre el gimnasio en vivo o la sesión de running previa según el plan de hoy (vuelve a Resumen). En descanso o sesión perdida el botón pasa a «Ver briefing». Regla compartida en `resolveStartSessionTarget`.

## [2026-12-14] — Un solo sistema de captura de la demo

- README embebe `docs/assets/demo/demo-movil.webp` (~60 s); nueva guía `docs/frontend/08-GRABAR_LA_DEMO.md` con comandos y guion de voz actualizado; eliminados el guion de captura y el GIF anteriores.

## [2026-12-14] — Captura de la demo móvil: vídeo, WebP y stills reproducibles

- `e2e/record-demo.spec.ts` (solo con `RECORD_DEMO=1`, CI lo omite) graba 390×844 el escenario Carlos (demo-optimo), el Evidence Drawer y la sesión no realizada de Elena, con movimiento reducido para que dos grabaciones den el mismo flujo; `scripts/encode-demo.mjs` genera `docs/assets/demo/` (WebP animado, MP4 y 3 stills) y `src/demoAssets.test.ts` vigila el presupuesto de tamaño. Solo datos demo inventados.
## [2026-12-14] — Revisión de textos es-ES del móvil: aviso de IA único, porcentajes con espacio

- Aviso del Art. 50 unificado en `MOBILE_AI_NOTICE` (idéntico al `ai_disclaimer` de la API); porcentajes con espacio (`30 %`), `a` en lugar de `@` en ritmos, y dos frases sin matiz médico reescritas. Test `copyConsistency.test.ts`.
## [2026-12-14] — Estados de error del móvil demostrados con tests

- Un 429 de cualquier llamada de `apiDataSource` muestra el aviso de límite de peticiones con el tiempo de espera de `Retry-After`; sin cabecera, un aviso genérico. El resto de estados (red caída, 500, 422, 404) conservan su mensaje honesto, sin plan ni cifras inventadas.
- Todos los botones "Reintentar" miden al menos 44 px de alto.
- Tests: `ApiFailureStates.test.tsx` (7 llamadas × 429/500/red, 404, historial vacío) y `e2e/phone-error-states.spec.ts` (API caída y 429 en onboarding, red caída y 429 en dashboard, carga lenta con esqueleto `role="status"` y marco sin saltos, axe limpio).

## [2026-12-14] — Rendimiento del móvil: pantallas con carga diferida y presupuesto de tamaño en CI

- Todas las pantallas salvo Resumen (pestañas, detalles, briefing, onboarding, perfil) se cargan con `React.lazy`: el bundle de entrada baja de 954 kB (225 kB gzip) a 462 kB (129 kB gzip); Lighthouse móvil sube a Rendimiento 100 / Accesibilidad 100 (LCP 2,3 s → 0,8 s).
- `pnpm size` (`scripts/check-bundle-size.mjs`) falla si el chunk de entrada, un chunk perezoso, el total JS o el CSS superan el presupuesto gzip; corre en el job `web`.
- Tests unitarios: `src/test/setup.ts` resuelve los `lazy` de forma anticipada para que las aserciones síncronas sigan valiendo. Sin dependencias sin usar; tipografía del sistema, nada que precargar.

## [2026-12-14] — Accesibilidad del móvil: axe sin críticos, teclado en hojas y objetivos táctiles de 44 px

- Contraste de chips/avatares corregido sin tocar los tokens (fondo sólido en el selector de escenarios, tinte 8 %); nombres accesibles que contienen el texto visible; `<main>` y paneles etiquetados.
- Hook `useModalA11y`: foco atrapado, Escape cierra solo el modal superior y el foco vuelve al origen en todas las hojas y modales; `prefers-reduced-motion` anula transiciones y animaciones; controles de 44 px mínimo.
- Spec `e2e/phone-a11y.spec.ts` (axe serious/critical = 0, teclado, movimiento reducido, objetivos táctiles) corre en el job `compose`.

## [2026-12-14] — Gráficos del móvil: eje de últimos 7 días terminado en hoy y datos fieles a la API (G9c)

- Helper único `lastNDays(hoy, n)` (`mobile/data/chartDateAxis.ts`, zona Europe/Madrid, `as_of` de la API como «hoy») usado en Sueño, VHR, FC en reposo, Peso, Nutrición y Constancia semanal; hoy es siempre la columna derecha.
- Series de Salud/Nutrición mapeadas día a día desde `GET /users/{id}/dashboard`; lo que la API no ofrece (hipnograma, peso, composición) lleva la etiqueta «ilustrativo».
- Corregida la desalineación VHR / «Hoy» / etiquetas de día (Sofía y resto de perfiles) con columnas de rejilla iguales; tests de regresión y de fidelidad por gráfico en 2+ perfiles.

---

## [2026-12-14] — Pulido del anillo de Resumen y Daily Briefing sin scroll (`G9b`)
- Gemini / Antigravity (worker G9b), rama `feat/phone-resumen-briefing-polish`: elimina las etiquetas de estado («Óptimo», «Fatiga crítica», etc.) del interior del anillo de puntuación física en `ResumenTab` (`FitnessRingCard`) y centra exclusivamente el número mediante cuadrícula simétrica (`grid place-items-center`, sin *tracking* que desplace el glifo), conservando el estado accesible en el `aria-label` del anillo y en una insignia con color de los 32 tokens W3C junto al título «Estado físico». Refluye tipografía, márgenes, alturas de gráficos y tokens en todo `apps/web/src/mobile/briefing/` y separa la recomendación del Coach y el acceso a `EvidenceSheet` en su propia diapositiva `db04b` («Por qué este enfoque hoy») para que todas las diapositivas de los 4 escenarios demo (`optimo`, `fatiga`, `doble`, `inicio`) quepan con cero scroll interno (`scrollHeight <= clientHeight`) en `1440×900`, `1280×640`, `1024×600`, `768×1024`, `390×844` y `320×568`. Añade verificación de centrado por *bounding box* en varias fuentes/tamaños y de cero scroll en `apps/web/e2e/phone-main-flow.spec.ts` y actualiza las pruebas unitarias y E2E.

## [2026-12-14] — Carcasa móvil adaptable, escalado uniforme, contención de modales y cajón móvil (#250)
- Gemini / Antigravity (worker G9a), rama `feat/phone-shell-responsive` (Closes #250): añade `apps/web/src/mobile/shellLayout.ts` y refactoriza `ShowcaseShell.tsx`, `PhoneFrame.tsx`, `index.css` e `index.html` (`viewport-fit=cover`) para fijar la proporción `390×844` mediante escalado CSS uniforme con `ResizeObserver` en escritorio (`>= 1024 px`, 3 columnas) y tableta (`481–1023 px`, 2 columnas), manteniendo el teléfono centrado, maximizado y visible sin desplazamiento vertical externo entre `600` y `1200 px` de alto. En móvil (`<= 480 px` o dispositivo táctil sin *hover*) pasa a modo nativo a pantalla completa sin bisel con relleno *safe-area* y traslada el selector de escenarios, la guía de perfil activo y «Reiniciar sesión» detrás de un botón icono clásico de menú hamburguesa (`aria-label="Menú"`, sin texto ni `<select>`) que abre un cajón accesible con trampa de foco y cierre con `Escape`. Convierte la pantalla (`phone-screen`) en bloque contenedor (`relative`, `overflow-hidden`, `contain: layout paint`), elimina `position: fixed` en `NutritionGoalModal` y `WeightLogModal`, añade `overscroll-behavior: contain` en todos los contenedores desplazables internos y bloqueo de desplazamiento en `body`, y retira `backdrop-blur-[1px]` de los fondos modales (evitando artefactos de espejo bajo escala CSS en Chromium), respetando los 32 tokens W3C sin colores en bruto ni texto libre (`RF-05`). Cobertura Vitest en `shellLayout.test.ts` y `ShowcaseShell.test.tsx`, E2E Playwright por clase de *breakpoint* (escritorio, tableta y móvil) en `apps/web/e2e/phone-shell-responsive.spec.ts` y verificación visual en `1440×900`, `1280×640`, `1024×600`, `768×1024`, `390×844` y `320×568`.

## [2026-12-14] — Historial semanal real en el avance de semana del móvil (`CU-08`)
- Claude (worker Q5), rama `feat/mobile-weekly-history` (Closes #234): `mapApiDashboardToView` expone `weeklyHistory` (`Dashboard.weekly_history`, tipos generados) y la hoja del plan mensual lista «Semanas anteriores» (hechas / perdidas / UA). En modo conectado, `apiDataSource.advanceWeeklyPlan` usa la carga real de esas semanas como `weekly_load_au`; el modo mock mantiene los fixtures. Vitest ampliado; sin cambios de selectores E2E (E2E no ejecutado en local: sin Docker).

## [2026-12-14] — Pulido de plan semanal, vista de 30 días y barra proporcional en `Entreno` (Closes #252)
- Gemini / Antigravity (worker G9d), rama `feat/phone-entreno-plan-polish`: extrae el componente único de celda `PlanDayCell` y la barra interactiva `PlanWeekBar` (`apps/web/src/mobile/tabs/planCalendar.ts` y `PlanCalendarCells.tsx`), reutilizados tanto en la barra semanal de `EntrenoTab` como en la nueva cuadrícula de 30 días de `MonthlyPlanSheet`. Los días no realizados (`status === "missed"`) conservan su estado en datos para `CU-05`/`CU-08`/`CU-10` pero se representan con el mismo lenguaje neutro de descanso (sin aspa ni punto de alerta, leyenda y `aria-label` neutros). Arrastrar hacia abajo la barra semanal (puntero y táctil, con respaldo para `prefers-reduced-motion`) o pulsar el tirador accesible por teclado abre la vista de 30 días con «Hoy» marcado y bloques legibles. Introduce `workoutStructure.ts` y `WorkoutStructureBar.tsx` para sustituir la barra decorativa en `EntrenoTab` y `RunningPreSessionDetail` por segmentos proporcionales que suman el `100 %` exacto según los bloques y zonas reales (tokens W3C de Garmin `Z1`–`Z5` y fuerza) en rodaje suave, intervalos, tirada larga y gimnasio/híbrido. Verificación visual Playwright en 6 resoluciones (`1440×900` a `320×568`), pruebas Vitest en `EntrenoPlanPolish.test.tsx` y `EntrenoDetails.test.tsx`, y 22/22 pruebas E2E en verde.

## [2026-12-14] — Retirada de la vista heredada: documentación (#228)
- Claude (worker Q4), rama `docs/legacy-retirement-cleanup`: el README pasa a una sola vista (maqueta móvil), sin enlaces a `/?legacy=1`, capturas de escritorio ni Recharts/OpenStreetMap; actualiza `RF-06` (superado), el test vinculado de `CU-04`, el aviso Art. 50, `06-COMPONENT_SPECS`, `ADR-011` (seguimiento), la auditoría de despliegue y los apuntes de aprendizaje. Se borran `calendario.webp`, `carrera.webp` y `coach-evidencia.webp`. El historial de ADR y `docs/core/legacy` (arquitectura Expo) se mantienen.

## [2026-12-14] — Retirada de la vista heredada: dependencias y CSP (#228)
- Claude (worker Q4), rama `chore/legacy-prune-deps`: elimina `recharts` (la maqueta móvil usa SVG propio), regenera `pnpm-lock.yaml` y quita `https://tile.openstreetmap.org` de `img-src` en `vercel.json` (ya nada carga teselas); la prueba de cabeceras exige ahora `img-src` solo con `self`, `data:` y `blob:`.

## [2026-12-14] — Retirada de la vista heredada: módulos de escritorio eliminados (#228)
- Claude (worker Q4), rama `chore/legacy-remove-features`: borra `features/*`, `components/`, `hooks/` y sus pruebas (incluidos el modal BYOK y los módulos de perfil personal, ya archivados en privado fuera del repositorio). Unen los pasos 3 y 5 del plan porque el perfil depende del resto. La maqueta móvil no importaba nada de ellos.

## [2026-12-14] — Retirada de la vista heredada: `App` solo monta la maqueta móvil (#228)
- Claude (worker Q4), rama `chore/legacy-unplug-app`: `App.tsx` queda en `<ShowcaseShell />`; se elimina `LegacyDesktopApp`, `isLegacyDesktopRoute` y sus pruebas (`/?legacy=1` ya no existe). Los módulos huérfanos se borran en los PR siguientes.

## [2026-12-14] — Retirada de la vista de escritorio heredada: E2E (#228)
- Claude (worker Q4), rama `chore/legacy-e2e-cleanup`: elimina `cu05-reactive-rest.spec.ts` (ya portado a `phone-reactive-rest.spec.ts`) y la prueba de alcanzabilidad de `/?legacy=1`. Primer paso de la retirada; el archivo privado queda fuera del repositorio.

## [2026-12-14] — Captura reproducible de la demo móvil (90 s)
- Claude (worker P8), rama `docs/demo-capture`: añade `tools/demo-capture/` (guion Playwright con ritmo pausado en viewport iPhone, comandos y guion de voz en español) y el GIF `docs/assets/demo-movil.gif` en el README. Sin cambios en el código de la app; datos Demo inventados.

## [2026-12-13] — Descanso reactivo y restauración de sesión en el móvil (`CU-05`, `RF-11`)
- Gemini / Antigravity (worker G8b), rama `feat/mobile-reactive-rest` (Closes #206): conecta «Posponer / Descanso» y «Restaurar sesión» en la maqueta móvil al *endpoint stateless* `POST /api/v1/nutrition/recalculate` mediante `PhoneDataSource.recalculateNutrition` (`apiDataSource.ts`, `mockDataSource.ts` y `nutritionRecalculationMapper.ts`, reutilizando exclusivamente tipos generados de `api/client.ts` y el mapeo `SCENARIO_DEMO_USER_ID` según `ADR-011`/D4). Añade el estado `isRestMode` en memoria del navegador en `MockStoreContext` (sin escritura en BD para perfiles demo), la vista `ReactiveRestSlide` en `BriefingFlow` (para `hybrid_optimal` y `moderate_change`) y la sincronización en `BriefingNutritionSlide`, `ResumenTab`, `NutricionTab` y `EntrenoTab` (etiqueta «Día de descanso total», kcal/macros recalculados, `Entreno +0`, retirada del bloque de combustible de entreno y estado de error honesto en español con «Reintentar»). Cobertura Vitest de estados pospuesto, restaurado y error/reintento en `BriefingFlow.test.tsx` y `PhoneDataSource.test.tsx` más E2E Playwright portado a `/` en `apps/web/e2e/phone-reactive-rest.spec.ts` (`demo-optimo`, `demo-doble` y error 503 con reintento) conservando `cu05-reactive-rest.spec.ts` en verde.

## [2026-12-13] — Lectura real del dashboard de la API en pestañas Demo (`CU-01`, `RF-01`)
- Gemini / Antigravity (worker G8c), rama `feat/mobile-dashboard-api` (Closes #209): conecta las pestañas `Resumen`, `Salud` y `Nutrición` y sus vistas de detalle (`ConsistencyCalendarDetail`, `SleepDetailView`, `HrvDetailView`, `RestingHrDetailView`, `FuelingDetailView`, `WeightDetailView`) al *endpoint* real `GET /api/v1/users/{id}/dashboard` para los 4 escenarios Demo (`demo-optimo`, `demo-fatiga`, `demo-doble`, `demo-inicio`) a través de `PhoneDataSource.getDashboard` (`apiDataSource` con cliente generado `getDashboard` y `mockDataSource` con *fixtures* tipados en `dashboardFixtures.ts`). Introduce el mapeador determinista `dashboardMapper.ts` con proveniencia explícita en tipos (`SourcedValue<T, "api">` frente a `SourcedValue<T, "illustrative">` para campos ausentes en la respuesta del dashboard sin inventar cifras). Añade tarjetas de carga y error honesto en español (`DashboardErrorCard` con `role="alert"` y botón «Reintentar») que nunca muestran cifras simuladas ante fallos de API, sin escrituras en base de datos ni almacenamiento del navegador (`RF-02`, `ADR-011`). Cobertura Vitest en `dashboardMapper.test.ts`, `DashboardTabsApi.test.tsx`, `PhoneDataSource.test.tsx` y E2E Playwright contra FastAPI real en `apps/web/e2e/phone-dashboard.spec.ts`, `data-views.spec.ts` y `navigation-and-demo.spec.ts`.

## [2026-12-13] — Hoja «Evidencia utilizada» y recomendación del Coach desde la API en el briefing móvil (`CU-04`, `RF-10`)
- Gemini / Antigravity (worker G8a), rama `feat/mobile-evidence-drawer` (Closes #205): mueve `evidencePlainText.ts` de `components/` a `mobile/briefing/evidencePlainText.ts` (apuntando el *import* legado a la nueva ruta para evitar duplicados) y añade `PhoneDataSource.getPrescription` (`apiDataSource` sobre el cliente generado `getPrescription` en `GET /api/v1/users/{user_id}/prescription` + `mockDataSource` con *fixtures* tipados de `DailyPrescription` y `prescriptionMapper.ts` con resolución de perfiles demo `demo-optimo`/`demo-fatiga`/`demo-doble`/`demo-inicio`, enlaces seguros `HTTPS` a DOI/PubMed y deduplicación de referencias). Conecta `MockStoreContext` y `BriefingFlow` para mostrar `CoachRecommendationCard` en la diapositiva de decisión (`DB_05`) con el motivo del Coach desde la API y el botón **«Ver evidencia utilizada»**, que abre la nueva hoja inferior `EvidenceSheet` (borrador 390 px al estilo de las hojas del teléfono, sin tablero móvil previo en Penpot): fragmentos citados con título, extracto en español llano, enlaces DOI/PubMed, glosario «Qué significa cada término», referencias bibliográficas deduplicadas, puntuación `RRF` oculta en la vista principal, aviso Art. 50 y cero emojis ni texto libre (`RF-05`). Ante caída de la API muestra error honesto en español con **«Reintentar»** sin inventar evidencia y respetando la regla demo (nada se persiste). Cobertura Vitest en `EvidenceSheet.test.tsx`, `PhoneDataSource.test.tsx`, `BriefingFlow.test.tsx` y `MissedSessionSlide.test.tsx` (225/225 en verde) y E2E Playwright ampliado en `apps/web/e2e/phone-main-flow.spec.ts` verificado contra FastAPI + Vite reales (20/20 en verde).

## [2026-12-13] — Resumen de actividad alternativa (`CU-09`), configuración de entrenamiento en solo lectura demo (`CU-11`) y `State_01` (`CU-07`)
- Gemini / Antigravity (worker G3), rama `feat/mobile-config-alternative` (Refs #161, #163): añade la línea de resumen en la confirmación de `AlternativeActivityModal` (`Modal_Registrar_Alternativa`: selector cerrado de distancia en pasos de `0,5 km` para carrera y resumen «Carrera · 40 min · 7,5 km · Esfuerzo Exigente») sobre la conexión a `POST /api/v1/daily/decision` (#193). Actualiza `TrainingConfigOverlay` (`Detail_Config_Entrenamiento`) con opciones cerradas para los 6 campos editables de `CU-11` (`focus`, `goal`, `race_date`, `available_days`, `long_run_day`, `gym`), modo solo lectura estricto para perfiles demo (bloqueado en UI y en el reductor) y confirmación (`Guardar`) conectada de forma asíncrona a `PhoneDataSource.previewColdStartPlan` (`POST /api/v1/plans/preview`). Alinea `State_01_Calibracion_Dia1` (`DayOneCalibrationCard` + cabecera «Día 1» en `ResumenTab`) con el tablero aprobado de Penpot desde los datos tipados del escenario conservando `planFlags` de la API (sin «mesociclo», cero texto libre y cero emojis). Cobertura Vitest en `AlternativeActivityModal.test.tsx`, `ProfileConfig.test.tsx` y `State01Calibration.test.tsx`.

## [2026-12-13] — Suite E2E Playwright del flujo móvil conectado completo (`CU-06`–`CU-10`)
- Gemini / Antigravity (worker G6), rama `test/e2e-phone-main-flow` (Closes #198): añade la especificación `apps/web/e2e/phone-main-flow.spec.ts` ejecutada contra la pila real FastAPI + Vite (incluida automáticamente sin coste extra en el *job* `compose` de CI vía `pnpm --filter web test:e2e`). Cubre el recorrido completo del móvil conectado con textos reales en español y selectores estables (`roles` y `data-testid`): alta inicial (`Running` con fecha de carrera en «Plazo corto» y `Híbrido` sin plazo corto: objetivo, fecha, días activos, tirada larga, gimnasio, nivel y volumen) -> vista previa del plan de 4 semanas (`POST /api/v1/plans/preview`, 7 días detallados, bloques y cero menciones a «mesociclo») -> «Avanzar semana» (`POST /api/v1/plans/advance` con chips de motivos reales) -> sesión no realizada (`Elena` / `demo-inicio` vía `POST /api/v1/plans/replace-missed` en variantes recolocada y descartada) -> decisión diaria con veto de seguridad (`Sofía` vía `POST /api/v1/daily/decision`: aceptar con veto, rechazar con alternativa ajustando duración y esfuerzo y marca «Hecho contra la recomendación» con `stored_plan_changed = false`) -> caída de API 503 en `plans/preview` con error honesto en español sin inventar plan y recuperación con «Reintentar». Verificado contra FastAPI real (20/20 E2E en verde y `--repeat-each=2` 8/8 en verde) más DoD completo (`biome check`, `tsc --noEmit`, 211 pruebas Vitest y `vite build`).

## [2026-12-13] — Conexión de sesión no realizada (`CU-10`) y decisión diaria (`CU-09`) con la API en el briefing móvil
- Gemini / Antigravity (worker G5a), rama `feat/mobile-missed-decision-api` (Refs #161, #162): conecta `MissedSessionSlide` (`DB_05f` y `DB_05f_Descartada`) al *endpoint stateless* `POST /api/v1/plans/replace-missed` (`replaceMissedRun`) y el flujo de aceptar/rechazar + `AlternativeActivityModal` al *endpoint* `POST /api/v1/daily/decision` (`decideDaily`) mediante `PhoneDataSource.replaceMissedSession` y `PhoneDataSource.decideDaily` en `apps/web/src/mobile/data/` (`apiDataSource.ts`, `mockDataSource.ts`, `missedSessionMapper.ts` y `dailyDecisionMapper.ts`), reutilizando exclusivamente los tipos generados de `apps/web/src/api/client.ts`. Actualiza el escenario `missed_session` en `scenarios.ts` al perfil `demo-inicio` (principiante 5K sin fecha fija, días `M, J, S, D`) y añade *fixtures* tipados de petición por escenario. Mapea los cuatro motivos de descarte (`volume_cap`, `hard_spacing`, `safety_veto`, `no_free_slot`) a textos claros en español, guarda en memoria del navegador el registro cerrado (actividad, duración `0–120` en pasos de 5 min con tope que impide `130 min` en la UI, esfuerzo y marca «Hecho contra la recomendación» / «Ajustado por seguridad» desde la API sin alterar nunca el plan guardado, `stored_plan_changed = false`), y muestra estados de error honestos en español (`role="alert"`) con botón «Reintentar» sin inventar reajustes ni decisiones ante fallos HTTP/red. Cobertura Vitest completa en `MissedSessionSlide.test.tsx`, `AlternativeActivityModal.test.tsx`, `BriefingFlow.test.tsx`, `PhoneDataSource.test.tsx` y `ShowcaseShell.test.tsx` más E2E Playwright contra FastAPI real en `apps/web/e2e/training-and-gym.spec.ts` y `navigation-and-demo.spec.ts` (10/10 en verde).

## [2026-12-13] — Conexión del avance semanal del plan (`CU-08`) con `POST /api/v1/plans/advance`
- Gemini / Antigravity (worker G5b), rama `feat/mobile-weekly-advance-api` (Refs #160): añade la acción «Avanzar semana» en `MonthlyPlanSheet` (`Tab_03d_Plan_Mensual`) conectada mediante `PhoneDataSource.advanceWeeklyPlan` y `apiDataSource` al cliente generado `advancePlan` (`POST /api/v1/plans/advance`, *stateless* según `ADR-011`/`ADR-012`). Introduce `planAdvanceMapper.ts` con *fixtures* tipados en web de `weekly_load_au` (hasta 12 semanas por escenario sin tocar el *seed* Demo), envío de esquema consecutivo y sesiones planificadas/completadas de la semana cerrada, y mapeo de la respuesta (`next_week`, `outline` deslizado, `history_weeks_used`, `keep_intensity`) a los 7 días detallados de la semana siguiente, esquema actualizado en bloques y etiquetas neutrales en español para los 8 códigos de `AdvanceReason` (`deload_after_load_weeks`, `taper_keeps_intensity`, `acwr_caution`, `acwr_spike`, `level_cap`, `growth_cap`, `unfulfilled_week`, `short_history`), sin jerga «mesociclo» ni texto libre (`RF-05`). Ante fallo de red o error HTTP muestra un aviso honesto en español con «Reintentar» sin inventar ningún avance provisional. Pruebas Vitest con *fixtures* tipados para semana normal, descarga, puesta a punto, pico de ACWR, poco historial, semana sin cumplir y error de API con reintento en `MonthlyPlanSheet.test.tsx` y `PhoneDataSource.test.tsx` (196 pruebas en verde).

## [2026-12-13] — Conexión del onboarding móvil (`CU-06`/`CU-07`) con `POST /api/v1/plans/preview`
- Gemini / Antigravity (worker, paso 15), rama `feat/mobile-onboarding-api` (Refs #159): introduce `apiDataSource` (`apps/web/src/mobile/data/apiDataSource.ts`) y el adaptador tipado `planPreviewMapper.ts` sobre el cliente generado (`previewPlan` en `apps/web/src/api/client.ts`) para conectar el alta inicial móvil al *endpoint stateless* `POST /api/v1/plans/preview` (`ADR-011`, `ADR-012`), manteniendo `mockDataSource` para pruebas y usos tipo Storybook. Mapea códigos del contrato (`short_notice`, `few_days`, `safety_adjusted_today`, estructura de bloques `block_count` y `weeks` 1–4, 7 días detallados y `gym_routines`) a textos en español propios de la web, añade avisos de «Plazo corto» y «Pocos días disponibles» en `DayOneCalibrationCard`, `EntrenoTab` y `MonthlyPlanSheet`, y resuelve dinámicamente el día actual desde los datos de la API. Elimina `coldStartPlan.ts` (lógica cliente reemplazada por la API) conservando utilidades puras de fecha en `dateUtils.ts`. Ante fallo de red o error HTTP muestra un estado de error honesto en español con botón «Reintentar» sin inventar ningún plan provisional (decisión A4). Cobertura Vitest de la tabla `CU-07` a través de la UI (principiante 5K, híbrido intermedio, 1 día/sem con «pocos días», plazo corto, esquema con solo 7 días detallados y estado de error con reintento) en `OnboardingFlow.test.tsx` y `PhoneDataSource.test.tsx` (186 pruebas en verde) más pruebas E2E Playwright contra la API real en `apps/web/e2e/training-and-gym.spec.ts` (4/4 en verde).

## [2026-12-13] — Estados de onboarding móvil: «Plazo corto» en `RaceDateModal`, salto de volumen semanal (`03c`) y *stepper* dinámico (`CU-06`)
- Gemini / Antigravity (worker G1), rama `feat/mobile-onboarding-states` (Refs #158): añade el estado «Plazo corto» en `RaceDateModal` según `Modal_Fecha_Objetivo_Plazo_Corto` (`ADR-012`: mínimos de 6 sem en 5K, 8 en 10K, 10 en media/Hyrox y 16 en maratón) mediante la función pura tipada `assessRaceLeadTime` en `apps/web/src/mobile/onboarding/raceLeadTime.ts` (costura intercambiable para el paso 15), mostrando aviso neutral con tope de `+10 %` semanal sin impedir crear el plan y alineando el resumen normal con `Modal_Fecha_Objetivo` (`Plan en bloques de 4 semanas`). Oculta el paso `03c` («Volumen semanal») para `Salud general` y `Ganar músculo` junto con `Objetivo`, ajustando `OnboardingStepper` a 6 segmentos en ambos enfoques y 8 en `Running`/`Híbrido` (`Onboarding_03c_Volumen_Semanal`), con cero texto libre (`RF-05`), cero emojis y cero jerga «mesociclo». Cobertura Vitest en `raceLeadTime.test.ts` y `OnboardingFlow.test.tsx`.

## [2026-12-13] — Bloques del plan (`Bloque N de 4`, *taper*) y variante «Descartada, no se acumula» en `DB_05f`
- Gemini / Antigravity (worker G2), rama `feat/mobile-plan-blocks` (Refs #160, #162): alinea `EntrenoTab` (`Tab_03_Entrenamiento_Plan`), `MonthlyPlanSheet` (`Tab_03d_Plan_Mensual`) y `MissedSessionSlide` (`DB_05f_Sesion_No_Realizada` y `DB_05f_Sesion_No_Realizada_Descartada`) con los tableros aprobados de Penpot y `ADR-012` sin tocar `onboarding/`. Extiende el contrato tipado (`types.ts`, `mobile/data/planBlocks.ts`, `PhoneDataSource.ts`, `mockDataSource.ts`, `scenarios.ts`, `MockStoreContext.tsx`) con `PlanBlockSummary` (tira `B1 Base .. B4 Taper`, cadencia `3 carga + 1 descarga` y marcador de puesta a punto de 1 o 2 semanas según objetivo o ciclos rodantes sin fecha), fases de semana desde datos (`Detallada`, `Carga`, `Carga +`, `Descarga`, `Taper`) y unión discriminada `MissedSessionOutcome` (`"reallocated" | "discarded"`). Añade la variante «Descartada, no se acumula» (sin apretar la semana, gimnasio intacto, sin devolver volumen), reformula el aviso de movimiento manual según decisión B6 (llega después), conserva el aviso Art. 50 y cero jerga «mesociclo». Pruebas Vitest en `MonthlyPlanSheet.test.tsx`, `MissedSessionSlide.test.tsx`, `CoreTabs.test.tsx`, `ShowcaseShell.test.tsx` y `PhoneDataSource.test.tsx` (170 pruebas en verde).

## [2026-12-13] — Capa de acceso a datos móvil (`PhoneDataSource`) sin cambio de comportamiento
- Gemini / Antigravity (worker), rama `feat/phone-data-seam` (#164): introduce en `apps/web/src/mobile/data/` la interfaz tipada `PhoneDataSource` (`getScenarioProfile`, `previewColdStartPlan`, `getTodayBriefing`, `getMissedSessionAdjustment`) y su implementación `mockDataSource`, que envuelve el comportamiento actual de `scenarios.ts` y `coldStartPlan.ts` sin añadir dependencias ni llamadas HTTP (`ADR-011`). `MockStoreContext` consume la fuente mediante inyección (`MockStoreProvider` y `createMockStoreReducer`) sin modificar pantallas ni salida visual. Pruebas Vitest en `PhoneDataSource.test.tsx` verificando paridad en los 4 escenarios demo y uso de una fuente falsa inyectada (163 pruebas en verde).

## [2026-12-10] — Balance calórico: hoy es viernes + vista previa al compartir (v0.3.1)
- Claude Code, rama `fix/web-nutrition-today`: `NutricionTab` marca `V` (4 dic) como hoy con `aria-current`, con prueba en `CoreTabs.test.tsx` (el tablero Penpot `Tab_04_Nutricion` sigue marcando `J`). Añade etiquetas Open Graph en `index.html` y `public/og.png`; recaptura `movil-portada.webp`.

## [2026-12-10] — README de portada y capturas de la maqueta móvil
- Claude Code, rama `docs/readme-showcase`: botón y enlace destacado a la demo, recorrido de un minuto, aclaración de las dos vistas (móvil sin API; conectada en `/?legacy=1`), capturas nuevas de la demo `v0.3.0` (`docs/assets/screenshots/movil-*.webp`) y hoja de componentes de Penpot (`diseno-componentes.webp`). Solo documentación.

## [2026-12-10] — Pulido visual Slice D: `Hub_Perfil_Ajustes` 1:1 con Penpot, 4 pantallas push de Ajustes y QA visual + E2E completa
- Claude Code (worker), rama `feat/web-polish-d-settings-qa`: elimina los desplegables en línea sin relleno del hub «Perfil y ajustes» y lo alinea con Penpot (`04_Onboarding_y_Sistema`): barra de navegación iOS con línea fina, filas de 52 px con losetas `28×28` y separadores alineados a la etiqueta, «Apariencia» solo informativa y «Cerrar sesión» con aviso con relleno. Cada fila abre su pantalla push sin barra inferior y con reinicio de desplazamiento: `HealthConnectionsDetail` (`Detail_Conexiones_Salud`, interruptor de Google Calendar que actualiza el hub), `WeeklySummaryDetail` (`Detail_Resumen_Semanal`, semana del 30 nov al 6 dic, anillo de Fitness Score, métricas y aviso Art. 50), `UnitsNotificationsDetail` (`Detail_Unidades_Notificaciones`, selectores segmentados cerrados y hoja de hora del briefing que actualizan los valores del hub vía `settingsPrefs` en `MockStoreContext`) y `PrivacyAccountDetail` (`Detail_Privacidad_Export_Borrar`, exportación JSON/CSV con aviso, Art. 50 / no producto sanitario / RGPD y hoja `Modal_Confirmar_Borrado` adaptada a `RF-05` con confirmaciones cerradas en lugar de escribir «ELIMINAR»); «Meta nutricional» reutiliza `NutritionGoalModal`. `TrainingConfigOverlay` se rehace según `Detail_Config_Entrenamiento` (enfoque 2×2, filas de meta y tirada larga con hojas de opciones cerradas, interruptor de gimnasio, zonas FC con FC máx. 190 y preferencias de Live Gym). Verificado con capturas `390×844` frente a los 6 PNG de Penpot, 154 pruebas Vitest y 24 ejecuciones E2E Playwright (`--repeat-each=2`) en verde, cero emojis y cero texto libre.

## [2026-12-10] — Pulido visual Slice C: `Entreno`, `Progresión`, vista previa de intervalos, catálogo de rutinas, historial unificado y resumen post-sesión de gimnasio 1:1 con Penpot
- Gemini / Antigravity (worker), rama `feat/web-polish-c-entreno-details`: alinea al 99 % `EntrenoTab` (`Tab_03_Entrenamiento_Plan`, mapa muscular SVG frontal/posterior `MuscleMapSvg` compartido en `Tren Superior A`, tarjeta `Running · Hoy` clicable con barra de zonas, `Última actividad` con `Ver historial ›` y fila `Mis rutinas y catálogo`), `EntrenoProgresionView` (`Tab_03c_Entrenamiento_Progresion` con anillo `VO2 Max`, volumen semanal de 6 semanas, progresión de fuerza con silueta muscular y carga/fatiga combinada), `MonthlyPlanSheet` (`Tab_03d_Plan_Mensual`) y `LiveGymView` (`Tab_03b_Modo_Gimnasio_En_Vivo`). Añade todas las vistas push de detalle sin barra inferior y reinicio de desplazamiento en `PhoneFrame`: `RunningPreSessionDetail` (`Detail_Entreno_Running_Previo` con barras proporcionales de intervalos, conmutador `Ritmo | FC | RPE`, bloques editables cerrados y comparación honesta `Ajustado por seguridad` + `Plan guardado sin cambios: Series 5×800 m`), `RoutinesCatalogDetail` (`Hub_Rutinas_y_Catalogo` + `Detail_Rutina_Gimnasio` + `Detail_Ejercicio` con 1RM, récords y pautas técnicas cerradas sin texto libre `RF-05`, clonado de plantilla y `Seleccionar para hoy` / `Empezar ahora`), `ActivityHistoryDetail` (`History_Actividades_Unificado` con filtros `Todas | Running | Gimnasio` anclado a `<= 4 dic 2026`), `RunSessionDetail` (`Detail_Sesion_Running_Rapida` con mapa SVG, parciales desplegables, zonas FC y gráficas de FC/ritmo/cadencia/desnivel/potencia) y `PostGymSummaryDetail` (`Summary_Gimnasio_PostSesion` tras finalizar `LiveGymView` con volumen, series válidas, mapa muscular SVG, récords `e1RM` y carga SNC `sRPE` antes de volver a `Entreno`). Verificado visualmente en `390×844` frente a los PNG de Penpot, con 148 pruebas Vitest (`EntrenoDetails.test.tsx`, `CoreTabs.test.tsx`) y 11 pruebas E2E Playwright en verde, cero emojis, cero texto libre (`RF-05`) y cero jerga `mesociclo`.

## [2026-12-10] — Pulido visual Slice B: `Resumen`, `Salud` y `Nutrición` 1:1 con Penpot + pantallas de detalle (`Constancia`, `Sueño`, `VHR`, `FC reposo`, `Peso`, `Combustible`) y modales cerrados
- Gemini / Antigravity (worker), rama `feat/web-polish-b-tabs-details`: alinea al 99 % `ResumenTab` (`Tab_01_Home`), `SaludTab` (`Tab_02_Salud`) y `NutricionTab` (`Tab_04_Nutricion`) con los tableros aprobados de Penpot (`02_Core_Tabs`) y añade toda la navegación push sin barra inferior (con reinicio automático de desplazamiento en `PhoneFrame`): `ConsistencyCalendarDetail` (`Detail_Calendario_Constancia`, cuadrícula mensual `Diciembre 2026` / `Noviembre 2026` con marcadores Running, Fuerza, Doble y Hoy `Viernes 4` interactivos), `SleepDetailView` (`Detail_Sueno_Extenso`, hipnograma SVG de 4 ciclos, fases y 4 tarjetas nocturnas), `HrvDetailView` (`Detail_VHR_Extenso`, gráfica `7D`/`30D` con banda basal y barra de posición de 4 zonas), `RestingHrDetailView` (`Detail_FC_Reposo`, curva basal `7D`/`30D` e interpretación fisiológica), `WeightDetailView` (`Detail_Peso_Composicion`, tendencia, composición corporal e historial editable) con `WeightLogModal` (`Modal_Registrar_Peso` con selectores cerrados `±0,1`/`±0,5 kg`, `% grasa` y sincronización Apple Salud), y `FuelingDetailView` (`Detail_Combustible_Entreno`, pauta Pre/Intra/Post) con `NutritionGoalModal` (`Modal_Config_Meta_Nutricional` con opciones cerradas Definición/Mantenimiento/Volumen que recalculan kcal y macros en `MockStoreContext`). Verificado visualmente en `390×844` frente a los PNG de Penpot, con 143 pruebas Vitest (`TabsDetailViews.test.tsx`, `CoreTabs.test.tsx`) y 11 pruebas E2E Playwright en verde, cero emojis y cero campos de texto libre (`RF-05`).

## [2026-12-09] — Pulido visual Slice A: Briefing diario 1:1 con Penpot (`DB_01`–`DB_06b` + `Modal_Registrar_Alternativa`), modo inmersivo sin barra inferior y gestos Stories
- Gemini / Antigravity (worker), rama `feat/web-polish-a-briefing`: alinea `apps/web/src/mobile/briefing/` al 99 % con los tableros aprobados de Penpot (`01_DailyBriefing`): degradados superiores `Aurora_Top` por diapositiva tras la barra de estado, barra superior tipo Stories animada con temporizador de 6 s en `DB_01`–`DB_04` (pausa automática en pausa táctil, diapositivas de decisión/nutrición, modal abierto y `prefers-reduced-motion`), transiciones direccionales suaves y gestos horizontales de deslizamiento (*swipe* ±45 px). Rehace `DB_01` (anillo Tri-Arco `Fitness Score`, esferas de `Constancia semanal`, `Agenda de hoy`), `DB_02` (anillo con marcas + hipnograma SVG por fases + rejilla 2×2), `DB_03` (banda basal de 4 zonas + evolución 7 días estilo Vitals + 3 tarjetas), `DB_04` («Estado general» sin inglés, predisposición de 5 zonas, anillo ACWR y foco de carga 4 semanas), `DB_05a` (gráfico de zonas), `DB_05b` (silueta SVG frontal y posterior extraída de Penpot en `Grupos musculares objetivo` y espacio limpio sin jerga), `DB_05c` (`Sáb, 5 dic`), `DB_05d` (veto de seguridad sin «Mantener plan»), `DB_05e` («Sin veto de seguridad»), `DB_05f` (reajuste sin acumular volumen ni «mesociclo»), añade la diapositiva 6 de nutrición (`DB_06a` carrera y `DB_06b` gimnasio con fórmula calórica, macros y combustible pre/intra/post + aviso Art. 50) y alinea `Modal_Registrar_Alternativa` con selectores cerrados de actividad, duración y esfuerzo percibido. `PhoneFrame`/`ShowcaseShell` ocultan la barra de pestañas inferior en modo inmersivo tanto durante el Briefing como durante el Onboarding de 8 pasos. Verificado visualmente en `390×844` con capturas Playwright frente a los PNG de Penpot, 140 pruebas Vitest y 10 pruebas E2E Playwright en verde.

## [2026-12-09] — Mock móvil Web Slice 5: `Hub_Perfil_Ajustes`, `Detail_Config_Entrenamiento` y el escaparate móvil como ruta `/` por defecto
- Claude Code (worker), rama `feat/web-mock-slice-5-profile-flip`: añade en `apps/web/src/mobile/profile/` el hub «Perfil y ajustes» estilo Ajustes de iOS (tarjeta de atleta, 11 filas en 4 grupos con iconos de trazo 2px en losetas tintadas, «Resumen semanal» plegable de la semana del 30 nov al 6 dic, avisos en línea de exportación solo en sesión, Art. 50 / no producto sanitario / RGPD y protección de perfiles demo) y «Entrenamiento y zonas FC» (chips cerrados de objetivo, `RaceDateModal` reutilizado, círculos L–D que impiden quedarse sin días, tirada larga y gimnasio Sí/No en vivo vía `updateTrainingConfig`, zonas Z1–Z5 y valores de Live Gym en solo lectura). `/` pasa a mostrar `ShowcaseShell`; la app de escritorio conectada a la API queda en `/?legacy=1` o `#/legacy` (`LegacyDesktopApp`). Las pruebas E2E de Playwright recorren el escaparate móvil y `cu05-reactive-rest.spec.ts` apunta a `/?legacy=1`; pruebas Vitest en `ProfileConfig.test.tsx` y `App.test.tsx`.

## [2026-12-09] — Mock móvil Web Slice 4: las 4 pestañas principales (`Resumen`, `Salud`, `Entrenamiento` + `Tab_03d` + `Tab_03b` Live Gym, `Nutrición`)
- Gemini / Antigravity (worker), rama `feat/web-mock-slice-4-core-tabs`: sustituye las vistas provisionales de `PhoneScreenContent.tsx` por las 4 pestañas iOS 26 Light Mode en `apps/web/src/mobile/tabs/` (`ResumenTab` con cabecera y avatar a Perfil, tarjeta viva «Briefing de hoy», anillo «Estado físico», «Constancia semanal», accesos rápidos a Entreno/Salud/Nutrición y píldora plegable de actividad de sesión; `SaludTab` con sueño por fases, «VFC y recuperación» y sparkline SVG de 7 días de «Carga y ACWR»; `EntrenoTab` con selector «Plan | Progresión», tira interactiva de 7 días `30 nov – 6 dic` con `V 4` activo, esquema móvil de 4 semanas y modal `MonthlyPlanSheet` `Tab_03d` sin jerga «mesociclo», aviso honesto «Ajustado por seguridad» conservando el plan guardado, `RoutinePickerSheet` «Elegir otra rutina», tarjeta «Última actividad» `Mar, 1 dic · 18:15 · 2 PRs` y `LiveGymView` `Tab_03b` con barra «Rutina de tu plan / Elegir otra rutina», temporizador de descanso, selectores cerrados kg/reps sin texto libre y registro `LOG_GYM_SESSION` con `sRPE` 6–10; `NutricionTab` con presupuesto calórico, macros y pautas pre/post sesión con aviso Art. 50). Pruebas Vitest en `CoreTabs.test.tsx`.

## [2026-12-09] — Mock móvil Web Slice 3: Briefing diario (`DB_01`–`DB_05f`), invariantes del veto de seguridad y `Modal_Registrar_Alternativa`
- Claude Code (worker), rama `feat/web-mock-slice-3-briefing`: sustituye el panel provisional del briefing por el flujo tipo historia en `apps/web/src/mobile/briefing/` (`BriefingProgressBar` con 5 o 6 segmentos, Anterior/Siguiente y cierre; `BriefingFlow` con `DB_01` saludo y semana `L 30 … V 4 … D 6`, `DB_02` sueño con fases, `DB_03` VHR y pulso, `DB_04` «Estado general» sin «(Readiness)», y decisión `DB_05a`/`DB_05b` gimnasio limpio, `DB_05d` veto con «Hacer otra cosa»/«Aceptar cambio» sin «Mantener plan», `DB_05e` «Sin veto de seguridad» y `DB_05f` reajuste sin acumular carga). La hoja `AlternativeActivityModal` usa solo opciones cerradas y marca «Hecho contra la recomendación» sin subir el límite prescrito. La tarjeta de Resumen muestra el estado vivo (Pendiente, Cambio aceptado, Plan mantenido, Alternativa registrada). Aviso Art. 50 en cada diapositiva de decisión; pruebas Vitest en `BriefingFlow.test.tsx` incluida la guarda del reductor `DECIDE_BRIEFING("kept_plan")` con veto.

## [2026-12-09] — Mock móvil Web Slice 2: flujo completo de Onboarding (8 pasos), `Modal_Fecha_Objetivo` y Calibración Día 1
- Gemini / Antigravity (worker), rama `feat/web-mock-slice-2-onboarding`: sustituye la tarjeta provisional de arranque en frío en `apps/web/src/mobile/onboarding/` por el flujo guiado completo de 8 pasos (`OnboardingStepper`, `OnboardingFlow`: Bienvenida, Enfoque con salto automático de Objetivo para `Salud general` y `Ganar músculo`, Objetivo 5K/10K/21K/42K/Hyrox, Disponibilidad con círculos estilo Constancia sin minutos diarios, Datos básicos con selectores cerrados sin «Ritmo semanal», Nivel de running, Volumen semanal con barras progresivas y Permisos sin icono superior de escudo), la hoja inferior interactiva `RaceDateModal` (`Abril 2027`, domingo 18 preseleccionado, cálculo de 19 semanas desde el `4 dic 2026` y modo `Sin fecha`) y la vista `DayOneCalibrationCard` (`State_01_Calibracion_Dia1`) con generación dinámica en `MockStoreContext` (`coldStartPlan.ts`) de `week1Days` y `fourWeekOutline` según objetivo, días disponibles, tirada larga y gimnasio. Cobertura Vitest en `OnboardingFlow.test.tsx` verificando cero texto libre (`RF-05`) y cero emojis.

## [2026-12-09] — Mock móvil Web Slice 1: escaparate, marco iPhone (`390×844`) y almacén local de sesión
- Gemini / Antigravity (worker), rama `feat/web-mock-slice-1-showcase`: añade en `apps/web/src/mobile/` el escaparate responsive Light Mode (`ShowcaseShell`), el marco iPhone `390×844` con Dynamic Island y barra inferior de 4 pestañas (`PhoneFrame`), las vistas iniciales en español de `Resumen`, `Salud`, `Entreno`, `Nutrición` y los paneles `Briefing de hoy`, `Perfil y ajustes` y `Configuración de entrenamiento` (`PhoneScreenContent`), además del almacén tipado solo en sesión (`MockStoreContext`) con 4 escenarios demo (`Carlos · Atleta híbrido`, `Sofía · Veto de seguridad`, `Marcos · Cambio moderado`, `Elena · Sesión no realizada`) y entrada `Onboarding (8 pasos)` anclados al `Viernes, 4 de diciembre de 2026`. Se monta únicamente bajo `?mock=1` o `#/mock` para mantener `/` y las pruebas actuales intactas, con aviso Art. 50 UE, cero texto libre (`RF-05`) y cero emojis.

## [2026-12-08] — Gimnasio («Mis rutinas»): constructor por series (peso 0–500 kg paso 0,5, reps 1–50, RPE 5–10 y descanso 30–300 s con sugerencias por nivel), nombre automático o lista cerrada sin texto libre, reordenación (Subir/Bajar y arrastre), borrado confirmado, diálogo rojo de veto de descanso al empezar (`from_routine: true`), insignia «Hecho contra la recomendación» en Historial y Gimnasio, y perfiles Demo de solo lectura (rama `jesusdltjdev/df-routines-web`).

## [2026-12-08] — Carreras: interruptor «Series / intervalos» con origen y «Volver a automático» (solo perfil personal), ritmo ajustado por desnivel junto al ritmo medio y su aviso en el cajón de evidencia (rama `jesusdltjdev/df-intervals-web`).

## [2026-12-08] — Niveles por disciplina (Carrera y Fuerza), aviso automático con «Deshacer» y primer uso
- Gemini / Antigravity (worker), rama `feat/web-athlete-levels`: la tarjeta de Perfil pasa a «Nivel» (`AthleteLevelsCard`) con selección cerrada de tres niveles y definición de una línea para Carrera y Fuerza; los cambios automáticos muestran qué cambió, el motivo y botón «Deshacer» (`AutoLevelNotice`); el perfil personal sin niveles elegidos bloquea con tarjeta de primer uso sin opción preseleccionada ni omisión (`FirstUseLevelsCard`); y los perfiles Demo muestran los niveles en solo lectura sin botones.

## [2026-12-08] — «Peso y etapa» en Nutrición (registrar peso, fijar objetivo, historial con Recharts) y datos del perfil editables en Perfil; solo el perfil personal (rama `feat/weight-goal-profile`).

## [2026-12-08] — Mapa de calles OpenStreetMap solo bajo rutas de carreras Demo
- Gemini / Antigravity (worker), rama `feat/demo-run-map-tiles`: el detalle de carreras (`Carreras`) dibuja el trazado SVG sobre teselas raster de OpenStreetMap (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`, sin nuevas dependencias, con zoom máximo 16, solo teselas visibles y atribución `© OpenStreetMap contributors`) exclusivamente para perfiles Demo; el perfil personal mantiene el dibujo local sin peticiones a terceros. `apps/web/vercel.json` añade `https://tile.openstreetmap.org` solo a `img-src`.

## [2026-12-08] — Selector de RPE en las sesiones «sin valorar» (Gimnasio e Historial, solo perfil personal) y rangos verde/ámbar/rojo con texto en Salud y en la carga de Progresión (rama `feat/unrated-gym-and-health-ranges`). Sin umbrales todavía en las barras de Nutrición (`PC_05`).

## [2026-12-08] — Aviso de VHR poco fiable y reposición solo cuando toca
- Claude Code (worker), rama `fix/math-audit-followups`: Salud avisa junto a la VHR si hay menos de 4 noches en 7 días; «Antes de entrenar» ya no desaparece cuando no hay reposición posterior.

## [2026-12-08] — Historial con récords personales (fecha y enlace a la sesión) y nombres generados en Historial, Carreras y Gimnasio (rama `feat/history-records-names`).

## [2026-12-08] — QA de la demo pública: perfiles, evidencia clara, peso y etiquetas en español
- Gemini / Antigravity (worker), rama `fix/web-qa-fixes`: el selector y la cabecera muestran solo el nombre visible del perfil sin identificadores internos; el cajón de evidencia sustituye jerga técnica (`pgvector`, `RRF`, `ACWR`, `VHR`, `Pa:Hr`) por español llano con glosario contextual manteniendo títulos y citas; «Peso y etapa» se oculta mientras no haya registros de peso; y las barras de entrenamiento y etiquetas accesibles pasan a español.

## [2026-12-08] — QA de la demo pública: teclado, contraste e icono
- Claude Code (worker), rama `fix/web-a11y`: foco visible en los selectores, enlace «Saltar al contenido», contraste del día elegido en el calendario y de los días sin sesión, y *favicon* (antes respondía 404). Se quita `interest-cohort` de `Permissions-Policy`, que dejaba un aviso en la consola.

## [2026-12-08] — QA de la demo pública: día de descanso sin acciones de sesión
- Claude Code (worker), rama `fix/web-rest-day-actions`: con descanso ya prescrito (`demo-fatiga`) desaparecen «Aceptar sesión», «Posponer / Descanso», la comparación «Si hoy descansas» (cifras idénticas) y el «0 min».

## [2026-12-08] — QA de la demo pública: formato es-ES y textos
- Claude Code (worker), rama `fix/web-es-copy`: coma decimal (ACWR, RRF, kg), sin códigos internos (`CU-04`, `CU-05`, *stateless*) en pantalla, «Última sesión» de gimnasio cuenta series efectivas como el Historial y el ritmo coincide entre Historial y Carreras. Además, corregida una carrera en Gimnasio que podía no guardar la sesión en curso (fallaba de forma intermitente en CI).

## [2026-12-07] — Una sesión de gimnasio vacía ya no bloquea la de hoy
- **Chat / Contexto origen:** Claude Code (worker de revisión) — rama `fix/web-gym-empty-draft-trap`
- **Qué se cambió:** si la sesión en curso se queda sin ejercicios (p. ej. tras «Quitar» el único), deja de contar como sesión en curso y se borra del navegador. Antes «Empezar» la rechazaba con «Ya hay una sesión en curso» sin botón para descartarla, también tras recargar.
- **Archivos afectados:** `apps/web/src/features/gym/GymView.tsx`, `apps/web/src/features/gym/__tests__/GymView.test.tsx`, `docs/history/FRONTEND_LOG.md`

## [2026-12-07] — Pruebas E2E de navegador para los flujos principales
- **Chat / Contexto origen:** Gemini / Antigravity (worker) — rama `test/web-e2e-main-flows`
- **Qué se cambió:** ampliada la suite Playwright (`apps/web/e2e/`) sobre perfiles Demo para cubrir la apertura de todas las vistas principales sin errores de página ni consola, Daily Briefing en 6 pasos, sesión estructurada de hoy en Entreno, «Empezar» precargando Gimnasio en vivo sin pisar una sesión en curso, persistencia de sesión de gimnasio tras recarga y descarte, calendario del plan de 4 semanas, renderizado de Historial, Salud, Nutrición, Progresión, Perfil y Carreras (datos o estado vacío claro), ausencia de selector Live y entrada de claves API en modo demo, pase en ancho móvil (`390 px`) sin desbordamiento horizontal y acceso básico por teclado a navegación y cajón de evidencia. El job `compose` de CI ejecuta la suite con `ENABLE_LIVE_COACH=false`.
- **Archivos afectados:** `apps/web/e2e/{helpers.ts,navigation-and-demo.spec.ts,training-and-gym.spec.ts,data-views.spec.ts}`, `.github/workflows/ci.yml`, `docs/infra/07-TESTING_AND_CI.md`, `docs/history/FRONTEND_LOG.md`

## [2026-12-07] — Revisión visual con los perfiles Demo
- **Chat / Contexto origen:** Claude Code (worker) — rama `feat/web-visual-polish`
- **Qué se cambió:** en el móvil el menú se pliega tras «Menú»; calendario más compacto; miles separados en los pasos; título de la sesión de hoy sin repetición.
- **Verificado:** capturas de todas las vistas a 1440 y 375 px, sin desbordamiento horizontal, controles sin nombre ni errores de consola.

## [2026-12-07] — Entreno sin tarjetas de nutrición
- **Chat / Contexto origen:** Claude Code (worker) — rama `feat/web-entreno-cleanup`
- **Qué se cambió:** se eliminan las tarjetas antiguas de «Entreno» (calorías y carbohidratos ya están en «Nutrición»; la ACWR, en «Progresión») y se añade el estado vacío cuando no hay sesión.

## [2026-12-07] — Calendario según `PC_15`
- **Chat / Contexto origen:** Claude Code (worker) — rama `feat/web-calendar-pc15`
- **Qué se cambió:** rejilla de las 4 semanas con etiquetas por disciplina, hoy resaltado, panel del día seleccionado y resumen del plan.
- **Sin datos (no se muestra):** navegación por meses, nombre y ejercicios de cada sesión futura, distancia, horas sugeridas, constancia en semanas y «Programar actividad».

## [2026-12-07] — Coach IA y evidencia (`PC_14`)
- **Chat / Contexto origen:** Claude Code (worker) — rama `feat/web-coach-screen`
- **Qué se cambió:** vista «Coach IA»: prescripción del día, métricas que la condicionan, comparación del combustible con y sin sesión y la evidencia a la vista. La demo sigue sin claves ni Modo Live; se quita la mención a BYOK del estado sin prescripción.
- **Sin datos o sin fórmula (no se muestra):** porcentaje de relevancia y de citas verificadas. El panel BYOK del diseño sigue siendo el modal solo local.

## [2026-12-07] — Daily Briefing (`PC_06`)
- **Chat / Contexto origen:** Claude Code (worker) — rama `feat/web-daily-briefing`
- **Qué se cambió:** vista «Daily Briefing» en 6 pasos (resumen del día, sueño, VHR, estado de entreno, decisión del Coach y nutrición) solo con el *dashboard* y la prescripción ya cargados.
- **Sin datos (no se muestra):** nombre del atleta, tiempo, hora de sincronización, agenda de Google Calendar, variación frente a ayer, racha de semanas, ventana horaria sugerida, hipnograma y predisposición.

## [2026-12-07] — Progresión de entrenamiento (`PC_04`)
- **Chat / Contexto origen:** Claude Code — rama `feat/web-training-progression`
- **Qué se cambió:** «Entreno» tiene pestañas «Plan» (contenido anterior) y «Progresión»: volumen semanal de carrera (6 semanas), carga (ACWR, aguda, crónica, sRPE de fuerza, monotonía) y fuerza por grupo muscular (e1RM, 30 días frente a los 30 anteriores, series de 7 días). Gráficas con Recharts (carga diferida). API de solo lectura `GET /api/v1/users/{id}/progression`, cálculos en `app/domain/progression.py`.
- **Sin datos o sin fórmula (no se muestra):** VO₂ máx (valor, categoría, tendencia, percentil), meta y kilómetros pendientes, nivel de fatiga muscular/SNC, porcentaje global de fuerza y mapa corporal.
- **Pendientes:** la demo no tiene historial suficiente para la comparación de 30 días; se leen como máximo las 200 sesiones más recientes.

## [2026-12-07] — Calendario del plan de 4 semanas (`RF-14`)
- **Chat / Contexto origen:** Claude Code (worker) — rama `feat/web-plan-calendar`
- **Qué se cambió:** vista «Calendario» desde `getTrainingPlan`: foco de cada semana, tipo de sesión por día y días exigentes; estado vacío si no hay plan. No se usó `PC_15` como referencia.

## [2026-12-07] — Sesión de hoy estructurada en Entreno (`RF-14`)
- **Chat / Contexto origen:** Claude Code (worker) — rama `feat/web-structured-session`
- **Qué se cambió:** Entreno muestra la sesión de hoy desde `training_session` (series de carrera con FC, ejercicios de fuerza, movilidad). «Empezar» precarga Gimnasio en vivo (cargas vacías si no hay dato) sin pisar una sesión en curso.

## [2026-12-07] — Perfil y conexiones (`PC_12`) y estados del sistema (`PC_13`)
- **Chat / Contexto origen:** Claude Code (worker) — rama `feat/web-profile`
- **Qué se cambió:** vista «Perfil y conexiones» de solo lectura (datos y zonas de FC desde `GET /api/v1/users/{id}/profile`, calculadas en `app/domain`), sincronización Garmin solo en el perfil personal con progreso y errores, y estados compartidos de carga, vacío, error y calibración. Aviso de primera visita en perfiles Demo (art. 50 y límite no médico). Un perfil sin datos ya no se muestra como error de conexión.
- **Archivos afectados:** `apps/web/src/{App.tsx,features/profile/,components/{StateNotice,DemoNotice,Sidebar}.tsx}`, `features/{summary,health,run}`, `apps/api/app/{api/users.py,services/{profile,dashboard}.py,schemas/profile.py}`, `openapi.json`
- **Fuera (no se puede guardar o fuera de alcance):** cuenta, acceso, exportar/borrar, notificaciones, unidades, apariencia, Apple Salud, Google Calendar, asistente de 4 pasos, modo sin conexión y edición del perfil.

## [2026-12-07] — Historial y resumen semanal (`PC_11`)
- **Chat / Contexto origen:** Claude Code — rama `feat/web-history`
- **Qué se cambió:** vista «Historial»: sesiones recientes con filtro Todo/Carrera/Gimnasio, acceso al detalle de cada carrera y resumen de la semana (sesiones, distancia, carga, sueño y días con sesión). API aditiva de solo lectura `GET /api/v1/users/{id}/history` (sin migraciones), totales en `app/domain/history.py`.
- **Sin datos en la API (no se muestra):** nombres de sesión, récords, Fitness Score semanal, meta de distancia, balance calórico, racha de semanas, «Lectura de la semana» y compartir. Se omite el buscador de texto del diseño (`RF-05`).
- **Pendientes:** se listan como máximo las 200 sesiones más recientes.

## [2026-12-07] — Gimnasio: sesión persistente, récords y resumen (`PC_10`)
- **Chat / Contexto origen:** Claude Code — rama `feat/gym-live-summary`
- **Qué se cambió:** la sesión en curso sobrevive a una recarga (solo números e ids del catálogo en el navegador; se borra al guardar o descartar). «Anterior» y mejores marcas salen de todo el historial. «Finalizar sesión» muestra el resumen (volumen, series efectivas, récords, mapa muscular) antes de «Guardar sesión». Superseries y sustitución de ejercicio.
- **Pendientes:** las superseries no se guardan en la base; faltan el nombre de la rutina, «Actualizar rutina base», el detalle del ejercicio y el combustible post-sesión del `PC_10`.

## [2026-12-07] — Pantalla Nutrición (`PC_05`)
- **Chat / Contexto origen:** Claude Code — rama `feat/web-nutrition`
- **Qué se cambió:** vista «Nutrición»: presupuesto de hoy (base, entreno, banco), macros, combustible de entreno, balance semanal y descanso reversible (`CU-05`). La API añade `nutrition.week_balance` (mismo cálculo que el banco semanal).
- **Archivos afectados:** `apps/web/src/features/nutrition/`, `features/summary/{format.ts,NutritionCard.tsx}`, `App.tsx`, `components/Sidebar.tsx`, `apps/api/app/{schemas,services}/dashboard.py`, `openapi.json`
- **Pendientes:** del `PC_05` faltan umbrales de color de la barra, peso y etapa (historial, % graso, masa magra), registrar peso y configurar meta.

## [2026-12-07] — Salud: nuevas métricas del reloj
- **Chat / Contexto origen:** Claude Code (rama `feat/garmin-health-metrics`)
- **Qué se cambió:** puntuación, fases y horarios de sueño; tarjetas de pasos, constantes nocturnas y edad *fitness*, con estados vacíos.

## [2026-12-07] — Demo pública sin claves ni Modo Live
- **Chat / Contexto origen:** Claude Code — rama `feat/demo-without-byok`
- **Qué se cambió:** el selector Demo/Live y el modal de claves solo existen con `VITE_ENABLE_LIVE_COACH=true` (apagado por defecto). La API responde `403` a `prescribe` si Live no está habilitado (por defecto, solo con `APP_ENV=local`). `compose` lo activa y usa el modelo local de Ollama, sin clave (sin razonamiento y con 120 s de espera).
- **Archivos afectados:** `App.tsx`, `components/{Sidebar,ByokModal}.tsx`, `apps/api/app/{config.py,api/coach.py,agent/llm.py}`, `compose.yaml`, `.env.example`, `openapi.json`
- **Verificado:** prescripción en vivo con `qwen3.5-9b-coach` sobre un perfil Demo.

## [2026-12-07] — Salud y su detalle (`PC_02`, `PC_08`)
- **Chat / Contexto origen:** Claude Code — rama `feat/web-health`
- **Qué se cambió:** vista «Salud» con sueño, VHR y FC en reposo (7 días) y análisis a 7/14/30 días con calendario de constancia del mes. API aditiva `GET /api/v1/users/{id}/biometrics` (sin migraciones), cálculos en `app/domain/health_trends.py`.
- **Sin datos en la API (no se muestra):** puntuación y fases de sueño, hipnograma y horarios, SNC, Edad Fitness, Predisposición, pasos, respiración, SpO₂, temperatura, barra VHR de 4 zonas, sensaciones editables y calendario de 8 semanas.

## [2026-12-07] — Detalle de carrera con recorrido GPS (`PC_07`)
- **Chat / Contexto origen:** Claude Code — rama `feat/web-run-detail`
- **Qué se cambió:** vista «Carreras»: recorrido, parciales por km (sin pausas), FC, ritmo, cadencia, altitud y potencia. API `GET /api/v1/users/{id}/runs[/{run_id}]`, migración aditiva `005` (`workouts.run_detail`). El recorrido se dibuja en local en SVG, sin servicio de mapas; las coordenadas no van a la IA.
- **Verificado:** 4 de 4 carreras sincronizadas con recorrido y parciales coherentes (sin registrar valores).
- **Pendientes:** mapa con calles (requiere decidir proveedor), mapa en «Última actividad», compartir con privacidad, ritmo ajustado a pendiente y `Pa:Hr`. Aplicar `005` a bases ya creadas.

## [2026-12-07] — Barra lateral y Resumen como `PC_01`
- **Chat / Contexto origen:** Claude Code — rama `feat/web-summary-shell`
- **Qué se cambió:** barra lateral agrupada y Resumen en rejilla (Fitness Score, Coach, constancia semanal, entrenamiento, última actividad, nutrición, sueño y VHR). Solo datos reales: sin calendario, mapa, fases de sueño ni Cardio/SNC. El Coach ya solo aparece en Resumen.
- **Archivos afectados:** `apps/web/src/features/summary/`, `App.tsx`, `components/{Sidebar,CoachCard,BentoViews}.tsx`, `apps/web/e2e/`
- **Pendientes:** mapa de la última actividad (`PC_07`); iconos del diseño; enlaces a pantallas aún sin construir.

## [2026-12-07] — Gimnasio en vivo (`PC_10`, `RF-13`)
- **Chat / Contexto origen:** Claude Code — rama `feat/web-gym-live`
- **Qué se cambió:** vista «Gimnasio en vivo»: ejercicios de catálogo, peso/reps, calentamiento, descanso de 90 s, `sRPE`, duración y guardado (solo perfil personal; Demo no guarda). `compose` pasa `VITE_ENABLE_PERSONAL_PROFILE`.
- **Archivos afectados:** `apps/web/src/features/gym/`, `App.tsx`, `components/Sidebar.tsx`, `compose.yaml`
- **Pendientes:** del `PC_10` faltan récords, mapa muscular, superseries y sustituir ejercicio. La sesión en curso se pierde al recargar la página. Quedan por adaptar al diseño los tableros `PC_01`–`PC_09` y `PC_11`–`PC_15`.

## [2026-12-07] — Evidence Drawer: prueba `CU-04`, referencias únicas y teclado
- **Chat / Contexto origen:** Claude — rama `fix/web-evidence-drawer-a11y`
- **Qué se cambió:** prueba Vitest de `CU-04`; cada referencia aparece una sola vez; el cajón y el modal BYOK toman el foco, lo retienen con Tab, se cierran con Escape y lo devuelven al botón de origen (`RNF-10`).
- **Archivos afectados:** `apps/web/src/hooks/useModalDialog.ts`, `components/{EvidenceDrawer,ByokModal}.tsx`, `App.tsx`, `features/coach/__tests__/EvidenceDrawer.test.tsx`

## [2026-12-07] — Aviso de sesión de respaldo (`CU-03`)
- **Chat / Contexto origen:** Claude — rama `feat/web-fallback-notice`
- **Qué se cambió:** la tarjeta del Coach avisa cuando `from_fallback` es verdadero; se oculta en el día de descanso (`CU-05`).
- **Archivos afectados:** `apps/web/src/components/CoachCard.tsx`, `App.test.tsx`

## [2026-12-07] — Banner de Guardrail y *smoke test* E2E de `CU-05`
- **Chat / Contexto origen:** Claude (delegado por la sesión principal) — rama `fix/cu-05-banner-e2e`
- **Qué se cambió:**
  - El banner (y el color ámbar del estado) solo aparece cuando la seguridad restringe la sesión; ya no sale en `demo-doble` (`maintain_plan` + `HYBRID_SPACING`) ni repite la justificación del Coach.
  - Añadido `apps/web/e2e/cu05-reactive-rest.spec.ts` (Playwright, Posponer / Restaurar sobre el *stack* `compose`) e integrado en el job `compose` de CI.
- **Archivos afectados:** `apps/web/src/components/CoachCard.tsx`, `App.test.tsx`, `apps/web/e2e/`, `apps/web/playwright.config.ts`, `.github/workflows/ci.yml`

## [2026-12-07] — Corrección: prescripción de otro perfil al cambiar de atleta
- **Chat / Contexto origen:** Claude (smoke test full-stack tras el PR #11) — rama `fix/web-stale-prescription`
- **Qué se cambió:**
  - Al cambiar de perfil se vacían dashboard y prescripción, y se descartan las respuestas tardías de otro perfil.
  - Sin snapshot (404) la tarjeta del Coach lo indica en lugar de mostrar «Cargando» indefinidamente; un fallo del dashboard muestra el error de conexión.
- **Archivos afectados:** `apps/web/src/App.tsx`, `App.test.tsx`, `components/CoachCard.tsx`

## [2026-12-07] — Implementación Web MVP Apple Light Mode (`apps/web`)
- **Chat / Contexto origen:** Frontend Lead (Gemini / Antigravity) — rama `feat/web-mvp-apple-ui`
- **Qué se cambió:**
  - Creado `docs/frontend/06-COMPONENT_SPECS.md` mapeando los 32 tokens W3C DTCG a `@theme inline` en `apps/web/src/index.css`.
  - Implementada la arquitectura Apple Light Mode (`#F2F2F7` canvas, `#FFFFFF` tarjetas Bento `rounded-[22px]`, `tabular-nums`, copia `es-ES`): `Sidebar.tsx`, `CoachCard.tsx`, `EvidenceDrawer.tsx`, `ByokModal.tsx`, `BentoViews.tsx` y `App.tsx`.
  - Conectado el cliente tipado `@hey-api/openapi-ts` (`apps/web/src/api/client.ts`) para `listProfiles`, `getDashboard`, `getPrescription`, `recalculateNutrition` (`CU-05`) y `prescribeLive` (`BYOK` solo en RAM).
- **Archivos afectados:**
  - `docs/frontend/06-COMPONENT_SPECS.md`
  - `apps/web/src/index.css`, `apps/web/src/App.tsx`, `apps/web/src/App.test.tsx`
  - `apps/web/src/api/client.ts`, `apps/web/src/components/{Sidebar,CoachCard,EvidenceDrawer,ByokModal,BentoViews}.tsx`
  - `docs/history/FRONTEND_LOG.md`

> Entradas anteriores al 2026-12-01: [`archive/FRONTEND_LOG-2026-11.md`](archive/FRONTEND_LOG-2026-11.md).
