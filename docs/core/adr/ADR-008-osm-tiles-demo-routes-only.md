# ADR-008: Teselas de OpenStreetMap únicamente para rutas Demo (privacidad GPS)

- **Estado:** Sustituido por `ADR-011`: la vista de escritorio y sus teselas OSM se retiraron en `v0.5.0`; la maqueta móvil no carga teselas de mapas. Se conserva como registro histórico.
- **Fecha:** 2026-12-08
- **Responsable:** `jesusdltjdev`
- **Referencias:** PR #99 (`feat(web): render OpenStreetMap street tiles under demo run routes only`), `docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md`, `apps/web/src/features/run/osmTiles.ts`, `apps/web/vercel.json`, `README.md`.

## Contexto

El detalle de carrera (`Carreras`) representaba la ruta GPS como una polilínea SVG sobre fondo liso. Añadir un mapa de calles bajo el trazado mejora la comprensión visual de las carreras sintéticas de la demo pública, pero solicitar teselas raster a un servidor externo para las carreras reales del perfil personal (`personal-garmin`) revelaría las coordenadas aproximadas, la zona de residencia y las rutinas del usuario a un tercero.

## Decisión

Mostrar teselas raster de **OpenStreetMap** (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) debajo del recorrido SVG **solo en perfiles Demo**, manteniendo el dibujo SVG 100 % local para el perfil personal:

- **Sin nuevas dependencias:** `apps/web/src/features/run/osmTiles.ts` calcula la proyección Web Mercator y alinea únicamente las teselas visibles del *bounding box* (zoom máximo 16, entre 4 y 9 teselas, sin precarga ni parámetros de invalidación).
- **Puerta de privacidad en profundidad:** `RouteMap` y `RunDetailView` fijan `showTiles = false` por defecto; `App.tsx` solo lo habilita si `activeProfile?.is_demo === true` y `RunView` exige además `userId.startsWith("demo-")`. En el perfil personal no se construye ni solicita ninguna URL de teselas.
- **CSP y atribución:** `apps/web/vercel.json` autoriza `https://tile.openstreetmap.org` exclusivamente en `img-src` (con `Referrer-Policy: strict-origin-when-cross-origin`), y la tarjeta incluye la atribución accesible `© OpenStreetMap contributors` enlazada a la licencia de OSM.

## Alternativas

| Alternativa | Motivo de descarte |
| :--- | :--- |
| **Cargar teselas OSM también en `personal-garmin`** | Filtraría coordenadas GPS reales del propietario a servidores de terceros, vulnerando el principio de privacidad local del perfil personal. |
| **Integrar una librería completa de mapas (Leaflet / MapLibre)** | Añade dependencias y peso al *bundle* innecesarios para un mapa de detalle estático sobre un SVG ya existente. |
| **No mostrar mapa de calles en ningún perfil** | Empeora la lectura visual de las carreras sintéticas en la demo pública sin beneficio adicional de privacidad. |

## Consecuencias

- **Positivas:** mejora visual en la demo pública con cero dependencias adicionales, cumplimiento estricto de CSP y garantía comprobada por tests unitarios y E2E de que ninguna carrera personal contacta con terceros.
- **Compromisos:** la demo pública depende de la disponibilidad y política de uso de `tile.openstreetmap.org` desde el navegador del visitante; si la app móvil final (`ADR-003`) incorpora mapas sobre rutas reales, deberá evaluarse un proveedor propio o un contrato de encargado conforme a `doc 09`.
