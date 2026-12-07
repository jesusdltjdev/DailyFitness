import { useCallback, useEffect, useState } from "react";
import { getTrainingPlan, type PlanDay, type PlanWeek, type TrainingPlan } from "../../api/client";
import { StateNotice } from "../../components/StateNotice";
import { formatDay } from "../summary/format";

const FOCUS: Record<PlanWeek["focus"], string> = {
  aerobic_base: "Base aeróbica",
  threshold: "Umbral",
  intervals: "Intervalos",
  strength: "Fuerza",
  mixed: "Mixta",
  deload: "Descarga",
};

const KIND: Record<PlanDay["session_kind"], string> = {
  rest: "Descanso",
  easy_run: "Rodaje suave",
  quality_run: "Carrera de calidad",
  interval_run: "Series",
  long_run: "Tirada larga",
  strength: "Fuerza",
  double_run_strength: "Carrera y fuerza",
};

type State =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "error" }
  | { status: "ready"; plan: TrainingPlan };

/** Mount with `key={userId}`: the plan belongs to one athlete. */
export function PlanCalendar({ userId }: { userId: string }) {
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

  return (
    <div className="space-y-4">
      {state.plan.weeks.map((week) => (
        <section key={week.week_index} className="rounded-[22px] bg-surface-card p-5">
          <h2 className="font-semibold">
            Semana del {formatDay(week.days[0].plan_date)} · {FOCUS[week.focus]}
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {week.days.map((day) => (
              <li
                key={day.plan_date}
                className={`rounded-2xl border p-3 text-sm ${
                  day.is_hard ? "border-domain-strength-ink" : "border-border-hairline"
                }`}
              >
                <p className="text-text-secondary">{formatDay(day.plan_date)}</p>
                <p className="font-semibold">{KIND[day.session_kind]}</p>
                {day.is_hard && <p className="text-domain-strength-ink">Día exigente</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
