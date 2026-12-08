import type { DailyPrescription, Dashboard, WorkoutBlock } from "../../api/client";
import { isRestDay } from "../../components/CoachCard";
import { Card } from "./Card";
import { formatDay, formatFixed, formatInteger, formatPace, weekOf } from "./format";
import { LastRunRoute } from "./LastRunRoute";

const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"];

export const ACWR_LABELS: Record<Dashboard["load"]["acwr_status"], string> = {
  underloaded: "Carga baja",
  optimal: "En rango",
  caution: "Precaución",
  spike: "Pico de carga",
  cold_start: "Calibrando",
};

const DISCIPLINE_LABELS: Record<Dashboard["workouts"][number]["discipline"], string> = {
  running: "Carrera",
  strength: "Fuerza",
  mobility: "Movilidad",
  other_cardio: "Cardio",
};

const BLOCK_TYPE_LABELS: Record<WorkoutBlock["block_type"], string> = {
  warmup: "Calentamiento",
  main: "Parte principal",
  cooldown: "Vuelta a la calma",
  strength: "Fuerza",
  mobility: "Movilidad",
};

function formatBlockLabel(block: WorkoutBlock): string {
  const blockName = BLOCK_TYPE_LABELS[block.block_type];
  const disciplineName = DISCIPLINE_LABELS[block.discipline];
  const head = blockName === disciplineName ? blockName : `${blockName} · ${disciplineName}`;
  return `${head} · ${block.zone ?? "Libre"} · ${block.duration_min} min · RPE ${block.target_rpe}`;
}

export function ConsistencyCard({ dashboard }: { dashboard: Dashboard }) {
  const { workouts, as_of, load } = dashboard;
  const week = weekOf(as_of);
  const trained = new Set(workouts.map((workout) => workout.date));
  const sessions = workouts.filter((workout) => week.includes(workout.date)).length;

  return (
    <Card title="Constancia semanal">
      <ol className="flex justify-between gap-1">
        {week.map((date, index) => {
          const done = trained.has(date);
          return (
            <li key={date} className="text-center">
              <span
                aria-hidden="true"
                className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                  done ? "bg-domain-nutrition text-white" : "bg-surface-subtle text-text-muted"
                } ${date === as_of ? "ring-2 ring-domain-running" : ""}`}
              >
                {done ? "✓" : date > as_of ? "" : "–"}
              </span>
              <span aria-hidden="true" className="mt-1 block text-xs font-semibold">
                {WEEKDAYS[index]}
              </span>
              <span className="sr-only">
                {formatDay(date)}: {done ? "con sesión" : "sin sesión"}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-text-secondary">
        {sessions === 1 ? "1 sesión" : `${sessions} sesiones`} esta semana
      </p>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-hairline pt-4 text-sm">
        <span className="font-semibold">Carga aguda:crónica</span>
        <span className="tabular-nums text-text-secondary">
          {load.acwr != null && `${formatFixed(load.acwr, 2)} · `}
          {ACWR_LABELS[load.acwr_status]}
        </span>
      </div>
    </Card>
  );
}

export function SessionCard({
  prescription,
  isRestMode,
}: {
  prescription: DailyPrescription | null;
  isRestMode: boolean;
}) {
  const isRest = isRestMode || isRestDay(prescription);
  const blocks = isRest ? [] : (prescription?.workout_blocks ?? []);

  return (
    <Card title="Entrenamiento" titleClass="text-domain-running-ink">
      {blocks.length === 0 || !prescription ? (
        <p className="text-sm text-text-secondary">
          {isRest ? "Hoy toca descanso." : "No hay bloques de entrenamiento para hoy."}
        </p>
      ) : (
        <>
          <p className="text-xl font-semibold tracking-tight">{prescription.session_title}</p>
          <p className="tabular-nums mt-1 text-sm text-text-secondary">
            {prescription.duration_min} min · {prescription.target_intensity}
          </p>
          {/* Bar width follows duration and height follows target RPE. */}
          <ul aria-label="Bloques de entrenamiento" className="mt-4 flex h-24 items-end gap-1">
            {blocks.map((block, index) => {
              const blockName = BLOCK_TYPE_LABELS[block.block_type];
              const accessibleLabel = formatBlockLabel(block);
              return (
                <li
                  // biome-ignore lint/suspicious/noArrayIndexKey: identical blocks can repeat in order
                  key={`${block.block_type}-${block.discipline}-${block.duration_min}-${index}`}
                  title={`${blockName} · ${block.duration_min} min · RPE ${block.target_rpe}`}
                  aria-label={accessibleLabel}
                  className={`min-w-2 rounded-lg ${
                    block.target_rpe >= 7 ? "bg-domain-hr" : "bg-domain-running/50"
                  }`}
                  style={{ flexGrow: block.duration_min, height: `${block.target_rpe * 10}%` }}
                />
              );
            })}
          </ul>
        </>
      )}
    </Card>
  );
}

export function LastActivityCard({
  userId,
  workouts,
}: {
  userId: string;
  workouts: Dashboard["workouts"];
}) {
  // Workouts arrive in chronological order.
  const last = workouts.at(-1);

  return (
    <Card title="Última actividad" titleClass="text-domain-running-ink">
      {!last ? (
        <p className="text-sm text-text-secondary">Sin actividades en los últimos 14 días.</p>
      ) : (
        <>
          <p className="text-xl font-semibold tracking-tight">
            {DISCIPLINE_LABELS[last.discipline]}
          </p>
          <p className="mt-1 text-sm text-text-secondary">{formatDay(last.date)}</p>
          {last.discipline === "running" && <LastRunRoute userId={userId} date={last.date} />}
          <p className="tabular-nums mt-4 text-sm">
            {[
              last.distance_m
                ? `${(last.distance_m / 1000).toLocaleString("es-ES", { maximumFractionDigits: 2 })} km`
                : null,
              last.discipline === "running" && last.distance_m
                ? formatPace(last.duration_min, last.distance_m)
                : null,
              `${formatInteger(last.duration_min)} min`,
              last.hr_avg_bpm ? `${Math.round(last.hr_avg_bpm)} lpm` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="tabular-nums mt-3 inline-block rounded-full bg-surface-subtle px-3 py-1 text-xs font-semibold text-domain-running-ink">
            {last.srpe === null
              ? "Sin valorar"
              : `Carga ${formatInteger(last.duration_min * last.srpe)}`}
          </p>
        </>
      )}
    </Card>
  );
}
