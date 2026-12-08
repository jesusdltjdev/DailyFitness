import type { RunSample } from "../../api/client";
import { buildTileMapLayout, type GeoPoint, OSM_ATTRIBUTION, OSM_COPYRIGHT_URL } from "./osmTiles";

const WIDTH = 520;
const HEIGHT = 290;
const MARGIN = 16;
const TILE_MARGIN = 24;

function projectLocalPath(points: GeoPoint[]): Array<[number, number]> {
  // A degree of longitude shrinks with latitude.
  const shrink = Math.cos(((points[0]?.lat ?? 0) * Math.PI) / 180);
  const xs = points.map((point) => point.lon * shrink);
  const ys = points.map((point) => -point.lat);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const scale = Math.min(
    (WIDTH - 2 * MARGIN) / (maxX - minX || 1),
    (HEIGHT - 2 * MARGIN) / (maxY - minY || 1),
  );
  return xs.map((x, index) => [
    (WIDTH - (maxX - minX) * scale) / 2 + (x - minX) * scale,
    (HEIGHT - (maxY - minY) * scale) / 2 + ((ys[index] ?? 0) - minY) * scale,
  ]);
}

function RouteOverlay({ path, overTiles }: { path: Array<[number, number]>; overTiles: boolean }) {
  const [start, end] = [path[0], path.at(-1)];
  const polylinePoints = path.map((point) => point.join(",")).join(" ");

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={
        overTiles ? "Recorrido de la carrera sobre mapa de calles" : "Recorrido de la carrera"
      }
      className={
        overTiles ? "relative z-10 block h-full w-full" : "w-full rounded-2xl bg-surface-subtle"
      }
    >
      {overTiles && (
        <polyline
          points={polylinePoints}
          fill="none"
          stroke="white"
          strokeOpacity="0.9"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <polyline
        points={polylinePoints}
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-domain-running-ink"
      />
      <circle
        cx={start?.[0]}
        cy={start?.[1]}
        r="7"
        stroke={overTiles ? "white" : undefined}
        strokeWidth={overTiles ? "2" : undefined}
        className="fill-domain-nutrition"
      />
      <circle
        cx={end?.[0]}
        cy={end?.[1]}
        r="7"
        stroke={overTiles ? "white" : undefined}
        strokeWidth={overTiles ? "2" : undefined}
        className="fill-domain-hr"
      />
    </svg>
  );
}

/**
 * Draws the route locally by default so personal GPS coordinates never leave the app.
 * Street map tiles are opt-in and enabled only for synthetic demo routes.
 */
export function RouteMap({
  series,
  showTiles = false,
}: {
  series: RunSample[];
  showTiles?: boolean;
}) {
  const points = series.flatMap(({ lat, lon }) =>
    lat != null && lon != null ? [{ lat, lon }] : [],
  );
  if (points.length < 2) {
    return (
      <p className="rounded-2xl bg-surface-subtle p-6 text-sm text-text-secondary">
        Esta carrera no tiene recorrido GPS.
      </p>
    );
  }

  if (!showTiles) {
    return <RouteOverlay path={projectLocalPath(points)} overTiles={false} />;
  }

  const layout = buildTileMapLayout(points, {
    width: WIDTH,
    height: HEIGHT,
    margin: TILE_MARGIN,
  });

  return (
    <figure className="overflow-hidden rounded-2xl border border-border-hairline bg-surface-subtle">
      <div
        className="relative w-full overflow-hidden"
        style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
          {layout.tiles.map((tile) => (
            <img
              key={tile.key}
              src={tile.url}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
              style={{
                left: `${tile.leftPct}%`,
                top: `${tile.topPct}%`,
                width: `calc(${tile.widthPct}% + 0.5px)`,
                height: `calc(${tile.heightPct}% + 0.5px)`,
              }}
              className="absolute block max-w-none"
            />
          ))}
        </div>
        <RouteOverlay path={layout.points} overTiles />
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border-hairline bg-surface-subtle px-3 py-1.5 text-xs text-text-secondary">
        <span>Mapa de calles (solo demo)</span>
        <a
          href={OSM_COPYRIGHT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded underline underline-offset-2 hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          {OSM_ATTRIBUTION}
          <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>
      </figcaption>
    </figure>
  );
}
