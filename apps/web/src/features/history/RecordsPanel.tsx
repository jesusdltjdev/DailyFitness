import type { ReactNode } from "react";
import type { Records, RunRecordItem } from "../../api/client";
import { decimal } from "../progression/format";
import { formatClock, formatKm } from "../run/RunDetailView";
import { Card } from "../summary/Card";
import { formatPace } from "../summary/format";

/** With the year: a record may be old. */
const formatDate = (isoDate: string) =>
  new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));

const RUN_RECORDS: Record<
  RunRecordItem["kind"],
  { label: string; value: (record: RunRecordItem) => string }
> = {
  longest_distance: {
    label: "Carrera más larga en distancia",
    value: (record) => formatKm(record.distance_m),
  },
  longest_duration: {
    label: "Carrera más larga en tiempo",
    value: (record) => formatClock(record.duration_min),
  },
  best_pace_5k: {
    label: "Mejor ritmo medio · 5 km o más",
    value: (record) => formatPace(record.duration_min, record.distance_m),
  },
  best_pace_10k: {
    label: "Mejor ritmo medio · 10 km o más",
    value: (record) => formatPace(record.duration_min, record.distance_m),
  },
};

const LINK = "text-sm font-semibold";

function Row({
  label,
  value,
  detail,
  action,
}: {
  label: string;
  value: string;
  detail: string;
  action?: ReactNode;
}) {
  return (
    <li className="rounded-2xl bg-surface-subtle p-4">
      <p className="text-xs font-semibold text-text-secondary">{label}</p>
      <p className="tabular-nums mt-1 text-xl font-semibold">{value}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <p className="tabular-nums text-xs text-text-secondary">{detail}</p>
        {action}
      </div>
    </li>
  );
}

export function RecordsPanel({
  records,
  listedIds,
  onOpenRun,
  onShowSession,
}: {
  records: Records;
  /** Strength sessions can only be shown while they are in the activity list. */
  listedIds: ReadonlySet<string>;
  onOpenRun: (runId: string) => void;
  onShowSession: (workoutId: string) => void;
}) {
  const { runs, longest_week: week, lifts } = records;

  if (runs.length === 0 && lifts.length === 0) {
    return (
      <Card title="Récords personales">
        <p className="text-sm text-text-secondary">
          Todavía no hay récords: aparecerán con tus carreras y series de fuerza.
        </p>
      </Card>
    );
  }

  return (
    <Card title="Récords personales">
      <h3 className="mb-3 text-sm font-semibold text-domain-running-ink">Carrera</h3>
      {runs.length === 0 ? (
        <p className="text-sm text-text-secondary">Todavía no hay carreras registradas.</p>
      ) : (
        <>
          <ul className="space-y-3">
            {runs.map((record) => (
              <Row
                key={record.kind}
                label={RUN_RECORDS[record.kind].label}
                value={RUN_RECORDS[record.kind].value(record)}
                detail={`${record.name} · ${formatDate(record.date)}`}
                action={
                  <button
                    type="button"
                    onClick={() => onOpenRun(record.workout_id)}
                    aria-label={`Ver carrera: ${RUN_RECORDS[record.kind].label}`}
                    className={`${LINK} text-domain-running-ink`}
                  >
                    Ver carrera ›
                  </button>
                }
              />
            ))}
            {week && (
              <Row
                label="Semana con más distancia"
                value={formatKm(week.distance_m)}
                detail={`Del ${formatDate(week.start)} al ${formatDate(week.end)} · ${week.runs} ${
                  week.runs === 1 ? "carrera" : "carreras"
                }`}
              />
            )}
          </ul>
          <p className="mt-2 text-xs text-text-secondary">
            El ritmo es la media de la carrera completa, no el mejor parcial dentro de ella.
          </p>
        </>
      )}

      <h3 className="mt-5 mb-3 text-sm font-semibold text-domain-strength-ink">Fuerza</h3>
      {lifts.length === 0 ? (
        <p className="text-sm text-text-secondary">Todavía no hay series de fuerza con carga.</p>
      ) : (
        <>
          <ul className="space-y-3">
            {lifts.map((lift) => (
              <Row
                key={lift.exercise_id}
                label={lift.exercise_name}
                value={`${decimal(lift.e1rm_kg)} kg`}
                detail={`${decimal(lift.weight_kg, 2)} kg × ${lift.reps} · ${formatDate(lift.date)}`}
                action={
                  listedIds.has(lift.workout_id) && (
                    <button
                      type="button"
                      onClick={() => onShowSession(lift.workout_id)}
                      aria-label={`Ver sesión: ${lift.exercise_name}`}
                      className={`${LINK} text-domain-strength-ink`}
                    >
                      Ver sesión ›
                    </button>
                  )
                }
              />
            ))}
          </ul>
          <p className="mt-2 text-xs text-text-secondary">
            1RM estimado (Epley) con series de 1 a 10 repeticiones.
          </p>
        </>
      )}
    </Card>
  );
}
