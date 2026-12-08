import { type ReactNode, useState } from "react";
import type { DailyPrescription, Dashboard, NutritionPlanResult } from "../../api/client";
import { isRestDay } from "../../components/CoachCard";
import { ACWR_LABELS, ConsistencyCard } from "../summary/ActivityCards";
import { Card } from "../summary/Card";
import { FitnessCard } from "../summary/FitnessCard";
import { formatDay, formatFixed, formatInteger, formatSleep } from "../summary/format";
import { NutritionCard } from "../summary/NutritionCard";
import { HRV_STATUS, HrvCard, SleepCard } from "../summary/RecoveryCards";

const ZONE_CEILING: Record<Dashboard["safety"]["max_allowed_zone"], string> = {
  REST: "Descanso",
  Z1: "Hasta Z1",
  Z2: "Hasta Z2",
  Z3: "Hasta Z3",
  Z5: "Todas las zonas",
};

interface BriefingViewProps {
  dashboard: Dashboard;
  activePlan: NutritionPlanResult;
  prescription: DailyPrescription | null;
  isRestMode: boolean;
  /** Today's decision: the same coach card as the summary. */
  coach: ReactNode;
  onClose: () => void;
}

/** PC_06: the day in six steps. Mount with `key={userId}` so it restarts per athlete. */
export function BriefingView({
  dashboard,
  activePlan,
  prescription,
  isRestMode,
  coach,
  onClose,
}: BriefingViewProps) {
  const [index, setIndex] = useState(0);
  const { load, safety, hrv } = dashboard;
  const today = dashboard.days.at(-1);
  const sessionTitle = isRestMode ? "Descanso" : (prescription?.session_title ?? "Sin sesión");

  const steps = [
    {
      title: "Saludo y agenda",
      headline:
        dashboard.fitness.fitness_score != null
          ? `Fitness Score ${Math.round(dashboard.fitness.fitness_score)}`
          : "Sin puntuación",
      body: (
        <div className="grid gap-5 xl:grid-cols-2">
          <div className="grid gap-5">
            <FitnessCard fitness={dashboard.fitness} />
            <ConsistencyCard dashboard={dashboard} />
          </div>
          <Card title="Agenda de hoy" className="self-start">
            <p className="text-lg font-semibold text-domain-running-ink">{sessionTitle}</p>
            {prescription && !isRestMode && !isRestDay(prescription) && (
              <p className="tabular-nums mt-1 text-sm text-text-secondary">
                {prescription.duration_min} min · {prescription.target_intensity}
              </p>
            )}
          </Card>
        </div>
      ),
    },
    {
      title: "Sueño anoche",
      headline: today?.sleep_hours != null ? formatSleep(today.sleep_hours) : "Sin datos",
      body: <SleepCard night={today} />,
    },
    {
      title: "VHR nocturna",
      headline: today?.hrv_ms != null ? `${Math.round(today.hrv_ms)} ms` : "Sin datos",
      detail: HRV_STATUS[hrv.hrv_status].label,
      body: <HrvCard hrv={hrv} night={today} />,
    },
    {
      title: "Estado de entreno",
      headline: ACWR_LABELS[load.acwr_status],
      body: (
        <Card title="Estado de entreno" titleClass="text-domain-running-ink">
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              ["Carga aguda:crónica", load.acwr != null ? formatFixed(load.acwr, 2) : "—"],
              ["Estado de la carga", ACWR_LABELS[load.acwr_status]],
              ["Intensidad permitida hoy", ZONE_CEILING[safety.max_allowed_zone]],
              ["Carga aguda", load.ewma_7 != null ? formatInteger(load.ewma_7) : "—"],
              ["Carga crónica", load.ewma_28 != null ? formatInteger(load.ewma_28) : "—"],
              ["Fuerza, 7 días (sRPE)", formatInteger(load.srpe_strength_7d)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-surface-subtle p-4">
                <dt className="text-xs font-semibold text-text-secondary">{label}</dt>
                <dd className="tabular-nums mt-1 text-lg font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      ),
    },
    { title: "Decisión de hoy", headline: sessionTitle, body: coach },
    {
      title: "Nutrición de hoy",
      headline: `${formatInteger(activePlan.kcal_today)} kcal`,
      body: (
        <NutritionCard
          plan={activePlan}
          intake={today?.nutrition}
          weeklyBankKcal={dashboard.nutrition.weekly_bank_net_kcal}
          isRestMode={isRestMode}
        />
      ),
    },
  ];
  const step = steps[index];
  const next = steps[index + 1];
  if (!step) return null;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div aria-hidden="true" className="flex flex-1 gap-2">
          {steps.map(({ title }, position) => (
            <span
              key={title}
              className={`h-1.5 flex-1 rounded-full ${
                position <= index ? "bg-text-primary" : "bg-border-hairline"
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar el resumen diario"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-card font-bold shadow-xs"
        >
          ×
        </button>
      </div>

      <div aria-live="polite">
        <p className="text-sm text-text-secondary">
          {formatDay(dashboard.as_of)} · Paso {index + 1} de {steps.length}
        </p>
        <h2 className="text-2xl font-semibold tracking-tight">{step.title}</h2>
      </div>

      {step.body}

      <div className="flex flex-wrap gap-3">
        {index > 0 && (
          <button
            type="button"
            onClick={() => setIndex(index - 1)}
            className="rounded-full bg-surface-card px-6 py-3 text-sm font-semibold shadow-xs"
          >
            Anterior
          </button>
        )}
        <button
          type="button"
          onClick={() => (next ? setIndex(index + 1) : onClose())}
          className="flex-1 rounded-full bg-domain-running-ink px-6 py-3 text-sm font-semibold text-white"
        >
          {next ? `Siguiente: ${next.title}` : "Terminar e ir al resumen"}
        </button>
      </div>

      <nav aria-label="Pasos del resumen diario">
        <ol className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {steps.map(({ title, headline, detail }, position) => (
            <li key={title} className="grid">
              <button
                type="button"
                aria-current={position === index ? "step" : undefined}
                onClick={() => setIndex(position)}
                className={`flex flex-col items-start rounded-[22px] border-2 bg-surface-card p-4 text-left ${
                  position === index ? "border-domain-running-ink" : "border-transparent"
                }`}
              >
                <span className="text-xs font-semibold text-domain-running-ink">
                  Paso {position + 1}
                </span>
                <span className="mt-2 text-sm font-semibold">{title}</span>
                <span className="tabular-nums mt-2 text-lg font-bold">{headline}</span>
                {detail && <span className="text-xs text-text-secondary">{detail}</span>}
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
