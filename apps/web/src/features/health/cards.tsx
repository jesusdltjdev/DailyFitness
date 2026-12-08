import type { BiometricsOverview } from "../../api/client";
import { type Band, RangeLabel } from "../../components/RangeLabel";
import { Card } from "../summary/Card";
import { formatSleep } from "../summary/format";
import { HRV_STATUS } from "../summary/RecoveryCards";
import { type Night, SLEEP_RANGE, SleepChart, TrendChart } from "./charts";
import { decimal } from "./format";

interface RangeProps {
  data: BiometricsOverview;
  days: number;
  title: string;
}

const signed = (value: number) => `${value > 0 ? "+" : ""}${decimal(value)}`;

function Headline({ value, unit }: { value: string; unit?: string }) {
  return (
    <p className="tabular-nums mb-3 text-4xl font-bold tracking-tight">
      {value}
      {unit && <span className="ml-1 text-base font-medium text-text-secondary">{unit}</span>}
    </p>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] bg-surface-subtle p-3">
      <dt className="text-xs font-semibold uppercase text-text-secondary">{label}</dt>
      <dd className="tabular-nums mt-1 text-lg font-semibold">{value}</dd>
    </div>
  );
}

/** Math engine section 2.8. No range while calibrating. */
const HRV_BAND: Record<BiometricsOverview["hrv"]["hrv_status"], Band | null> = {
  calibrating: null,
  optimal: "green",
  suppressed_moderate: "amber",
  suppressed_critical: "red",
  parasympathetic_saturation_alert: "amber",
};

const HR_REST_RANGE: Record<Band, string> = {
  green: "En tu rango habitual",
  amber: "Algo elevada",
  red: "Muy elevada",
};

const STAGES = [
  { label: "Profundo", field: "sleep_deep_min" },
  { label: "REM", field: "sleep_rem_min" },
  { label: "Ligero", field: "sleep_light_min" },
  { label: "Despierto", field: "sleep_awake_min" },
] as const;

/** Local wall-clock time as the watch recorded it. */
const clock = (moment: string) => moment.slice(11, 16);

function SleepStages({ night }: { night: Night | undefined }) {
  if (STAGES.every(({ field }) => night?.[field] == null)) {
    return <p className="mt-3 text-sm text-text-secondary">Sin fases de sueño de anoche.</p>;
  }
  return (
    <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {STAGES.map(({ label, field }) => {
        const minutes = night?.[field];
        return (
          <Stat
            key={field}
            label={label}
            value={minutes == null ? "—" : formatSleep(minutes / 60)}
          />
        );
      })}
    </dl>
  );
}

export function SleepTrendCard({ data, days, title }: RangeProps) {
  const nights = data.nights.slice(-days);
  const today = nights.at(-1);
  const average = data.trends.sleep_avg_7d_hours;
  const recorded = nights.some((n) => n.sleep_hours != null);
  const night = [
    today?.sleep_start_local && today.sleep_end_local
      ? `${clock(today.sleep_start_local)} – ${clock(today.sleep_end_local)}`
      : null,
    today?.sleep_efficiency_pct != null
      ? `Eficiencia ${Math.round(today.sleep_efficiency_pct)} %`
      : null,
  ].filter(Boolean);

  return (
    <Card
      title={title}
      titleClass="text-domain-sleep"
      aside={average != null && `Media 7 días ${formatSleep(average)}`}
    >
      {recorded ? (
        <>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Headline value={today?.sleep_hours == null ? "—" : formatSleep(today.sleep_hours)} />
            {today?.sleep_score != null && (
              <p className="tabular-nums rounded-full bg-surface-subtle px-4 py-1.5 text-sm font-semibold text-domain-sleep">
                Puntuación {today.sleep_score}/100
              </p>
            )}
          </div>
          {today?.sleep_band && (
            <p className="mb-2">
              <RangeLabel band={today.sleep_band}>{SLEEP_RANGE[today.sleep_band]}</RangeLabel>
            </p>
          )}
          {night.length > 0 && (
            <p className="tabular-nums mb-3 text-sm text-text-secondary">{night.join(" · ")}</p>
          )}
          <SleepChart
            nights={nights}
            target={data.target_sleep_hours}
            short={data.short_sleep_hours}
          />
          <SleepStages night={today} />
        </>
      ) : (
        <p className="text-sm text-text-secondary">Sin registros de sueño en este periodo.</p>
      )}
    </Card>
  );
}

