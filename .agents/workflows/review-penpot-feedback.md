---
description: "Revisa la capa AI_FEEDBACK en el board actual de Penpot, interpreta los garabatos y aplica los cambios."
---

1. Inspecciona la página activa en Penpot y detecta todos los boards que contengan una capa o grupo visible llamado `AI_FEEDBACK`.
2. Para cada board encontrado, exporta un PNG con `export_shape` (con `AI_FEEDBACK` visible) y ejecuta `execute_code` para leer textos literales y coordenadas de intersección con las capas inferiores.
3. Aplica las correcciones solicitadas respetando `docs/frontend/04-UI_UX_GUIDELINES.md`.
4. Archiva y oculta la capa `AI_FEEDBACK` como `AI_FEEDBACK_DONE_[YYYYMMDD_HHMM]` (`visible = false`).
5. Exporta de nuevo un PNG del board limpio con `export_shape`, verifica que no haya errores visuales, actualiza `docs/history/DESIGN_LOG.md` y presenta un resumen corto de los cambios aplicados.
