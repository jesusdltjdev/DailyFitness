import type { Dashboard } from "../../api/client";
import { Card } from "./Card";
import { formatSleep } from "./format";

export const HRV_STATUS: Record<
  Dashboard["hrv"]["hrv_status"],
  { label: string; className: string }
> = {
  calibrating: { label: "Calibrando", className: "text-text-secondary" },
  optimal: { label: "Equilibrado", className: "text-domain-nutrition-ink" },
  suppressed_moderate: { label: "Algo bajo", className: "text-domain-strength-ink" },
  suppressed_critical: { label: "Muy bajo", className: "text-macro-protein" },
  parasympathetic_saturation_alert: { label: "Atípico", className: "text-domain-strength-ink" },
};

export function SleepCard({ night }: { night: Dashboard["days"][number] | undefined }) {
  return (
    <Card title="Sueño" titleClass="text-domain-sleep">
      {night?.sleep_hours == null ? (
        <p className="text-sm text-text-secondary">Sin registro de sueño.</p>
      ) : (
        <>
          <p className="tabular-nums text-4xl font-bold tracking-tight">
            {formatSleep(night.sleep_hours)}
          </p>
          {night.sleep_efficiency_pct != null && (
            <p className="mt-2 text-xs text-text-secondary">
              Eficiencia {Math.round(night.sleep_efficiency_pct)} %
            </p>
          )}
        </>
      )}
    </Card>
  );
}

export function HrvCard({
  hrv,
  night,
}: {
  hrv: Dashboard["hrv"];
  night: Dashboard["days"][number] | undefined;
}) {
  const status = HRV_STATUS[hrv.hrv_status];
  // The band is computed on ln(ms): convert it back to milliseconds.
  const band = hrv.swc1_range?.map((value) => Math.round(Math.exp(value)));

  return (
    <Card
      title="VHR"
      titleClass="text-domain-running-ink"
      aside={<span className={`font-semibold ${status.className}`}>{status.label}</span>}
    >
      <p className="tabular-nums text-4xl font-bold tracking-tight">
        {night?.hrv_ms != null ? Math.round(night.hrv_ms) : "—"}
        <span className="ml-1 text-base font-medium text-text-secondary">ms</span>
      </p>
      {band && (
        <p className="tabular-nums mt-2 text-xs text-text-secondary">
          Basal {band[0]}–{band[1]} ms
        </p>
      )}
    </Card>
  );
}
