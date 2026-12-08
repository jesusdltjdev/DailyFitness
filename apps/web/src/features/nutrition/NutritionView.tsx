import type { Dashboard, NutritionPlanResult } from "../../api/client";
import { Card } from "../summary/Card";
import { formatDay, formatFixed } from "../summary/format";
import { TodayBudgetCard } from "./TodayBudgetCard";
import { WeekBalanceCard } from "./WeekBalanceCard";

export interface WeightEntry {
  date: string;
  weight_kg: number;
  body_fat_pct?: number | null;
  lean_mass_kg?: number | null;
}

function WeightStageCard({ entries }: { entries: readonly WeightEntry[] }) {
  const ordered = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const latest = ordered.at(-1);
  if (!latest) return null;
  const first = ordered[0];
  const delta = ordered.length > 1 && first ? latest.weight_kg - first.weight_kg : null;

  return (
    <Card title="Peso y etapa" aside={formatDay(latest.date)} className="xl:col-span-2">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <p className="tabular-nums text-3xl font-bold tracking-tight">
          {formatFixed(latest.weight_kg, 1)}{" "}
          <span className="text-base font-medium text-text-secondary">kg</span>
        </p>
        {delta !== null && first && (
          <p className="tabular-nums text-sm text-text-secondary">
            {delta > 0 ? "+" : ""}
            {formatFixed(delta, 1)} kg desde el {formatDay(first.date)}
          </p>
        )}
      </div>
      {(latest.body_fat_pct != null || latest.lean_mass_kg != null) && (
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          {latest.body_fat_pct != null && (
            <div className="rounded-2xl bg-surface-subtle p-3">
              <dt className="text-xs font-semibold text-text-secondary">Grasa corporal</dt>
              <dd className="tabular-nums mt-1 text-lg font-bold">
                {formatFixed(latest.body_fat_pct, 1)} %
              </dd>
            </div>
          )}
          {latest.lean_mass_kg != null && (
            <div className="rounded-2xl bg-surface-subtle p-3">
              <dt className="text-xs font-semibold text-text-secondary">Masa magra</dt>
              <dd className="tabular-nums mt-1 text-lg font-bold">
                {formatFixed(latest.lean_mass_kg, 1)} kg
              </dd>
            </div>
          )}
        </dl>
      )}
    </Card>
  );
}

export function NutritionView({
  dashboard,
  activePlan,
  sessionTitle,
  isRestMode,
  isRestDay,
  isRecalculating,
  onPostpone,
  onRestore,
  weightEntries = [],
}: {
  dashboard: Dashboard;
  activePlan: NutritionPlanResult;
  sessionTitle: string | null;
  isRestMode: boolean;
  isRestDay: boolean;
  isRecalculating: boolean;
  onPostpone: () => void;
  onRestore: () => void;
  weightEntries?: readonly WeightEntry[];
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <TodayBudgetCard
        plan={activePlan}
        restPlan={dashboard.nutrition.rest}
        intake={dashboard.days.at(-1)?.nutrition}
        sessionTitle={sessionTitle}
        isRestMode={isRestMode}
      />
      <WeekBalanceCard
        asOf={dashboard.as_of}
        budget={dashboard.nutrition}
        isRestMode={isRestMode}
        isRestDay={isRestDay}
        isRecalculating={isRecalculating}
        onPostpone={onPostpone}
        onRestore={onRestore}
      />
      {weightEntries.length > 0 && <WeightStageCard entries={weightEntries} />}
    </div>
  );
}
