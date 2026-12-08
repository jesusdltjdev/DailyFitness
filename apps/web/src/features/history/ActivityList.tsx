import { useEffect, useRef, useState } from "react";
import type { HistoryActivity } from "../../api/client";
import { RpePicker } from "../gym/RpePicker";
import { formatKm } from "../run/RunDetailView";
import { Card } from "../summary/Card";
import { formatDay, formatInteger, formatPace } from "../summary/format";

const PAGE = 10;

const FILTERS = [
  { id: "all", label: "Todo" },
  { id: "running", label: "Carrera" },
  { id: "strength", label: "Gimnasio" },
] as const;

type Filter = (typeof FILTERS)[number]["id"];

const DISCIPLINE: Record<HistoryActivity["discipline"], { label: string; className: string }> = {
  running: { label: "Carrera", className: "text-domain-running-ink" },
  strength: { label: "Gimnasio", className: "text-domain-strength-ink" },
  mobility: { label: "Movilidad", className: "text-text-secondary" },
  other_cardio: { label: "Cardio", className: "text-text-secondary" },
};

const monthOf = (isoDate: string) =>
  new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );

const timeOf = (startedAt: string) =>
  new Date(startedAt).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

/** Only the values that were recorded. */
function figures(item: HistoryActivity): string {
  return [
    item.distance_m ? formatKm(item.distance_m) : null,
    // From the same inputs as the run screen: rounding the API's rounded pace can add a second.
    item.pace_s_per_km && item.distance_m ? formatPace(item.duration_min, item.distance_m) : null,
    item.tonnage_kg ? `${formatInteger(item.tonnage_kg)} kg` : null,
    `${formatInteger(item.duration_min)} min`,
    item.working_sets
      ? `${item.working_sets} ${item.working_sets === 1 ? "serie" : "series"}`
      : null,
    item.hr_avg_bpm ? `${Math.round(item.hr_avg_bpm)} lpm` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** A session asked to be shown, from the records. */
export interface SessionFocus {
  workoutId: string;
}

export function ActivityList({
  activities,
  asOf,
  monthSessions,
  onOpenRun,
  focus,
  againstAdviceIds,
  rating,
}: {
  activities: HistoryActivity[];
  asOf: string;
  monthSessions: number;
  onOpenRun: (runId: string) => void;
  focus: SessionFocus | null;
  againstAdviceIds?: Set<string>;
  /** Absent on read-only profiles: unrated sessions are then only marked. */
  rating?: { userId: string; onRated: () => void };
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [shown, setShown] = useState(PAGE);
  const matching = activities.filter((item) => filter === "all" || item.discipline === filter);
  const list = useRef<HTMLUListElement>(null);
  const pending = useRef<string | null>(null);

  useEffect(() => {
    if (!focus) return;
    pending.current = focus.workoutId;
    const index = activities.findIndex((item) => item.workout_id === focus.workoutId);
    setFilter("all");
    setShown((current) => Math.max(current, index + 1));
  }, [focus, activities]);

  // After every render: the session may only appear once the filter and page have changed.
  useEffect(() => {
    if (!pending.current) return;
    const item = list.current?.querySelector<HTMLElement>(`[data-session="${pending.current}"]`);
    if (!item) return;
    item.focus();
    pending.current = null;
  });

  return (
    <Card
      title="Actividades recientes"
      className="xl:col-span-3"
      aside={`${monthSessions} ${monthSessions === 1 ? "sesión" : "sesiones"} en ${monthOf(asOf)}`}
    >
      <fieldset className="mb-4 flex w-fit gap-1 rounded-full bg-surface-subtle p-1">
        <legend className="sr-only">Tipo de actividad</legend>
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => {
              setFilter(id);
              setShown(PAGE);
            }}
            className={`rounded-full px-4 py-1.5 text-sm ${
              filter === id ? "bg-surface-card font-semibold shadow-xs" : "text-text-secondary"
            }`}
          >
            {label}
          </button>
        ))}
      </fieldset>
      {matching.length === 0 && (
        <p className="text-sm text-text-secondary">No hay actividades de este tipo.</p>
      )}
      <ul ref={list} className="space-y-3">
        {matching.slice(0, shown).map((item) => (
          <li
            key={item.workout_id}
            data-session={item.workout_id}
            tabIndex={-1}
            className="rounded-2xl bg-surface-subtle p-4 focus:ring-2 focus:ring-domain-running"
          >
            <p className="text-xs text-text-secondary">
              <span className={`mr-2 font-semibold ${DISCIPLINE[item.discipline].className}`}>
                {DISCIPLINE[item.discipline].label}
              </span>
              {formatDay(item.date)} · {timeOf(item.started_at)} · {item.source_device}
            </p>
            <h3 className="mt-2 text-sm font-semibold">{item.name}</h3>
            <p className="tabular-nums mt-1 text-sm">{figures(item)}</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums rounded-full bg-surface-card px-3 py-1 text-xs font-semibold">
                  {item.srpe === null || item.load_au === null
                    ? "Sin valorar · no cuenta en la carga"
                    : `Carga ${formatInteger(item.load_au)} · sRPE ${item.srpe}`}
                </span>
                {againstAdviceIds?.has(item.workout_id) && (
                  <span className="rounded-full bg-macro-protein/10 px-3 py-1 text-xs font-semibold text-macro-protein">
                    Hecho contra la recomendación
                  </span>
                )}
              </div>
              {item.discipline === "running" && (
                <button
                  type="button"
                  onClick={() => onOpenRun(item.workout_id)}
                  className="text-sm font-semibold text-domain-running-ink"
                >
                  Ver carrera ›
                </button>
              )}
            </div>
            {item.srpe === null && rating && (
              <RpePicker
                userId={rating.userId}
                workoutId={item.workout_id}
                onRated={rating.onRated}
              />
            )}
          </li>
        ))}
      </ul>
      {matching.length > shown && (
        <button
          type="button"
          onClick={() => setShown(shown + PAGE)}
          className="mt-4 w-full text-sm font-semibold text-domain-running-ink"
        >
          Cargar sesiones anteriores
        </button>
      )}
    </Card>
  );
}
