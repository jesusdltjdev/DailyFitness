---
description: "Revisa la capa persistente AI_FEEDBACK de la página actual en Penpot, aplica los cambios y vacía su contenido manteniendo la capa."
---

1. Inspecciona la capa persistente `AI_FEEDBACK` en la página activa de Penpot mediante `execute_code` para leer todos sus nodos hijos (textos literales, coordenadas y qué tableros/capas intersectan).
2. Para cada tablero afectado, exporta un PNG con `export_shape` (mostrando las anotaciones de `AI_FEEDBACK`) para interpretar visualmente cajas, flechas y tachados.
3. Aplica las correcciones solicitadas respetando los 32 tokens W3C DTCG (`tokens/dailyfitness.tokens.json`), proporciones nativas y copy `es-ES`.
4. Vacía todos los hijos dentro de `AI_FEEDBACK` (`child.remove()`) **sin eliminar la capa `AI_FEEDBACK`**, dejándola limpia y lista para la siguiente ronda.
5. Re-exporta un PNG de cada tablero modificado con `export_shape`, verifica que no haya errores visuales, actualiza `docs/history/DESIGN_LOG.md` y presenta un resumen breve.
