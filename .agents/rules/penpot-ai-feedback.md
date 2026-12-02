---
trigger: model_decision
description: "Protocolo obligatorio para diseñar en Penpot e interpretar garabatos, flechas y correcciones de la capa AI_FEEDBACK usando Penpot MCP en el proyecto DailyFitness."
---

# Regla: Diseño en Penpot y Protocolo `AI_FEEDBACK` (DailyFitness)

Aplica esta regla siempre que el usuario pida crear, inspeccionar o modificar diseños en Penpot, o mencionar anotaciones/garabatos en la capa `AI_FEEDBACK`.

## 1. Principios de Diseño (Fuente de Verdad)
- Antes de crear o rediseñar una pantalla en Penpot, consulta `docs/frontend/04-UI_UX_GUIDELINES.md` y las últimas entradas de `docs/history/DESIGN_LOG.md`.
- Respeta siempre la estética **Híbrido Premium (Liquid Glass + Garmin)** de DailyFitness:
  - Fondo base: `#090A0F`.
  - Tarjetas *Liquid Glass*: relleno `rgba(255, 255, 255, 0.05)` y borde de `1px` `rgba(255, 255, 255, 0.10)`.
  - Colores vivos e iconografía estilo Garmin.
  - Prioridad **Data-First**: máximo dato visual, mínimo texto narrativo, cifras alineadas (`tabular-nums`) y limpias.
  - Solo **Versión Full** (sin secciones Free ni paywalls).
- Si existe una página `00_Assets` con iconos SVG o componentes base, reutilízalos/clónalos en lugar de dibujar iconos desde cero con primitivas básicas.

## 2. Flujo Obligatorio para Procesar `AI_FEEDBACK`
Cuando el usuario pida revisar o aplicar correcciones de una pantalla (*Board*), sigue **estrictamente estos 5 pasos en orden**:

### Paso 1 — Inspección visual con garabatos (`export_shape`)
- Localiza el *Board* solicitado (o todos los boards de la página actual que contengan una capa/grupo llamado `AI_FEEDBACK`).
- Llama a `export_shape` en formato **PNG** sobre el *Board* completo **con la capa `AI_FEEDBACK` visible**.
- Analiza visualmente la imagen exportada: identifica trazos en magenta (`#FF00FF`), círculos, flechas, tachados (`X`) y la posición relativa respecto a los componentes de debajo.

### Paso 2 — Lectura precisa de textos y coordenadas (`execute_code`)
- Ejecuta un script en `execute_code` que recorra todos los nodos dentro de `AI_FEEDBACK` y devuelva:
  1. El texto literal de cada capa de texto anotada (para evitar errores de lectura visual).
  2. Las coordenadas y dimensiones (`x`, `y`, `width`, `height`) de cada forma/trazo/flecha.
  3. La lista de capas reales del *Board* (fuera de `AI_FEEDBACK`) cuyos *bounding boxes* intersecten o estén más próximos a cada anotación.
- Si una instrucción del garabato es genuinamente ambigua o contradice otra anotación, pregunta al usuario antes de borrar elementos complejos.

### Paso 3 — Plan breve de cambios
- Enumera en 3–5 líneas concretas qué cambios vas a aplicar sobre qué capas exactas y cómo resolverás cada anotación de `AI_FEEDBACK`.

### Paso 4 — Aplicación limpia y archivado reversible (`execute_code`)
- Aplica los cambios sobre las capas reales del diseño respetando Flex Layout / Auto-Layout, jerarquía de nombres semánticos y los tokens de DailyFitness.
- **No borres destructivamente la capa `AI_FEEDBACK` de golpe**: renómbrala a `AI_FEEDBACK_DONE_[YYYYMMDD_HHMM]` (o muévela dentro de un grupo oculto `AI_FEEDBACK_ARCHIVE`) y márcala como **oculta (`visible = false`)** para que el usuario pueda revisar o deshacer sus notas en cualquier momento.

### Paso 5 — Auto-verificación visual (`export_shape`) y registro
- Una vez oculta la capa de feedback y aplicados los cambios, llama de nuevo a `export_shape` en formato **PNG** sobre el *Board* resultante.
- Comprueba visualmente que no hay textos cortados, elementos solapados, contrastes pobres ni desalineaciones. Si detectas algún fallo visual, corrígelo antes de entregar la respuesta final al usuario.
- Registra los cambios aplicados en `docs/history/DESIGN_LOG.md` al finalizar la ronda.

## 3. Protocolo Obligatorio de Bajo Consumo de Tokens y Penpot 2.14/2.15 MCP
Consulta el catálogo exacto de tokens nativos y componentes maestros en `docs/design/PENPOT_MCP_PLAYBOOK.md` antes de crear o editar pantallas. Para maximizar el presupuesto semanal de tokens y la velocidad de iteración en Penpot:
1. **Inspección JSON antes que PNG:** Usa **1 sola consulta compacta en `execute_code`** para leer IDs, coordenadas y textos. Evita exportar PNGs de diagnóstico salvo que haya garabatos `AI_FEEDBACK` o ambigüedad puramente visual.
2. **QA visual selectivo:** Exporta PNGs **solo al final de la ronda** y únicamente de los boards con cambios estructurales o riesgo de solapamiento (máx. 2–4 capturas por turno; no re-exportar pantallas donde solo se borró un texto o un punto).
3. **Mutaciones quirúrgicas + lotes:** Agrupa cambios de una misma página en **1–2 llamadas `execute_code`**. Usa `shape.remove()`, `fills`, `resize()` y `x/y` para cambios simples en formas nativas. **Importante:** nunca desplaces `.y` de nodos `svg-raw` (texto importado de SVG) por separado; si una tarjeta SVG cambia de altura, reemplaza el grupo SVG completo o usa contenedores nativos con Flex Layout (`addFlexLayout()`).
4. **Fuente `sans-serif` siempre desde el primer intento:** En todo `<text>` dentro de `createShapeFromSvg`, usar `font-family="-apple-system, BlinkMacSystemFont, 'Inter', Arial, Helvetica, sans-serif"` (nunca `"Inter"` solo, porque el exportador headless cae a serif) y usar `&#160;` + `dx="2"` antes de `<tspan>` para evitar colapso de espacios.
5. **Palancas Penpot 2.14/2.15 MCP:** Priorizar **Tokens Nativos (`penpot.library.local.tokens`)**, **Componentes Nativos (`component.instance()`)** y **Flex Layout** para reutilizar cabeceras, barras de rango y gráficas sin reenviar SVGs gigantes en cada turno.
6. **Lectura selectiva de logs:** Al arrancar un chat de diseño, leer solo las **últimas 25–30 líneas** de `docs/history/DESIGN_LOG.md` (entradas más recientes en la parte superior).
