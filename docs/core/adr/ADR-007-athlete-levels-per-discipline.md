# ADR-007: Niveles de atleta por disciplina con cambios automáticos y deshacer

- **Estado:** Aceptado
- **Fecha:** 2026-12-08
- **Responsable:** `jesusdltjdev`
- **Referencias:** PR #100 (`feat(api): athlete levels per discipline with automatic changes and undo`), PR #101 (`feat(web): athlete levels per discipline, auto-change notice, and first-use card`), `docs/core/11-ATHLETE_LEVELS_RESEARCH.md` (§6), `docs/core/02-DOMAIN_MATH_ENGINE.md`, `docs/core/10-STRUCTURED_TRAINING_PLAN.md`, `apps/api/app/domain/athlete_level.py`, migración `011_athlete_levels.sql`.

## Contexto

La aplicación solo registraba si el corredor era principiante (`PUT /runner-level`, limitado a evitar que la deriva `Pa:Hr` restringiese la intensidad). La investigación de `doc 11` mostró que la experiencia en carrera y en fuerza es específica de cada disciplina y que el plan de 4 semanas (`RF-14`) necesitaba adaptar frecuencia, volumen, intensidad y plantillas de forma determinista y sin relajar los *guardrails*. El 2026-12-08 el propietario tomó las decisiones finales recogidas en `doc 11` §6.

## Decisión

Implementar **tres niveles** (`beginner`, `intermediate`, `experienced`) **independientes para carrera y fuerza**, con evaluación determinista por constancia, aviso en interfaz y reversión en un toque:

- **Persistencia (`011_athlete_levels.sql`):** añade `strength_level` y, por disciplina, la fecha, el origen (`manual`/`auto`) y el nivel anterior del último cambio. `NULL` se interpreta como `experienced` para compatibilidad retroactiva.
- **Reglas puras (`app/domain/athlete_level.py`):**
  - Subida a `intermediate`: ≥ 20 de las últimas 26 semanas con 2+ sesiones (en carrera, además ≥ 4 carreras de ≥ 30 min en las últimas 4 semanas). Nunca se sube por ritmo ni por kilos.
  - Subida a `experienced`: cumplir la regla semanal en cada uno de los 6 bloques de 26 semanas de las últimas 156 semanas.
  - Bajada: solo con 0 sesiones en 26 semanas **y** biometría en ≥ 75 % de esos días; la falta de datos nunca baja el nivel. Una pausa de 4+ semanas activa 2 semanas de modo regreso sin cambiar el nivel.
  - Enfriamiento y prioridad: sin cambios automáticos durante 12 semanas tras cualquier cambio; la elección manual siempre prevalece; deshacer cuenta como manual.
- **API e interfaz (PR #100, PR #101):** `GET /api/v1/users/{id}/levels`, `PUT /api/v1/users/{id}/levels/{discipline}` (enumerado cerrado, solo perfil personal) y `POST /api/v1/users/{id}/levels/{discipline}/undo` (`409` si el último cambio no fue automático), sustituyendo a `PUT /runner-level`. En `apps/web` se añaden `AthleteLevelsCard`, el aviso `AutoLevelNotice` con botón **Deshacer** y la tarjeta de primer uso en perfil personal (`FirstUseLevelsCard`).
- **Tope de sesión y Demo:** se aplica en todos los niveles el tope de duración ≤ 110 % de la carrera más larga de los últimos 30 días, sin relajar ningún *guardrail* de seguridad. Los perfiles Demo tienen nivel fijo (`demo-optimo` y `demo-fatiga` en `experienced`, `demo-doble` en `intermediate`) sin evaluación automática.

## Alternativas

| Alternativa | Motivo de descarte |
| :--- | :--- |
| **Dos niveles (`beginner` / `experienced`)** *(recomendación inicial en `doc 11` §0)* | Descartada por el propietario el 2026-12-08 para escalonar mejor volumen, series y carga de fuerza entre iniciación y experiencia prolongada. |
| **Un único nivel global para carrera y fuerza** | Ignora que un atleta híbrido puede tener años de experiencia corriendo y ser principiante en gimnasio, o viceversa. |
| **Proponer el cambio y esperar confirmación antes de aplicarlo** | Descartada por el propietario frente a aplicar el ajuste automáticamente con aviso claro y botón de deshacer inmediato. |

## Consecuencias

- **Positivas:** planes, sesiones y *fallback* se adaptan por disciplina sin romper el determinismo ni la frontera no-MDR, y el usuario mantiene el control total mediante selección manual y *undo*.
- **Compromisos:** evaluar `experienced` requiere una consulta de historial de hasta 156 semanas (independiente de `LOOKBACK_DAYS` de 28 días) y los parámetros numéricos de `intermediate` son propuestas internas `[P]` pendientes de validación con cohortes reales.
