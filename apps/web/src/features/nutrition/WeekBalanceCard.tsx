import type { Dashboard, NutritionPlanResult } from "../../api/client";
import { Card } from "../summary/Card";
import { formatInteger, formatSigned, weekOf } from "../summary/format";

const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"];
const HALF_HEIGHT_PX = 56;

export function WeekBalanceCard({
  asOf,
  budget,
  isRestMode,
  isRestDay,
  isRecalculating,
  onPostpone,
  onRestore,
  className,
}: {
  asOf: string;
  budget: Dashboard["nutrition"];
  isRestMode: boolean;
  isRestDay: boolean;
  isRecalculating: boolean;
  onPostpone: () => void;
  onRestore: () => void;
  className?: string;
}) {
  const balances = new Map(budget.week_balance.map((day) => [day.date, day.balance_kcal]));
  const scale = Math.max(...budget.week_balance.map((day) => Math.abs(day.balance_kcal)), 1);
  const rest: NutritionPlanResult = budget.rest;

  return (
    <Card
      title="Balance calórico semanal"
      className={className}
      aside={
        <span className="tabular-nums font-semibold">
          Banco {formatSigned(budget.weekly_bank_net_kcal)} kcal
        </span>
      }
    >
      <p className="text-xs text-text-secondary">
        Ingesta menos la meta de cada día completado. Por debajo de cero suma al banco.
      </p>
      {budget.week_balance.length === 0 ? (
        <p className="mt-4 text-sm text-text-secondary">
          Aún no hay días completados con ingesta esta semana.
        </p>
      ) : (
        <ol className="mt-4 grid grid-cols-7 gap-1 text-center">
          {weekOf(asOf).map((date, index) => {
            const balance = balances.get(date);
            const height = balance == null ? 0 : (Math.abs(balance) / scale) * HALF_HEIGHT_PX;
            return (
              <li key={date} aria-current={date === asOf ? "date" : undefined}>
                <div aria-hidden="true" className="flex h-14 items-end justify-center">
                  {balance != null && balance > 0 && (
                    <div className="w-4 rounded-t bg-domain-running" style={{ height }} />
                  )}
                </div>
                <div
                  aria-hidden="true"
                  className="flex h-14 items-start justify-center border-t border-border-hairline"
                >
                  {balance != null && balance <= 0 && (
                    <div className="w-4 rounded-b bg-domain-nutrition-ink" style={{ height }} />
                  )}
                </div>
                <p className={`mt-1 text-xs ${date === asOf ? "font-bold" : ""}`}>
                  {WEEKDAYS[index]}
                </p>
                <p className="tabular-nums text-xs text-text-secondary">
                  {balance == null ? "—" : formatSigned(balance)}
                </p>
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-5 rounded-2xl bg-surface-subtle p-4">
        <h3 className="text-sm font-semibold">Ajuste en días de descanso</h3>
        <p className="tabular-nums mt-1 text-xs text-text-secondary" aria-live="polite">
          {isRestMode || isRestDay
            ? "Hoy es descanso: tu meta es "
            : "Si pospones hoy, tu meta pasa a "}
          {formatInteger(rest.kcal_today)} kcal · {formatInteger(rest.carbs_g)} g CH.
        </p>
        {(isRestMode || !isRestDay) && (
          <button
            type="button"
            disabled={isRecalculating}
            onClick={isRestMode ? onRestore : onPostpone}
            className="mt-3 rounded-xl border border-border-hairline bg-surface-card px-3.5 py-2 text-xs font-semibold text-text-primary hover:bg-border-hairline disabled:opacity-50"
          >
            {isRestMode ? "Restaurar sesión" : "Posponer / Descanso"}
          </button>
        )}
      </div>
    </Card>
  );
}
