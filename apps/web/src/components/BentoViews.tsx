import type { Dashboard, NutritionPlanResult } from "../api/client";

interface BentoViewsProps {
  dashboard: Dashboard;
  activePlan: NutritionPlanResult;
  isRestMode: boolean;
}

function MetricCard({
  label,
  value,
  unit,
  accentClass = "text-text-primary",
  subtitle,
}: {
  label: string;
  value: string | number;
  unit?: string;
  accentClass?: string;
  subtitle?: string;
}) {
  return (
    <div className="rounded-[22px] border border-border-hairline bg-surface-card p-5 shadow-xs">
      <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{label}</p>
      <p className={`tabular-nums mt-2 text-3xl font-semibold ${accentClass}`}>
        {value}
        {unit && <span className="ml-1 text-sm font-medium text-text-secondary">{unit}</span>}
      </p>
      {subtitle && <p className="mt-1.5 text-xs text-text-secondary">{subtitle}</p>}
    </div>
  );
}

export function BentoViews({ dashboard, activePlan, isRestMode }: BentoViewsProps) {
  const { load } = dashboard;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <MetricCard
        label="EWMA ACWR (7:28)"
        value={load.acwr != null ? load.acwr.toFixed(2) : "—"}
        accentClass={
          load.acwr != null && load.acwr > 1.5 ? "text-domain-hr" : "text-domain-running-ink"
        }
        subtitle={`Carga aguda: ${load.ewma_7 != null ? Math.round(load.ewma_7) : "—"} · Crónica: ${load.ewma_28 != null ? Math.round(load.ewma_28) : "—"}`}
      />
      <MetricCard
        label="Presupuesto calórico"
        value={Math.round(activePlan.kcal_today)}
        unit="kcal"
        accentClass="text-domain-nutrition-ink"
        subtitle={
          isRestMode
            ? "Recalculado para Día de descanso"
            : `Base + entreno (${Math.round(activePlan.protein_g)}g P · ${Math.round(activePlan.carbs_g)}g CH)`
        }
      />
      <MetricCard
        label="Carbohidratos objetivo"
        value={Math.round(activePlan.carbs_g)}
        unit="g"
        accentClass="text-macro-carbs"
        subtitle={`Proteína: ${Math.round(activePlan.protein_g)} g · Grasas: ${Math.round(activePlan.fat_g)} g`}
      />
    </div>
  );
}