export function HrvTrendCard({
  data,
  days,
  title,
  detailed = false,
}: RangeProps & { detailed?: boolean }) {
  const nights = data.nights.slice(-days);
  const today = nights.at(-1)?.hrv_ms;
  const { hrv_avg_7d_ms: average, hrv_peak_30d_ms: peak, hrv_band_ms: band } = data.trends;
  const status = HRV_STATUS[data.hrv.hrv_status];
  const rangeBand = HRV_BAND[data.hrv.hrv_status];
  const range = band && `${Math.round(band[0] ?? 0)}–${Math.round(band[1] ?? 0)} ms`;
  const ms = (value: number | null) => (value == null ? "—" : `${Math.round(value)} ms`);

  return (
    <Card
      title={title}
      titleClass="text-domain-running-ink"
      aside={
        rangeBand ? (
          <RangeLabel band={rangeBand}>{status.label}</RangeLabel>
        ) : (
          <span className={`font-semibold ${status.className}`}>{status.label}</span>
        )
      }
    >
      <Headline value={today == null ? "—" : String(Math.round(today))} unit="ms" />
      {data.hrv.low_confidence && (
        <p className="mb-3 text-sm text-text-secondary">
          Poco fiable: menos de 4 noches con VHR en los últimos 7 días.
        </p>
      )}
      <TrendChart
        nights={nights}
        field="hrv_ms"
        label="VHR nocturna"
        unit="ms"
        band={band}
        colorClass="text-domain-running"
      />
      <dl className={`mt-3 grid gap-2 ${detailed ? "grid-cols-3" : "grid-cols-2"}`}>
        <Stat label="Media 7 días" value={ms(average)} />
        {detailed && <Stat label="Pico 30 días" value={ms(peak)} />}
        <Stat label="Basal" value={range ?? "Calibrando"} />
      </dl>
    </Card>
  );
}

export function RestingHrCard({ data, days, title }: RangeProps) {
  const nights = data.nights.slice(-days);
  const today = nights.at(-1)?.hr_rest_bpm;
  const {
    hr_rest_avg_30d_bpm: average,
    hr_rest_delta_bpm: delta,
    hr_rest_range_30d_bpm: range,
    hr_rest_band: band,
  } = data.trends;

  return (
    <Card title={title} titleClass="text-domain-hr">
      <Headline value={today == null ? "—" : String(Math.round(today))} unit="lpm" />
      {band && (
        <p className="mb-2">
          <RangeLabel band={band}>{HR_REST_RANGE[band]}</RangeLabel>
        </p>
      )}
      {delta != null && (
        <p className="tabular-nums mb-3 text-sm text-text-secondary">
          {signed(delta)} lpm frente a la media de las noches anteriores
        </p>
      )}
      <TrendChart
        nights={nights}
        field="hr_rest_bpm"
        label="Frecuencia cardíaca en reposo"
        unit="lpm"
        colorClass="text-domain-hr"
        connect
      />
      {average != null && range && (
        <dl className="mt-3 grid grid-cols-2 gap-2">
          <Stat label="Media 30 días" value={`${decimal(average)} lpm`} />
          <Stat
            label="Rango 30 días"
            value={`${Math.round(range[0] ?? 0)}–${Math.round(range[1] ?? 0)} lpm`}
          />
        </dl>
      )}
    </Card>
  );
}

const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"];

export function ConsistencyCalendar({ data }: { data: BiometricsOverview }) {
  const { active_dates, sessions, active_days_per_week } = data.consistency;
  const asOf = new Date(`${data.as_of}T00:00:00Z`);
  const month = new Intl.DateTimeFormat("es-ES", { month: "long", timeZone: "UTC" }).format(asOf);
  const prefix = data.as_of.slice(0, 8);
  const length = new Date(Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth() + 1, 0)).getUTCDate();
  const offset = (new Date(`${prefix}01T00:00:00Z`).getUTCDay() + 6) % 7;
  const active = new Set(active_dates);

  return (
    <Card title={`Calendario de constancia · ${month}`}>
      <p className="tabular-nums mb-4 text-sm font-semibold text-text-secondary">
        {active_dates.length} días activos · {decimal(active_days_per_week)} días/semana ·{" "}
        {sessions} sesiones
      </p>
      <div
        aria-hidden="true"
        className="mb-2 grid grid-cols-7 text-center text-xs font-semibold text-text-muted"
      >
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <ol className="tabular-nums grid grid-cols-7 gap-y-2 text-center text-sm">
        {Array.from({ length }, (_, index) => {
          const date = `${prefix}${String(index + 1).padStart(2, "0")}`;
          const trained = active.has(date);
          return (
            <li
              key={date}
              aria-current={date === data.as_of ? "date" : undefined}
              style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
            >
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${
                  trained
                    ? "bg-domain-nutrition/15 font-bold text-domain-nutrition-ink"
                    : "text-text-secondary"
                } ${date === data.as_of ? "ring-2 ring-domain-running-ink" : ""}`}
              >
                {index + 1}
                {trained && <span className="sr-only"> (con sesión)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
