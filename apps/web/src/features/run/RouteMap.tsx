import type { RunSample } from "../../api/client";

const WIDTH = 520;
const HEIGHT = 290;
const MARGIN = 16;

/** The route's own shape, drawn locally: coordinates are never sent to a map service. */
export function RouteMap({ series }: { series: RunSample[] }) {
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
  const path = xs.map((x, index) => [
    (WIDTH - (maxX - minX) * scale) / 2 + (x - minX) * scale,
    (HEIGHT - (maxY - minY) * scale) / 2 + ((ys[index] ?? 0) - minY) * scale,
  ]);
  const [start, end] = [path[0], path.at(-1)];

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label="Recorrido de la carrera"
      className="w-full rounded-2xl bg-surface-subtle"
    >
      <polyline
        points={path.map((point) => point.join(",")).join(" ")}
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-domain-running-ink"
      />
      <circle cx={start?.[0]} cy={start?.[1]} r="7" className="fill-domain-nutrition" />
      <circle cx={end?.[0]} cy={end?.[1]} r="7" className="fill-domain-hr" />
    </svg>
  );
}
