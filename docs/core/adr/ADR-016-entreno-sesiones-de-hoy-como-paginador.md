# ADR-016: Entreno: sesiones de hoy como paginador

| Campo | Valor |
| :--- | :--- |
| **Estado** | Sustituido en la pestaña Entreno el 2026-12-16 (la pestaña vuelve a mostrar las tarjetas de running y gimnasio por separado); `SessionsPager` se conserva para la tarjeta «Entrenamiento» del Resumen |
| **Fecha** | 2026-12-15 |
| **Responsable** | `jesusdltjdev` |
| **Relación** | `ADR-011`, `ADR-007` |
| **Referencias** | PR #299; `apps/web/src/mobile/tabs/SessionsPager.tsx` |

## 1. Contexto

Un día híbrido puede tener una sesión de carrera y una de gimnasio. La pestaña Entreno las apilaba y repetía la tarjeta «Fuerza» cuando el día era solo de fuerza.

## 2. Decisión

| Tema | Regla |
| :--- | :--- |
| Componente | `SessionsPager`: carrusel horizontal con puntos; recibe `PagerSlide { key, content }` y no conoce el dominio |
| Diapositivas | La tarjeta de gimnasio del *briefing* (`GymBriefCard`, `data-testid="entreno-gym-brief-card"`) y la de carrera, según el día y `profile.hasGymAccess` |
| Día solo de fuerza | Lo presenta únicamente la tarjeta de gimnasio; no hay tarjeta «Fuerza» duplicada |
| Detalle | Abrir el detalle de rutina pasa `routineDetailId` al `setDetail("routines_catalog", …)` y vuelve a Entreno con `returnTo` |
| Datos | Siguen saliendo del *store* conectado a la API (`ADR-011`); el paginador solo cambia la presentación |

## 3. Consecuencias

- Una sola superficie por día, sin duplicados; el contenido deslizable exige alternativa de teclado y objetivos táctiles (cubiertos por `SessionsPager.test.tsx` y la prueba E2E).
- **Sin verificar:** uso en un iPhone real; solo hay pruebas de Vitest y Playwright.
