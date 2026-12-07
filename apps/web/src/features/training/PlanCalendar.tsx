import { useCallback, useEffect, useState } from "react";
import { getTrainingPlan, type PlanDay, type PlanWeek, type TrainingPlan } from "../../api/client";
import { StateNotice } from "../../components/StateNotice";
import { formatDay, formatInteger } from "../summary/format";

const FOCUS: Record<PlanWeek["focus"], string> = {
  aerobic_base: "Base aeróbica",
  threshold: "Umbral",
  intervals: "Intervalos",
  strength: "Fuerza",
  mixed: "Mixta",
  deload: "Descarga",
};

type Chip = { label: string; tone: "run" | "hardRun" | "strength" };

const KIND: Record<PlanDay["session_kind"], { name: string; chips: Chip[] }> = {
  rest: { name: "Descanso", chips: [] },
  easy_run: { name: "Rodaje suave", chips: [{ label: "Rodaje", tone: "run" }] },
  quality_run: { name: "Carrera de calidad", chips: [{ label: "Calidad", tone: "hardRun" }] },
  interval_run: { name: "Series", chips: [{ label: "Series", tone: "hardRun" }] },
  long_run: { name: "Tirada larga", chips: [{ label: "Largo", tone: "run" }] },
  strength: { name: "Fuerza", chips: [{ label: "Fuerza", tone: "strength" }] },
  double_run_strength: {
    name: "Carrera y fuerza",
    chips: [
      { label: "Carrera", tone: "run" },
      { label: "Fuerza", tone: "strength" },
    ],
  },
};

const TONE: Record<Chip["tone"], string> = {
  run: "bg-domain-running/10 text-domain-running-ink",
  hardRun: "bg-domain-running-ink text-white",
  strength: "bg-amber-50 text-domain-strength-ink",
};

const shortDay = (isoDate: string) =>
  new Intl.DateTimeFormat("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));

type State =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "error" }
  | { status: "ready"; plan: TrainingPlan };

/** Mount with `key={userId}`: the plan belongs to one athlete. */
export function PlanCalendar({ userId, today }: { userId: string; today?: string }) {
  const [selected, setSelected] = useState<string>();
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    const res = await getTrainingPlan({ path: { user_id: userId } }).catch(() => null);
    if (res?.data) setState({ status: "ready", plan: res.data });
    else setState({ status: res?.response?.status === 404 ? "empty" : "error" });
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === "loading") {
    return <StateNotice kind="loading" message="Cargando tu plan…" />;
  }
  if (state.status === "empty") {
    return <StateNotice kind="empty" message="Todavía no hay un plan de 4 semanas." />;
  }
  if (state.status === "error") {
    return (
      <StateNotice kind="error" message="No se pudo cargar el plan." onRetry={() => void load()} />
    );
  }

  const { weeks } = state.plan;
  const days = weeks.flatMap((week) => week.days);
  const day =
    days.find((d) => d.plan_date === selected) ??
    days.find((d) => d.plan_date === today) ??
    weeks[0].days[0];
  const has = (tone: "run" | "strength") =>
    days.filter((d) =>
      KIND[d.session_kind].chips.some((c) => (c.tone === "strength") === (tone === "strength")),
    ).length;
  const totals = [
    ["Días con sesión", days.filter((d) => d.session_kind !== "rest").length],
    ["Con carrera", has("run")],
    ["Con fuerza", has("strength")],
    ["Días exigentes", days.filter((d) => d.is_hard).length],
  ] as const;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-3">
      <div className="space-y-5 rounded-[22px] bg-surface-card p-5 shadow-xs xl:col-span-2">
        {weeks.map((week) => (
          <section key={week.week_index}>
            <h2 className="text-sm font-semibold">
              Semana {week.week_index} · {FOCUS[week.focus]}
            </h2>
            <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {week.days.map((d) => (
                <li key={d.plan_date} className="grid">
                  <button
                    type="button"
                    aria-pressed={d === day}
                    onClick={() => setSelected(d.plan_date)}
                    className={`flex flex-col sm:min-h-24 items-stretch gap-1 rounded-2xl border-2 p-2 text-center ${
                      d === day
                        ? "border-domain-running-ink bg-surface-subtle"
                        : "border-transparent"
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold ${
                        d.plan_date === today ? "rounded-full bg-text-primary px-1 text-white" : ""
                      }`}
                    >
                      {shortDay(d.plan_date)}
                      {d.plan_date === today && <span className="sr-only"> (hoy)</span>}
                    </span>
                    {KIND[d.session_kind].chips.map((chip) => (
                      <span
                        key={chip.label}
                        className={`rounded-lg px-1 py-1 text-xs font-semibold ${TONE[chip.tone]}`}
                      >
                        {chip.label}
                      </span>
                    ))}
                    {d.session_kind === "rest" && (
                      <span className="text-xs text-text-secondary">Descanso</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="space-y-5 rounded-[22px] bg-surface-card p-5 shadow-xs">
        <section aria-label="Día seleccionado" aria-live="polite">
          <p className="text-xs font-semibold uppercase text-domain-running-ink">
            Día seleccionado
          </p>
          <h2 className="mt-1 text-lg font-semibold">{formatDay(day.plan_date)}</h2>
          <div className="mt-3 rounded-2xl bg-surface-subtle p-4 text-sm">
            <p className="font-semibold">{KIND[day.session_kind].name}</p>
            {day.is_hard && <p className="text-domain-strength-ink">Día exigente</p>}
            {day.run_duration_min > 0 && <p>Carrera: {day.run_duration_min} min</p>}
            {day.planned_workout_kcal > 0 && (
              <p>Gasto previsto: {formatInteger(day.planned_workout_kcal)} kcal</p>
            )}
          </div>
        </section>
        <section aria-label="Resumen del plan">
          <h2 className="font-semibold">Resumen del plan</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            {totals.map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-surface-subtle p-4">
                <dt className="text-xs font-semibold text-text-secondary">{label}</dt>
                <dd className="tabular-nums mt-1 text-2xl font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
