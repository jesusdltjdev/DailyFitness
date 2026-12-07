import type { Dashboard } from "../../api/client";
import { Card } from "../summary/Card";
import { decimal } from "./format";

const STATUS: Record<Dashboard["load"]["acwr_status"], string> = {
  underloaded: "Carga baja",
  optimal: "Equilibrada",
  caution: "Precaución",
  spike: "Pico de carga",
  cold_start: "Sin historial suficiente",
};

export function LoadCard({ load }: { load: Dashboard["load"] }) {
  const value = (n: number | null, digits = 0) => (n == null ? "—" : decimal(n, digits));
  const rows = [
    ["Ratio de carga (ACWR 7:28)", value(load.acwr, 2)],
    ["Carga aguda (7 días)", value(load.ewma_7)],
    ["Carga crónica (28 días)", value(load.ewma_28)],
    ["sRPE de fuerza (7 días)", value(load.srpe_strength_7d)],
    ["Monotonía (7 días)", value(load.monotony_7d, 2)],
  ];

  return (
    <Card
      title="Carga y fatiga combinada"
      titleClass="text-text-primary"
      aside={STATUS[load.acwr_status]}
    >
      <dl className="space-y-2">
        {rows.map(([label, shown]) => (
          <div key={label} className="flex items-baseline justify-between gap-2 text-sm">
            <dt className="text-text-secondary">{label}</dt>
            <dd className="tabular-nums font-semibold text-text-primary">{shown}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-text-muted">
        Indicador orientativo de progresión de carga, no predice lesiones.
      </p>
    </Card>
  );
}
