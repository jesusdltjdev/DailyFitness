---
description: "Review the persistent AI_FEEDBACK layer of the current Penpot page, apply the changes and empty its content while keeping the layer."
---

1. Inspect the persistent `AI_FEEDBACK` layer on the active Penpot page with `execute_code` to read all its child nodes (literal texts, coordinates and which boards or layers they intersect).
2. For each affected board, export a PNG with `export_shape` (showing the `AI_FEEDBACK` notes) to read boxes, arrows and crossings-out.
3. Apply the requested corrections, respecting the 32 W3C DTCG tokens (`tokens/dailyfitness.tokens.json`), native proportions and `es-ES` copy.
4. Empty all children inside `AI_FEEDBACK` (`child.remove()`) **without deleting the `AI_FEEDBACK` layer**, leaving it clean and ready for the next round.
5. Re-export a PNG of every changed board with `export_shape`, check there are no visual errors, update `docs/history/DESIGN_LOG.md` and give a short summary.
