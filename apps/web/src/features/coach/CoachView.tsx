import type { ReactNode } from "react";
import type { Citation, Dashboard } from "../../api/client";
import { EvidenceList } from "../../components/EvidenceDrawer";
import { Card } from "../summary/Card";
import { formatFixed, formatInteger, formatSleep } from "../summary/format";

interface CoachViewProps {
  dashboard: Dashboard;
  citations: Citation[];
  coach: ReactNode;
  /** No comparison to make when today is already rest. */
  isRestDay: boolean;
}

/** PC_14 without key entry or Live mode: the public demo has neither. */
export function CoachView({ dashboard, citations, coach, isRestDay }: CoachViewProps) {
  const today = dashboard.days.at(-1);
  const { planned, rest } = dashboard.nutrition;
  const metrics = [
    ["VHR nocturna", today?.hrv_ms != null ? `${Math.round(today.hrv_ms)} ms` : "Sin datos"],
    ["Sueño", today?.sleep_hours != null ? formatSleep(today.sleep_hours) : "Sin datos"],
    ["Carga ACWR", dashboard.load.acwr != null ? formatFixed(dashboard.load.acwr, 2) : "Sin datos"],
    [
      "FC en reposo",
      today?.hr_rest_bpm != null ? `${Math.round(today.hr_rest_bpm)} lpm` : "Sin datos",
    ],
  ];
  const fuel = [
    ["Calorías", planned.kcal_today, rest.kcal_today, "kcal"],
    ["Carbohidratos", planned.carbs_g, rest.carbs_g, "g"],
  ] as const;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-3">
      <div className="space-y-5 xl:col-span-2">
        {coach}
        <div className={`grid gap-5 ${isRestDay ? "" : "md:grid-cols-2"}`}>
          <Card title="Métricas de hoy">
            <dl className="grid grid-cols-2 gap-3">
              {metrics.map(([label, value]) => (
                <div key={label} className="rounded-2xl bg-surface-subtle p-3">
                  <dt className="text-xs font-semibold text-text-secondary">{label}</dt>
                  <dd className="tabular-nums mt-1 text-lg font-bold">{value}</dd>
                </div>
              ))}
            </dl>
            {dashboard.safety.medical_referral_advisory && (
              <p className="mt-3 text-sm text-text-secondary">
                Si la anomalía persiste, consulta a un profesional sanitario.
              </p>
            )}
          </Card>
          {!isRestDay && (
            <Card title="Si hoy descansas">
              <dl className="space-y-3">
                {fuel.map(([label, withSession, atRest, unit]) => (
                  <div key={label} className="flex flex-wrap justify-between gap-2 text-sm">
                    <dt className="font-semibold text-text-secondary">{label}</dt>
                    <dd className="tabular-nums font-bold">
                      {formatInteger(withSession)} → {formatInteger(atRest)} {unit}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-xs text-text-secondary">
                Posponer es reversible y no cambia los datos del perfil.
              </p>
            </Card>
          )}
        </div>
      </div>
      <Card title="Evidencia utilizada">
        <EvidenceList citations={citations} />
      </Card>
    </div>
  );
}
