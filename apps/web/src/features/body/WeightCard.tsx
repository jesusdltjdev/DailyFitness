import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { getWeightLog, type WeightHistory } from "../../api/client";
import { StateNotice } from "../../components/StateNotice";
import { Card } from "../summary/Card";
import { formatDay, formatFixed } from "../summary/format";
import { goalLabel } from "./format";
import { GoalForm } from "./GoalForm";
import type { Measure } from "./WeightChart";
import { WeightForm } from "./WeightForm";

const WeightChart = lazy(() =>
  import("./WeightChart").then((module) => ({ default: module.WeightChart })),
);

const MEASURES: Array<[Measure, string]> = [
  ["weight_kg", "Peso"],
  ["body_fat_pct", "Grasa corporal"],
];

type State = { status: "loading" } | { status: "error" } | { status: "ready"; data: WeightHistory };

/**
 * PC_05 "Peso y etapa". A demo profile shows it only when it has entries; the personal
 * profile always does, because this is where weight and goal are set.
 */
export function WeightCard({
  userId,
  isDemo,
  onSaved,
}: {
  userId: string;
  isDemo: boolean;
  onSaved: () => void;
}) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [form, setForm] = useState<"weight" | "goal" | null>(null);

  const load = useCallback(
    async (isStale: () => boolean = () => false) => {
      try {
        const { data } = await getWeightLog({ path: { user_id: userId } });
        if (!isStale()) setState(data ? { status: "ready", data } : { status: "error" });
      } catch {
        if (!isStale()) setState({ status: "error" });
      }
    },
    [userId],
  );

  useEffect(() => {
    let cancelled = false;
    void load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load]);

  if (state.status === "loading") return null;
  if (state.status === "error") {
    return isDemo ? null : (
      <div className="mt-5">
        <StateNotice
          kind="error"
          message="No se pudo cargar el historial de peso."
          onRetry={() => void load()}
        />
      </div>
    );
  }

  const { data } = state;
  if (isDemo && data.entries.length === 0) return null;

  const done = (next: WeightHistory) => {
    setState({ status: "ready", data: next });
    setForm(null);
    onSaved();
  };

  return (
    <Card
      title="Peso y etapa"
      titleClass="text-domain-running-ink"
      aside={<span className="font-semibold">{goalLabel(data.goal_delta_kcal)}</span>}
      className="mt-5"
    >
      <History entries={data.entries} />
      {!isDemo && form === null && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setForm("weight")}
            className="rounded-full bg-domain-running-ink px-5 py-2 text-sm font-semibold text-white"
          >
            Registrar peso
          </button>
          <button
            type="button"
            onClick={() => setForm("goal")}
            className="rounded-full bg-surface-subtle px-5 py-2 text-sm font-semibold text-domain-running-ink"
          >
            Fijar objetivo
          </button>
        </div>
      )}
      {form === "weight" && (
        <WeightForm userId={userId} onSaved={done} onCancel={() => setForm(null)} />
      )}
      {form === "goal" && (
        <GoalForm
          userId={userId}
          goalDeltaKcal={data.goal_delta_kcal}
          onSaved={(goal_delta_kcal) => done({ ...data, goal_delta_kcal })}
          onCancel={() => setForm(null)}
        />
      )}
    </Card>
  );
}

function History({ entries }: { entries: WeightHistory["entries"] }) {
  const [measure, setMeasure] = useState<Measure>("weight_kg");
  const first = entries[0];
  const latest = entries.at(-1);
  const composition = entries.findLast((entry) => entry.body_fat_pct != null);

  if (!first || !latest) {
    return (
      <p className="text-sm text-text-secondary">
        Registra tu peso para ver aquí su evolución. El presupuesto de hoy usa el último.
      </p>
    );
  }

  const delta = latest.weight_kg - first.weight_kg;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div>
        <p className="tabular-nums text-4xl font-bold tracking-tight">
          {formatFixed(latest.weight_kg, 1)}
          <span className="ml-1 text-base font-medium text-text-secondary">kg</span>
        </p>
        <p className="text-sm text-text-secondary">Registrado el {formatDay(latest.measured_on)}</p>
        {entries.length > 1 && (
          <p className="tabular-nums text-sm text-text-secondary">
            {delta > 0 ? "+" : ""}
            {formatFixed(delta, 1)} kg desde el {formatDay(first.measured_on)}
          </p>
        )}
        {composition && (
          <dl className="mt-3 grid grid-cols-2 gap-2">
            <Stat
              label="Grasa corporal"
              value={`${formatFixed(composition.body_fat_pct ?? 0, 1)} %`}
            />
            <Stat
              label="Masa magra"
              value={`${formatFixed(composition.fat_free_mass_kg ?? 0, 1)} kg`}
            />
          </dl>
        )}
      </div>
      <div>
        {composition && (
          <fieldset className="mb-2 ml-auto flex w-fit gap-1 rounded-full bg-surface-subtle p-1">
            <legend className="sr-only">Medida de la gráfica</legend>
            {MEASURES.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={measure === id}
                onClick={() => setMeasure(id)}
                className={`rounded-full px-4 py-1.5 text-sm ${
                  measure === id ? "bg-surface-card font-semibold shadow-xs" : "text-text-secondary"
                }`}
              >
                {label}
              </button>
            ))}
          </fieldset>
        )}
        <Suspense fallback={<div className="h-52" />}>
          <WeightChart entries={entries} measure={composition ? measure : "weight_kg"} />
        </Suspense>
      </div>
    </div>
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
