import type { BiometricsOverview } from "../../api/client";
import { Card, Meter } from "../summary/Card";
import { formatInteger } from "../summary/format";
import type { Night } from "./charts";
import { decimal } from "./format";

const Empty = ({ children }: { children: string }) => (
  <p className="text-sm text-text-secondary">{children}</p>
);

export function StepsCard({ data }: { data: BiometricsOverview }) {
  const today = data.nights.at(-1);
  const { steps_total_7d: total, steps_avg_7d: average } = data.trends;
  const steps = today?.steps;
  const goal = today?.step_goal;

  return (
    <Card title="Pasos diarios" aside={goal != null && `Meta ${formatInteger(goal)}`}>
      {total == null ? (
        <Empty>Sin registros de pasos en los últimos 7 días.</Empty>
      ) : (
        <div className="tabular-nums space-y-3">
          <p className="text-4xl font-bold tracking-tight">
            {steps == null ? "—" : formatInteger(steps)}
            <span className="ml-1 text-base font-medium text-text-secondary">pasos</span>
          </p>
          {steps != null && goal != null && (
            <Meter
              label="Meta del día"
              value={`${formatInteger((steps / goal) * 100)} %`}
              ratio={steps / goal}
              barClass="bg-domain-nutrition"
            />
          )}
          {today?.steps_distance_m != null && (
            <p className="text-sm text-text-secondary">
              {decimal(today.steps_distance_m / 1000)} km recorridos
            </p>
          )}
          <p className="rounded-[14px] bg-surface-subtle p-3 text-sm text-text-secondary">
            Últimos 7 días:{" "}
            <strong className="text-text-primary">{formatInteger(total)} pasos</strong>
            {average != null && ` · media diaria ${formatInteger(average)}`}
          </p>
        </div>
      )}
    </Card>
  );
}

const VITALS: Array<{
  label: string;
  field: "sleep_hr_avg_bpm" | "sleep_respiration" | "sleep_spo2_pct";
  unit: string;
}> = [
  { label: "FC media nocturna", field: "sleep_hr_avg_bpm", unit: "lpm" },
  { label: "Frecuencia respiratoria", field: "sleep_respiration", unit: "rpm" },
  { label: "Oxígeno en sangre (SpO₂)", field: "sleep_spo2_pct", unit: "%" },
];

export function NightVitalsCard({ night }: { night: Night | undefined }) {
  const recorded = VITALS.some(({ field }) => night?.[field] != null);

  return (
    <Card title="Constantes nocturnas" titleClass="text-domain-hr">
      {recorded ? (
        <dl className="divide-y divide-surface-subtle">
          {VITALS.map(({ label, field, unit }) => {
            const value = night?.[field];
            return (
              <div key={field} className="flex justify-between gap-2 py-3 text-sm">
                <dt>{label}</dt>
                <dd className="tabular-nums font-semibold">
                  {value == null ? "—" : `${decimal(value)} ${unit}`}
                </dd>
              </div>
            );
          })}
        </dl>
      ) : (
        <Empty>Sin constantes registradas anoche.</Empty>
      )}
    </Card>
  );
}

export function FitnessAgeCard({ data }: { data: BiometricsOverview }) {
  const age = data.nights.findLast((n) => n.fitness_age != null)?.fitness_age;

  return (
    <Card title="Edad Fitness" titleClass="text-domain-running-ink">
      {age == null ? (
        <Empty>Tu reloj no ha enviado la edad fitness.</Empty>
      ) : (
        <>
          <p className="tabular-nums text-4xl font-bold tracking-tight">
            {formatInteger(age)}
            <span className="ml-1 text-base font-medium text-text-secondary">años</span>
          </p>
          <p className="mt-3 text-sm text-text-secondary">Estimación calculada por Garmin.</p>
        </>
      )}
    </Card>
  );
}
