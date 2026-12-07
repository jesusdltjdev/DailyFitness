import type { RunSample } from "../../api/client";
import { Card } from "../summary/Card";

export interface Stat {
  label: string;
  value: string;
}

export function Stats({ stats }: { stats: Stat[] }) {
  return (
    <dl className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
      {stats.map((stat) => (
        <div key={stat.label} className="rounded-xl bg-surface-subtle p-3">
          <dt className="text-xs font-semibold uppercase text-text-muted">{stat.label}</dt>
          <dd className="tabular-nums mt-1 text-lg font-semibold">{stat.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One measurement of the run against distance. Hidden when the watch did not record it. */
export function SeriesCard({
  title,
  unit,
  series,
  read,
  format = (value) => String(Math.round(value)),
  higherIsLower = false,
  colorClass,
  stats,
}: {
  title: string;
  unit: string;
  series: RunSample[];
  read: (sample: RunSample) => number | null | undefined;
  format?: (value: number) => string;
  /** Pace: the faster (smaller) value goes on top. */
  higherIsLower?: boolean;
  colorClass: string;
  stats: Stat[];
}) {
  const points = series.flatMap((sample) => {
    const value = read(sample);
    return value == null ? [] : [{ x: sample.distance_m, value }];
  });
  if (points.length < 2) return null;

  const values = points.map((point) => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const total = points.at(-1)?.x || 1;
  const y = (value: number) => {
    const share = high === low ? 0.5 : (value - low) / (high - low);
    return 5 + (higherIsLower ? share : 1 - share) * 90;
  };
  const [top, bottom] = higherIsLower ? [low, high] : [high, low];

  return (
    <Card title={title} titleClass={colorClass} aside={unit}>
      <div className="flex gap-2">
        <svg
          viewBox="0 0 300 100"
          preserveAspectRatio="none"
          role="img"
          aria-label={`${title}: de ${format(low)} a ${format(high)} ${unit}`}
          className={`h-28 min-w-0 flex-1 ${colorClass}`}
        >
          <polyline
            points={points.map((p) => `${(p.x / total) * 300},${y(p.value)}`).join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div
          aria-hidden="true"
          className="tabular-nums flex flex-col justify-between text-xs text-text-muted"
        >
          <span>{format(top)}</span>
          <span>{format(bottom)}</span>
        </div>
      </div>
      <Stats stats={stats} />
    </Card>
  );
}
