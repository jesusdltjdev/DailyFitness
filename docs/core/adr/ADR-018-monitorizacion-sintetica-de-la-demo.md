# ADR-018: Monitorización sintética de la demo pública

| Campo | Valor |
| :--- | :--- |
| **Estado** | Aceptado |
| **Fecha** | 2026-12-15 |
| **Responsable** | `jesusdltjdev` |
| **Relación** | `ADR-004`, `ADR-006`, `ADR-014` |
| **Referencias** | PR #287; `.github/workflows/synthetic-monitoring.yml`; `tools/smoke-prod.sh` |

## 1. Contexto

La demo pública está en Vercel Hobby y Neon Free (`ADR-004`), que escala a cero. Sin vigilancia, una caída o una demo vacía solo se descubre cuando alguien la abre.

## 2. Decisión

| Tema | Regla |
| :--- | :--- |
| Planificación | Flujo de GitHub Actions cada 6 horas (`17 */6 * * *`) y a demanda. Mejor esfuerzo, no un SLA: GitHub puede retrasar las ejecuciones programadas |
| Comprobaciones | `tools/smoke-prod.sh` (POSIX `sh` + `curl`, sin secretos): los `GET` reintentan con espera hasta `WARMUP_SECONDS` (60 s) por el arranque en frío de Neon |
| Presupuesto | Exactamente **una** petición `POST` a `prescribe-demo` por ejecución, nunca repetida ni en bucle, para no agotar el presupuesto de `ADR-014` |
| Fallo | Línea `FAIL step=… reason=…` en `stderr`; el trabajo `report` abre, actualiza o cierra una incidencia (`issues: write`) |
| Permisos | `contents: read`; el resto solo en el trabajo de informe |

## 3. Consecuencias

- Un fallo visible en una incidencia en pocas horas, sin servicios externos.
- Cada ejecución gasta una reserva de demo (4 ejecuciones al día) y sale de IP compartidas de GitHub, así que podría consumir el ámbito de esa IP. **Sin verificar** cómo interactúa con el tope por IP en producción.
- No mide latencia ni disponibilidad como un servicio de pago.
