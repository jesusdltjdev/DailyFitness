import type { BiometricsOverview } from "../../api/client";
import { BAND, type Band } from "../../components/RangeLabel";
import { formatSleep } from "../summary/format";

export type Night = BiometricsOverview["nights"][number];

export const shortDate = (isoDate: string) =>
  new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );

const WIDTH = 320;
const HEIGHT = 120;

function Axis({ nights }: { nights: Night[] }) {
  return (
    <div
      aria-hidden="true"
      className="tabular-nums mt-1 flex justify-between text-xs text-text-muted"
    >
      <span>{shortDate(nights[0]?.date ?? "")}</span>
      <span>{shortDate(nights.at(-1)?.date ?? "")}</span>
    </div>
  );
}

export const SLEEP_RANGE: Record<Band, string> = {
  green: "En tu objetivo",
  amber: "Por debajo de tu objetivo",
  red: "Noche muy corta",
};

export function SleepChart({
  nights,
  target,
  short,
}: {
  nights: Night[];
  target: number;
  short: number;
}) {
  const max = Math.max(target, ...nights.map((n) => n.sleep_hours ?? 0)) * 1.08;
  const slot = WIDTH / nights.length;
  const y = (hours: number) => HEIGHT - (hours / max) * HEIGHT;
  const describe = (n: Night) => {
    if (n.sleep_hours == null) return "sin registro";
    const range = n.sleep_band ? `, ${SLEEP_RANGE[n.sleep_band].toLowerCase()}` : "";
    return `${formatSleep(n.sleep_hours)}${range}`;
  };
  const label = nights.map((n) => `${shortDate(n.date)}: ${describe(n)}`).join("; ");

  return (
    <figure>
      <svg
        role="img"
        aria-label={`Horas de sueño por noche. ${label}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
      >
        {nights.map((n, index) =>
          n.sleep_hours == null ? null : (
            <rect
              key={n.date}
              x={index * slot + slot * 0.2}
              y={y(n.sleep_hours)}
              width={slot * 0.6}
              height={HEIGHT - y(n.sleep_hours)}
              rx={Math.min(4, slot * 0.3)}
              className={n.sleep_band ? BAND[n.sleep_band].fill : "fill-domain-sleep"}
            />
          ),
        )}
        <line
          x1="0"
          x2={WIDTH}
          y1={y(target)}
          y2={y(target)}
          strokeDasharray="4 4"
          className="stroke-domain-sleep"
        />
        <line
          x1="0"
          x2={WIDTH}
          y1={y(short)}
          y2={y(short)}
          strokeDasharray="1 3"
          className="stroke-text-secondary"
        />
      </svg>
      <Axis nights={nights} />
      <figcaption className="mt-2 text-xs text-text-secondary">
        Verde: llega a tu objetivo de {formatSleep(target)} (línea discontinua). Ámbar: por debajo.
        Rojo: menos de {formatSleep(short)} (línea de puntos).
      </figcaption>
    </figure>
  );
}

/** Daily values as a line (or dots) over an optional reference band. */
export function TrendChart({
  nights,
  field,
  label,
  unit,
  band,
  colorClass,
  connect = false,
}: {
  nights: Night[];
  field: "hrv_ms" | "hr_rest_bpm";
  label: string;
  unit: string;
  band?: number[] | null;
  colorClass: string;
  connect?: boolean;
}) {
  const points = nights.flatMap((n, index) => {
    const value = n[field];
    return value == null ? [] : [{ index, value, date: n.date }];
  });
  if (points.length === 0) {
    return <p className="text-sm text-text-secondary">Sin registros en este periodo.</p>;
  }
  const values = [...points.map((p) => p.value), ...(band ?? [])];
  const low = Math.min(...values) - 3;
  const span = Math.max(...values) + 3 - low;
  const x = (index: number) => ((index + 0.5) / nights.length) * WIDTH;
  const y = (value: number) => HEIGHT - ((value - low) / span) * HEIGHT;
  const text = points.map((p) => `${shortDate(p.date)}: ${Math.round(p.value)} ${unit}`).join("; ");

  return (
    <figure>
      <svg
        role="img"
        aria-label={`${label}. ${text}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className={`w-full ${colorClass}`}
      >
        {band?.[0] != null && band[1] != null && (
          <rect
            x="0"
            width={WIDTH}
            y={y(band[1])}
            height={y(band[0]) - y(band[1])}
            fill="currentColor"
            opacity="0.1"
          />
        )}
        {connect && (
          <polyline
            points={points.map((p) => `${x(p.index)},${y(p.value)}`).join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        )}
        {points.map((p) => (
          <circle key={p.date} cx={x(p.index)} cy={y(p.value)} r="3.5" fill="currentColor" />
        ))}
      </svg>
      <Axis nights={nights} />
    </figure>
  );
}
