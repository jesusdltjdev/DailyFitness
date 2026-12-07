---
trigger: model_decision
description: "Protocolo obligatorio para diseñar en Penpot e interpretar garabatos, flechas y correcciones de la capa AI_FEEDBACK usando Penpot MCP en el proyecto DailyFitness."
---

# Regla: Diseño en Penpot y Protocolo `AI_FEEDBACK` (DailyFitness)

Aplica esta regla siempre que el usuario pida crear, inspeccionar o modificar diseños en Penpot, o mencionar anotaciones/garabatos en la capa `AI_FEEDBACK`.

## 1. Principios de Diseño (Fuente de Verdad)
- Antes de crear o rediseñar una pantalla en Penpot, consulta `tokens/dailyfitness.tokens.json` (`32` tokens W3C DTCG Light Mode iOS 26 · `DailyFitness_iOS26_Light`), `docs/design/PENPOT_MCP_PLAYBOOK.md` y las últimas entradas de `docs/history/DESIGN_LOG.md`.
- Respeta siempre la estética **Apple-Native iOS 26 Light Mode + Garmin** de DailyFitness:
  - Fondo base (`color.surface.canvas`): `#F2F2F7`.
  - Tarjetas elevadas (`color.surface.card`): `#FFFFFF` (`br: 22`) con sombra suave y divisores `#E5E5EA`.
  - Colores vivos WCAG 2.1 AA e iconografía semántica estilo Apple/Garmin (`tabular-nums`, cero `#F97316`, cero `#8E8E93` o `#CA8A04` en texto).
  - Prioridad **Data-First**: máximo dato visual, mínimo texto narrativo, copy en español (`es-ES`).
- Reutiliza siempre los componentes maestros nativos de `00_Assets` (`penpot.library.local.components`) antes de redibujar gráficos desde cero.

## 2. Flujo Obligatorio para Procesar `AI_FEEDBACK` (Capa Persistente por Página)
Cada página de Penpot mantiene una capa contenedora superior persistente llamada **`AI_FEEDBACK`** (un `Board` transparente sin relleno ni recorte que cubre el lienzo de trabajo). El usuario dibuja o escribe sus correcciones (preferiblemente cajas `#FF00FF` + texto corto) dentro de `AI_FEEDBACK` sobre cualquier pantalla.

Cuando el usuario pida revisar o aplicar correcciones de `AI_FEEDBACK`, sigue **estrictamente estos 5 pasos en orden**:

### Paso 1 — Detección e inspección visual (`execute_code` + `export_shape`)
- Lee todos los nodos hijos dentro de la capa **`AI_FEEDBACK`** de la página activa mediante `execute_code`:
  1. Texto literal de cada anotación.
  2. Coordenadas absolutas y dimensiones (`x`, `y`, `width`, `height`) de cada caja/flecha/trazo.
  3. Qué *Board(s)* reales de la página intersectan con cada anotación y qué capas concretas quedan debajo.
- Para cada *Board* afectado, exporta un **PNG** con `export_shape` incluyendo las anotaciones visibles de `AI_FEEDBACK` para interpretar visualmente cajas, flechas o tachados (`X`).

### Paso 2 — Clarificación (solo si hay ambigüedad)
- Si una instrucción es genuinamente ambigua o contradice otra anotación, pregunta al usuario antes de borrar elementos complejos.

### Paso 3 — Plan breve de cambios
- Enumera en 3–5 líneas concretas qué cambios vas a aplicar sobre qué tableros y capas exactas.

### Paso 4 — Aplicación limpia y vaciado de `AI_FEEDBACK` (`execute_code`)
- Aplica todas las correcciones sobre los tableros reales respetando los 32 tokens W3C DTCG, proporciones nativas y copy `es-ES`.
- **Borra únicamente el contenido (hijos) dentro de `AI_FEEDBACK`, NUNCA la capa `AI_FEEDBACK` en sí**, dejándola vacía y lista en la parte superior de la página para la siguiente ronda de cambios del usuario.

### Paso 5 — Auto-verificación visual (`export_shape`) y registro
- Una vez vaciada `AI_FEEDBACK` y aplicados los cambios, llama de nuevo a `export_shape` en formato **PNG** sobre cada *Board* modificado.
- Comprueba visualmente que no hay textos cortados, elementos solapados, deformaciones de aspecto ni contrastes pobres. Corrige cualquier fallo detectado antes de responder.
- Registra los cambios aplicados en `docs/history/DESIGN_LOG.md`.

## 3. Protocolo Obligatorio de Bajo Consumo de Tokens y Penpot 2.14/2.15 MCP
Consulta el catálogo exacto de tokens nativos y componentes maestros en `docs/design/PENPOT_MCP_PLAYBOOK.md` antes de crear o editar pantallas. Para maximizar el presupuesto semanal de tokens y la velocidad de iteración en Penpot:
1. **Inspección JSON antes que PNG:** Usa **1 sola consulta compacta en `execute_code`** para leer IDs, coordenadas y textos. Evita exportar PNGs de diagnóstico salvo que haya garabatos `AI_FEEDBACK` o ambigüedad puramente visual.
2. **QA visual selectivo:** Exporta PNGs **solo al final de la ronda** y únicamente de los boards con cambios estructurales o riesgo de solapamiento (máx. 2–4 capturas por turno; no re-exportar pantallas donde solo se borró un texto o un punto).
3. **Mutaciones quirúrgicas + lotes:** Agrupa cambios de una misma página en **1–2 llamadas `execute_code`**. Usa `shape.remove()`, `fills`, `resize()` y `x/y` para cambios simples en formas nativas. **Importante:** nunca desplaces `.y` de nodos `svg-raw` (texto importado de SVG) por separado; si una tarjeta SVG cambia de altura, reemplaza el grupo SVG completo o usa contenedores nativos con Flex Layout (`addFlexLayout()`).
4. **Fuente `sans-serif` siempre desde el primer intento:** En todo `<text>` dentro de `createShapeFromSvg`, usar `font-family="-apple-system, BlinkMacSystemFont, 'Inter', Arial, Helvetica, sans-serif"` (nunca `"Inter"` solo, porque el exportador headless cae a serif) y usar `&#160;` + `dx="2"` antes de `<tspan>` para evitar colapso de espacios.
5. **Palancas Penpot 2.14/2.15 MCP:** Priorizar **Tokens Nativos (`penpot.library.local.tokens`)**, **Componentes Nativos (`component.instance()`)** y **Flex Layout** para reutilizar cabeceras, barras de rango y gráficas sin reenviar SVGs gigantes en cada turno.
6. **Lectura selectiva de logs:** Al arrancar un chat de diseño, leer solo las **últimas 25–30 líneas** de `docs/history/DESIGN_LOG.md` (entradas más recientes en la parte superior).
