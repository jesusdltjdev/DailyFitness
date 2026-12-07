import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Progression } from "../../api/client";
import { shortDate } from "../health/charts";
import { Card } from "../summary/Card";
import { decimal } from "./format";

export function RunningVolumeCard({ weeks }: { weeks: Progression["running_weeks"] }) {
  const current = weeks.at(-1);
  const hasRuns = weeks.some((week) => week.runs > 0);

  return (
    <Card
      title="Volumen semanal de running"
      titleClass="text-domain-running-ink"
      aside="Últimas 6 semanas"
    >
      {!hasRuns || !current ? (
        <p className="text-sm text-text-secondary">Sin carreras en las últimas 6 semanas.</p>
      ) : (
        <>
          <p className="tabular-nums text-3xl font-semibold text-text-primary">
            {decimal(current.distance_km)}
            <span className="ml-1 text-sm font-medium text-text-secondary">km esta semana</span>
          </p>
          <div className="mt-3 h-40" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeks}>
                <XAxis dataKey="week_start" tickFormatter={shortDate} fontSize={11} />
                <YAxis orientation="right" width={32} fontSize={11} />
                <Tooltip
                  labelFormatter={(day) => `Semana del ${shortDate(String(day))}`}
                  formatter={(km) => [`${decimal(Number(km))} km`, "Distancia"]}
                />
                <Bar dataKey="distance_km" fill="var(--color-domain-running)" radius={6} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="sr-only">
            {weeks.map((week) => (
              <li key={week.week_start}>
                Semana del {shortDate(week.week_start)}: {decimal(week.distance_km)} km
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
