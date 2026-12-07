import type { Dashboard, NutritionPlanResult } from "../api/client";
import type { NavView } from "./Sidebar";

interface BentoViewsProps {
  activeView: NavView;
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

export function BentoViews({ activeView, dashboard, activePlan, isRestMode }: BentoViewsProps) {
  const { fitness, hrv, load, days } = dashboard;
  const latestDay = days[days.length - 1];

  if (activeView === "salud") {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          label="VHR (LnRMSSD)"
          value={hrv.ln_hrv_today != null ? hrv.ln_hrv_today.toFixed(2) : "—"}
          unit="ln(ms)"
          accentClass="text-domain-sleep"
          subtitle={
            hrv.swc1_range
              ? `Banda basal SWC1: ${hrv.swc1_range[0].toFixed(2)} – ${hrv.swc1_range[1].toFixed(2)}`
              : undefined
          }
        />
        <MetricCard
          label="Sueño último día"
          value={latestDay?.sleep_hours != null ? latestDay.sleep_hours.toFixed(1) : "—"}
          unit="h"
          accentClass="text-domain-sleep"
          subtitle={
            latestDay?.sleep_efficiency_pct != null
              ? `Eficiencia: ${Math.round(latestDay.sleep_efficiency_pct)} %`
              : undefined
          }
        />
        <MetricCard
          label="FC reposo"
          value={latestDay?.hr_rest_bpm ?? "—"}
          unit="lpm"
          accentClass="text-domain-hr"
          subtitle="Tendencia 14 días monitorizada"
        />

        <div className="rounded-[22px] border border-border-hairline bg-surface-card p-5 shadow-xs md:col-span-3">
          <h3 className="text-sm font-semibold text-text-primary">
            Historial biométrico (últimos 7 días)
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline text-text-muted">
                  <th className="py-2 pr-4 font-semibold">Fecha</th>
                  <th className="py-2 pr-4 font-semibold">Sueño</th>
                  <th className="py-2 pr-4 font-semibold">VHR</th>
                  <th className="py-2 pr-4 font-semibold">FC reposo</th>
                  <th className="py-2 font-semibold">Carga (AU)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline tabular-nums">
                {days.slice(-7).map((day) => (
                  <tr key={day.date}>
                    <td className="py-2 pr-4 font-medium text-text-primary">{day.date}</td>
                    <td className="py-2 pr-4 text-text-secondary">
                      {day.sleep_hours != null ? `${day.sleep_hours.toFixed(1)} h` : "—"}
                    </td>
                    <td className="py-2 pr-4 text-domain-sleep">
                      {day.hrv_ms != null ? `${day.hrv_ms.toFixed(0)} ms` : "—"}
                    </td>
                    <td className="py-2 pr-4 text-domain-hr">
                      {day.hr_rest_bpm != null ? `${day.hr_rest_bpm} lpm` : "—"}
                    </td>
                    <td className="py-2 text-text-secondary">{Math.round(day.training_load_au)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeView === "entreno") {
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

  // Default: "resumen" (PC_01_Resumen)
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <MetricCard
        label="Fitness Score"
        value={fitness.fitness_score != null ? Math.round(fitness.fitness_score) : "—"}
        unit="/ 100"
        accentClass="text-domain-running-ink"
        subtitle="30% Descanso · 30% Nutrición · 40% Actividad"
      />
      <MetricCard
        label="Disponibilidad VHR"
        value={hrv.ln_hrv_today != null ? hrv.ln_hrv_today.toFixed(2) : "—"}
        unit="ln(ms)"
        accentClass="text-domain-sleep"
        subtitle={`ACWR actual: ${load.acwr != null ? load.acwr.toFixed(2) : "—"}`}
      />
      <MetricCard
        label="Combustible del día"
        value={Math.round(activePlan.kcal_today)}
        unit="kcal"
        accentClass="text-domain-nutrition-ink"
        subtitle={`${Math.round(activePlan.carbs_g)} g CH · ${Math.round(activePlan.protein_g)} g P · ${Math.round(activePlan.fat_g)} g G`}
      />
    </div>
  );
}
