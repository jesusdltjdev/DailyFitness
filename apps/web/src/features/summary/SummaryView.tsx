import type { ReactNode } from "react";
import type { DailyPrescription, Dashboard, NutritionPlanResult } from "../../api/client";
import { ConsistencyCard, LastActivityCard, SessionCard } from "./ActivityCards";
import { FitnessCard } from "./FitnessCard";
import { NutritionCard } from "./NutritionCard";
import { HrvCard, SleepCard } from "./RecoveryCards";

interface SummaryViewProps {
  dashboard: Dashboard | null;
  activePlan: NutritionPlanResult | null;
  prescription: DailyPrescription | null;
  isRestMode: boolean;
  coach: ReactNode;
}

export function SummaryView({
  dashboard,
  activePlan,
  prescription,
  isRestMode,
  coach,
}: SummaryViewProps) {
  const today = dashboard?.days.at(-1);

  return (
    <div className="grid gap-5 xl:grid-cols-6">
      {dashboard?.hrv.hrv_status === "calibrating" && (
        <p
          role="status"
          className="rounded-[22px] bg-surface-card p-5 text-sm text-text-secondary xl:col-span-6"
        >
          <span className="font-semibold text-domain-running-ink">Calibrando tu perfil.</span> Aún
          no hay noches suficientes para fijar tu banda basal de VHR.
        </p>
      )}
      {dashboard && (
        <div className="grid xl:col-span-3">
          <FitnessCard fitness={dashboard.fitness} />
        </div>
      )}
      <div className={`grid ${dashboard ? "xl:col-span-3" : "xl:col-span-6"}`}>{coach}</div>
      {dashboard && activePlan && (
        <>
          <div className="grid xl:col-span-2">
            <ConsistencyCard dashboard={dashboard} />
          </div>
          <div className="grid xl:col-span-2">
            <SessionCard prescription={prescription} isRestMode={isRestMode} />
          </div>
          <div className="grid xl:col-span-2">
            <LastActivityCard userId={dashboard.profile.user_id} workouts={dashboard.workouts} />
          </div>
          <NutritionCard
            className="xl:col-span-4"
            plan={activePlan}
            intake={today?.nutrition}
            weeklyBankKcal={dashboard.nutrition.weekly_bank_net_kcal}
            isRestMode={isRestMode}
          />
          <div className="grid gap-5 xl:col-span-2">
            <SleepCard night={today} />
            <HrvCard hrv={dashboard.hrv} night={today} />
          </div>
        </>
      )}
    </div>
  );
}
