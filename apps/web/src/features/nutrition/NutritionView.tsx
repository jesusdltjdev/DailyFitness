import type { Dashboard, NutritionPlanResult } from "../../api/client";
import { Card } from "../summary/Card";
import { TodayBudgetCard } from "./TodayBudgetCard";
import { WeekBalanceCard } from "./WeekBalanceCard";

export function NutritionView({
  dashboard,
  activePlan,
  sessionTitle,
  isRestMode,
  isRestDay,
  isRecalculating,
  onPostpone,
  onRestore,
}: {
  dashboard: Dashboard;
  activePlan: NutritionPlanResult;
  sessionTitle: string | null;
  isRestMode: boolean;
  isRestDay: boolean;
  isRecalculating: boolean;
  onPostpone: () => void;
  onRestore: () => void;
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
      <Card title="Peso y etapa" className="xl:col-span-2">
        <p className="text-sm text-text-secondary">
          Todavía no hay historial de peso ni de composición corporal.
        </p>
      </Card>
    </div>
  );
}
