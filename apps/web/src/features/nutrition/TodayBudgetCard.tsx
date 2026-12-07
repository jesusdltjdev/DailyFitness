import type { Dashboard, NutritionPlanResult } from "../../api/client";
import { Card, Meter } from "../summary/Card";
import { formatInteger, formatRange, formatSigned } from "../summary/format";

const MACROS = [
  { key: "protein_g", label: "Proteína", barClass: "bg-macro-protein" },
  { key: "carbs_g", label: "Carbos", barClass: "bg-macro-carbs" },
  { key: "fat_g", label: "Grasas", barClass: "bg-macro-fat" },
] as const;

function goalLabel(delta: number): string {
  if (Math.round(delta) === 0) return "Mantenimiento";
  return `${delta < 0 ? "Definición" : "Volumen"} · ${formatSigned(delta)}`;
}

export function TodayBudgetCard({
  plan,
  restPlan,
  intake,
  sessionTitle,
  isRestMode,
  className,
}: {
  plan: NutritionPlanResult;
  restPlan: NutritionPlanResult;
  intake: Dashboard["days"][number]["nutrition"] | undefined;
  sessionTitle: string | null;
  isRestMode: boolean;
  className?: string;
}) {
  const remaining = intake ? plan.kcal_today - intake.intake_kcal : null;
  // Both energy floors share the body term, so their difference is the exercise energy.
  const training = plan.kcal_reds_floor - restPlan.kcal_reds_floor;
  const hasPre = plan.pre_workout_cho_g_range[1] > 0;
  const hasIntra = plan.planned_intra_cho_g_per_h_range[1] > 0;
  const hasPost = plan.post_workout_pro_g > 0;

  return (
    <Card
      title="Presupuesto de hoy"
      titleClass="text-domain-nutrition-ink"
      className={className}
      aside={goalLabel(plan.kcal_base_goal - plan.kcal_base)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="tabular-nums">
          <span className="text-4xl font-bold">
            {formatInteger(intake ? intake.intake_kcal : plan.kcal_today)}
          </span>{" "}
          <span className="text-text-secondary">
            {intake ? `/ ${formatInteger(plan.kcal_today)} kcal` : "kcal objetivo"}
          </span>
        </p>
        <p className="tabular-nums text-sm font-semibold text-text-secondary">
          {remaining == null
            ? "Sin ingesta registrada"
            : remaining >= 0
              ? `Restan ${formatInteger(remaining)} kcal`
              : `${formatInteger(-remaining)} kcal por encima`}
        </p>
      </div>
      {intake && (
        <div aria-hidden="true" className="mt-3 h-2.5 rounded-full bg-surface-subtle">
          <div
            className="h-full rounded-full bg-domain-nutrition-ink"
            style={{ width: `${Math.min(intake.intake_kcal / plan.kcal_today, 1) * 100}%` }}
          />
        </div>
      )}
      <p className="tabular-nums mt-2 text-xs text-text-secondary">
        Base {formatInteger(plan.kcal_base_goal)} · Entreno {formatSigned(training)} · Banco{" "}
        {formatSigned(plan.weekly_bank_adj_kcal)}
      </p>
      {plan.reds_floor_triggered && (
        <p className="mt-1 text-xs text-text-secondary">
          Meta elevada al mínimo de energía disponible.
        </p>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {MACROS.map(({ key, label, barClass }) => (
          <Meter
            key={key}
            label={label}
            value={
              intake
                ? `${formatInteger(intake[key])} / ${formatInteger(plan[key])} g`
                : `${formatInteger(plan[key])} g`
            }
            ratio={intake ? intake[key] / plan[key] : null}
            barClass={barClass}
          />
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">Combustible de entreno</h3>
        {!isRestMode && sessionTitle && (
          <p className="text-xs text-text-secondary">{sessionTitle}</p>
        )}
      </div>
      {isRestMode || !(hasPre || hasIntra || hasPost) ? (
        <p className="mt-2 text-sm text-text-secondary">
          {isRestMode ? "Día de descanso: sin combustible de entreno." : "Hoy no se necesita."}
        </p>
      ) : (
        <dl className="mt-2 grid gap-3 sm:grid-cols-3">
          {hasPre && <Fuel term="Antes">{formatRange(plan.pre_workout_cho_g_range)} g CH</Fuel>}
          {hasIntra && (
            <Fuel term="Durante">{formatRange(plan.planned_intra_cho_g_per_h_range)} g CH/h</Fuel>
          )}
          {hasPost && (
            <Fuel term="Después">
              {formatInteger(plan.post_workout_pro_g)} g P
              {plan.post_workout_cho_g_range[1] > 0 &&
                ` + ${formatRange(plan.post_workout_cho_g_range)} g CH`}
            </Fuel>
          )}
        </dl>
      )}
    </Card>
  );
}

function Fuel({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-surface-subtle p-4">
      <dt className="text-xs font-semibold text-text-secondary">{term}</dt>
      <dd className="tabular-nums mt-1 text-lg font-bold">{children}</dd>
    </div>
  );
}
