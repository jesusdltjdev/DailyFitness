import type { WeekSummary } from "../../api/client";
import { Card } from "../summary/Card";
import { formatDay, formatInteger, formatSleep, weekOf } from "../summary/format";

const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"];

const shortDay = (isoDate: string) =>
  new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-surface-subtle p-4">
      <dt className="text-xs font-semibold uppercase text-text-secondary">{label}</dt>
      <dd className="tabular-nums mt-2 text-2xl font-semibold">{value}</dd>
      {note && <dd className="mt-1 text-xs text-text-secondary">{note}</dd>}
    </div>
  );
}

export function WeekPanel({ week, asOf }: { week: WeekSummary; asOf: string }) {
  const kinds = [
    week.running_sessions ? `${week.running_sessions} carrera` : null,
    week.strength_sessions ? `${week.strength_sessions} fuerza` : null,
    week.other_sessions ? `${week.other_sessions} otras` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const active = new Set(week.active_dates);

  return (
    <Card
      title="Resumen semanal"
      className="xl:col-span-2"
      aside={`Del ${shortDay(week.start)} al ${shortDay(week.end)}`}
    >
      <dl className="grid grid-cols-2 gap-3">
        <Tile label="Sesiones" value={String(week.sessions)} note={kinds} />
        <Tile
          label="Distancia"
          value={
            week.running_distance_m == null
              ? "—"
              : `${(week.running_distance_m / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} km`
          }
          note="Carrera"
        />
        <Tile label="Carga" value={formatInteger(week.training_load_au)} note="Duración × sRPE" />
        <Tile
          label="Sueño medio"
          value={week.sleep_avg_hours == null ? "—" : formatSleep(week.sleep_avg_hours)}
          note={
            week.sleep_efficiency_avg_pct == null
              ? undefined
              : `Eficiencia media ${Math.round(week.sleep_efficiency_avg_pct)} %`
          }
        />
      </dl>
      <h3 className="mt-5 mb-3 text-sm font-semibold">Días con sesión</h3>
      <ol className="flex justify-between gap-1">
        {weekOf(asOf).map((date, index) => (
          <li key={date} className="text-center">
            <span
              aria-hidden="true"
              className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                active.has(date)
                  ? "bg-domain-nutrition text-white"
                  : "bg-surface-subtle text-text-tertiary"
              } ${date === asOf ? "ring-2 ring-domain-running" : ""}`}
            >
              {active.has(date) ? "✓" : date > asOf ? "" : "–"}
            </span>
            <span aria-hidden="true" className="mt-1 block text-xs font-semibold">
              {WEEKDAYS[index]}
            </span>
            <span className="sr-only">
              {formatDay(date)}: {active.has(date) ? "con sesión" : "sin sesión"}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
