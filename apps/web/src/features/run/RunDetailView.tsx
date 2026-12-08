import type { ReactNode } from "react";
import type { Run } from "../../api/client";
import { Card } from "../summary/Card";
import { formatInteger, formatPace } from "../summary/format";
import { RouteMap } from "./RouteMap";
import { SeriesCard, type Stat, Stats } from "./SeriesCard";
import { SplitsCard } from "./SplitsCard";

// Slower than this is walking or standing: it would flatten the pace chart.
const MIN_RUNNING_MPS = 1.5;

export const formatKm = (metres: number) =>
  `${(metres / 1000).toLocaleString("es-ES", { maximumFractionDigits: 2 })} km`;

export const formatClock = (minutes: number) => {
  const seconds = Math.round(minutes * 60);
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const rest = `${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
};

const paceOf = (secondsPerKm: number) => formatPace(secondsPerKm / 60, 1000).replace(" /km", "");

/** Only the values that were recorded. */
const known = (entries: Array<[string, number | null | undefined, (value: number) => string]>) =>
  entries.flatMap(([label, value, format]): Stat[] =>
    value == null ? [] : [{ label, value: format(value) }],
  );

const unit = (suffix: string) => (value: number) => `${formatInteger(value)} ${suffix}`;

export function RunDetailView({
  run,
  showMapTiles = false,
  intervalControl,
}: {
  run: Run;
  showMapTiles?: boolean;
  intervalControl?: ReactNode;
}) {
  const { summary, detail, efficiency } = run;
  const pace = formatPace(summary.duration_min, summary.distance_m);
  const zoneTotal = Object.values(summary.zone_minutes).reduce((sum, value) => sum + value, 0);

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-6">
      <div className="flex flex-wrap items-center justify-between gap-3 xl:col-span-6">
        <h2 className="text-xl font-semibold">{summary.name}</h2>
        {intervalControl}
      </div>
      <Card title="Recorrido" className="xl:col-span-3" aside={summary.source_device}>
        {detail ? (
          <RouteMap series={detail.series} showTiles={showMapTiles} />
        ) : (
          <p className="rounded-2xl bg-surface-subtle p-6 text-sm text-text-secondary">
            Sin grabación detallada de esta carrera. Las carreras de Garmin la reciben al
            sincronizar.
          </p>
        )}
        <Stats
          stats={[
            { label: "Distancia", value: formatKm(summary.distance_m) },
            { label: "Tiempo", value: formatClock(summary.duration_min) },
            { label: "Ritmo medio", value: pace },
            ...known([
              ["Ritmo ajustado por desnivel", run.gap_s_per_km, (value) => `${paceOf(value)} /km`],
            ]),
            { label: "FC media", value: unit("lpm")(summary.hr_avg_bpm) },
            {
              label: "Desacople Pa:Hr",
              value:
                efficiency.pa_hr_pct == null
                  ? "No aplica"
                  : `${efficiency.pa_hr_pct.toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`,
            },
            ...known([
              ["Calorías", summary.estimated_kcal, unit("kcal")],
              ["Desnivel +", detail?.totals.ascent_m, unit("m")],
              ["Desnivel −", detail?.totals.descent_m, unit("m")],
            ]),
          ]}
        />
        {run.gap_s_per_km != null && (
          <p className="mt-3 text-xs text-text-secondary">
            El ritmo ajustado por desnivel es una estimación.
          </p>
        )}
        {efficiency.pa_hr_pct == null && (
          <p className="mt-3 text-xs text-text-secondary">
            Pa:Hr solo se calcula en rodajes continuos en Z2 de 45 min o más con datos de pulso.
          </p>
        )}
        {zoneTotal > 0 && (
          <p className="tabular-nums mt-3 text-xs text-text-secondary">
            Zonas de FC:{" "}
            {Object.entries(summary.zone_minutes)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(
                ([zone, minutes]) =>
                  `${zone.toUpperCase()} ${Math.round((minutes / zoneTotal) * 100)} %`,
              )
              .join(" · ")}
          </p>
        )}
      </Card>
      {detail && (
        <>
          <div className="grid grid-cols-1 content-start xl:col-span-3">
            <SplitsCard splits={detail.splits} />
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:col-span-6 xl:grid-cols-3">
            <SeriesCard
              title="Frecuencia cardíaca"
              unit="lpm"
              colorClass="text-domain-hr"
              series={detail.series}
              read={(sample) => sample.hr_bpm}
              stats={known([
                ["FC media", summary.hr_avg_bpm, unit("lpm")],
                ["FC máxima", summary.hr_max_bpm, unit("lpm")],
              ])}
            />
            <SeriesCard
              title="Ritmo"
              unit="min/km"
              colorClass="text-domain-running-ink"
              series={detail.series}
              read={(sample) =>
                sample.speed_mps != null && sample.speed_mps >= MIN_RUNNING_MPS
                  ? 1000 / sample.speed_mps
                  : null
              }
              format={paceOf}
              higherIsLower
              stats={[{ label: "Ritmo medio", value: pace }]}
            />
            <SeriesCard
              title="Cadencia"
              unit="ppm"
              colorClass="text-domain-strength-ink"
              series={detail.series}
              // A cadence of zero is a stop, not a step rate.
              read={(sample) => sample.cadence_spm || null}
              stats={known([
                ["Media", detail.totals.cadence_avg_spm, unit("ppm")],
                ["Máxima", detail.totals.cadence_max_spm, unit("ppm")],
              ])}
            />
            <SeriesCard
              title="Altitud"
              unit="m"
              colorClass="text-domain-nutrition-ink"
              series={detail.series}
              read={(sample) => sample.altitude_m}
              stats={known([
                ["Desnivel +", detail.totals.ascent_m, unit("m")],
                ["Desnivel −", detail.totals.descent_m, unit("m")],
              ])}
            />
            <SeriesCard
              title="Potencia"
              unit="W"
              colorClass="text-domain-sleep"
              series={detail.series}
              read={(sample) => sample.power_w}
              stats={known([
                ["Media", detail.totals.power_avg_w, unit("W")],
                ["Máxima", detail.totals.power_max_w, unit("W")],
              ])}
            />
          </div>
        </>
      )}
    </div>
  );
}
