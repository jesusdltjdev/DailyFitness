import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { WeightHistory } from "../../api/client";
import { shortDate } from "../health/charts";
import { number } from "./format";

export type Measure = "weight_kg" | "body_fat_pct";

const SERIES: Record<Measure, { label: string; unit: string; color: string }> = {
  weight_kg: { label: "Peso", unit: "kg", color: "var(--color-domain-running)" },
  body_fat_pct: {
    label: "Grasa corporal",
    unit: "%",
    color: "var(--color-domain-nutrition-ink)",
  },
};

const dayOf = (time: number) => shortDate(new Date(time).toISOString().slice(0, 10));

/** History of one measure; days are spaced by their real distance in time. */
export function WeightChart({
  entries,
  measure,
}: {
  entries: WeightHistory["entries"];
  measure: Measure;
}) {
  const { label, unit, color } = SERIES[measure];
  const points = entries
    .filter((entry) => entry[measure] != null)
    .map((entry) => ({
      day: entry.measured_on,
      time: Date.parse(entry.measured_on),
      value: entry[measure],
    }));
  const text = (value: number) => `${number.format(value)} ${unit}`;

  return (
    <>
      <div className="h-52" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, left: 8 }}>
            <XAxis
              dataKey="time"
              type="number"
              domain={["dataMin", "dataMax"]}
              tickFormatter={dayOf}
              fontSize={11}
              minTickGap={24}
            />
            <YAxis
              orientation="right"
              width={36}
              fontSize={11}
              allowDecimals={false}
              domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]}
            />
            <Tooltip
              labelFormatter={(time) => dayOf(Number(time))}
              formatter={(value) => [text(Number(value)), label]}
            />
            <Line
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              dot={{ r: 4 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="sr-only" aria-label={`Historial de ${label.toLowerCase()}`}>
        {points.map((point) => (
          <li key={point.day}>
            {shortDate(point.day)}: {text(Number(point.value))}
          </li>
        ))}
      </ul>
    </>
  );
}
