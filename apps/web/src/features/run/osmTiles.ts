export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface TilePlacement {
  key: string;
  url: string;
  z: number;
  x: number;
  y: number;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

export interface TileMapLayout {
  zoom: number;
  tiles: TilePlacement[];
  points: Array<[number, number]>;
}

export const OSM_TILE_ORIGIN = "https://tile.openstreetmap.org";
export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
export const OSM_ATTRIBUTION = "© OpenStreetMap contributors";

const TILE_SIZE = 256;
const MIN_ZOOM = 1;
// Sensible max zoom per OSM tile usage policy: street/park detail without excessive requests.
export const MAX_ZOOM = 16;
const MAX_MERCATOR_LAT = 85.05112878;

/** Projects WGS84 coordinates onto the normalized [0, 1] x [0, 1] Web Mercator plane. */
function projectUnit(point: GeoPoint): [number, number] {
  const clampedLat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, point.lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const x = (point.lon + 180) / 360;
  const y = (1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2;
  return [x, y];
}

/**
 * Computes the minimal OpenStreetMap tile grid and aligned viewport coordinates for a route.
 * Only tiles intersecting the visible viewport are included (no prefetching or off-screen buffer).
 */
export function buildTileMapLayout(
  routePoints: GeoPoint[],
  viewport: { width: number; height: number; margin: number },
): TileMapLayout {
  const { width, height, margin } = viewport;
  const projected = routePoints.map(projectUnit);

  let minUx = Number.POSITIVE_INFINITY;
  let maxUx = Number.NEGATIVE_INFINITY;
  let minUy = Number.POSITIVE_INFINITY;
  let maxUy = Number.NEGATIVE_INFINITY;
  for (const [ux, uy] of projected) {
    if (ux < minUx) minUx = ux;
    if (ux > maxUx) maxUx = ux;
    if (uy < minUy) minUy = uy;
    if (uy > maxUy) maxUy = uy;
  }

  const usableW = Math.max(1, width - 2 * margin);
  const usableH = Math.max(1, height - 2 * margin);
  const spanUx = maxUx - minUx;
  const spanUy = maxUy - minUy;

  let zoom = MIN_ZOOM;
  for (let candidate = MAX_ZOOM; candidate >= MIN_ZOOM; candidate--) {
    const worldPx = TILE_SIZE * 2 ** candidate;
    if (spanUx * worldPx <= usableW && spanUy * worldPx <= usableH) {
      zoom = candidate;
      break;
    }
  }

  const tileCount = 2 ** zoom;
  const worldPx = TILE_SIZE * tileCount;
  const centerWx = ((minUx + maxUx) / 2) * worldPx;
  const centerWy = ((minUy + maxUy) / 2) * worldPx;

  const originWx = centerWx - width / 2;
  const maxOriginY = Math.max(0, worldPx - height);
  const originWy = Math.max(0, Math.min(maxOriginY, centerWy - height / 2));

  const points: Array<[number, number]> = projected.map(([ux, uy]) => [
    ux * worldPx - originWx,
    uy * worldPx - originWy,
  ]);

  const minTileX = Math.floor(originWx / TILE_SIZE);
  const maxTileX = Math.floor((originWx + width - 1e-6) / TILE_SIZE);
  const minTileY = Math.max(0, Math.floor(originWy / TILE_SIZE));
  const maxTileY = Math.min(tileCount - 1, Math.floor((originWy + height - 1e-6) / TILE_SIZE));

  const widthPct = (TILE_SIZE / width) * 100;
  const heightPct = (TILE_SIZE / height) * 100;

  const tiles: TilePlacement[] = [];
  for (let ty = minTileY; ty <= maxTileY; ty++) {
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      const wrappedX = ((tx % tileCount) + tileCount) % tileCount;
      tiles.push({
        key: `${zoom}/${tx}/${ty}`,
        url: `${OSM_TILE_ORIGIN}/${zoom}/${wrappedX}/${ty}.png`,
        z: zoom,
        x: wrappedX,
        y: ty,
        leftPct: ((tx * TILE_SIZE - originWx) / width) * 100,
        topPct: ((ty * TILE_SIZE - originWy) / height) * 100,
        widthPct,
        heightPct,
      });
    }
  }

  return { zoom, tiles, points };
}
