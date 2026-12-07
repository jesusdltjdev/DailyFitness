import type { Dashboard, NutritionPlanResult } from "../../api/client";
import { Card, Meter, Ring } from "./Card";
import { formatInteger } from "./format";

const MACROS = [
  { key: "protein_g", label: "Proteína", barClass: "bg-macro-protein" },
  { key: "carbs_g", label: "Carbos", barClass: "bg-macro-carbs" },
  { key: "fat_g", label: "Grasas", barClass: "bg-macro-fat" },
] as const;

const range = ([low, high]: [number, number]) =>
  low === high ? formatInteger(low) : `${formatInteger(low)}–${formatInteger(high)}`;

export function NutritionCard({
  plan,
  intake,
  weeklyBankKcal,
  isRestMode,
  className,
}: {
  plan: NutritionPlanResult;
  intake: Dashboard["days"][number]["nutrition"] | undefined;
  weeklyBankKcal: number;
  isRestMode: boolean;
  className?: string;
}) {
  const remaining = intake ? plan.kcal_today - intake.intake_kcal : null;

  return (
    <Card
      title="Nutrición"
      titleClass="text-domain-nutrition-ink"
      className={className}
      aside={
        remaining == null
          ? "Sin ingesta registrada"
          : remaining >= 0
            ? `Restan ${formatInteger(remaining)} kcal`
            : `${formatInteger(-remaining)} kcal por encima`
      }
    >
      <div className="flex flex-wrap items-center justify-center gap-6">
        <div className="text-center">
          <Ring
            segments={[
              {
                share: 1,
                fill: intake ? intake.intake_kcal / plan.kcal_today : 0,
                strokeClass: "stroke-text-primary",
              },
            ]}
          >
            <span className="tabular-nums text-2xl font-bold">
              {formatInteger(intake ? intake.intake_kcal : plan.kcal_today)}
            </span>
            <span className="tabular-nums text-xs text-text-secondary">
              {intake ? `/ ${formatInteger(plan.kcal_today)} kcal` : "kcal objetivo"}
            </span>
          </Ring>
          <p className="tabular-nums mt-2 text-xs font-semibold text-domain-nutrition-ink">
            Banco semanal: {weeklyBankKcal > 0 ? "+" : ""}
            {formatInteger(weeklyBankKcal)} kcal
          </p>
        </div>
        <div className="min-w-52 flex-1 space-y-4">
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
      </div>
      {!isRestMode && plan.post_workout_pro_g > 0 && plan.pre_workout_cho_g_range[1] > 0 && (
        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-surface-subtle p-4">
            <dt className="text-xs font-semibold text-text-secondary">Antes de entrenar</dt>
            <dd className="tabular-nums mt-1 text-lg font-bold text-domain-nutrition-ink">
              {range(plan.pre_workout_cho_g_range)} g CH
            </dd>
          </div>
          <div className="rounded-2xl bg-surface-subtle p-4">
            <dt className="text-xs font-semibold text-text-secondary">Después de entrenar</dt>
            <dd className="tabular-nums mt-1 text-lg font-bold">
              {formatInteger(plan.post_workout_pro_g)} g P + {range(plan.post_workout_cho_g_range)}{" "}
              g CH
            </dd>
          </div>
        </dl>
      )}
    </Card>
  );
}
