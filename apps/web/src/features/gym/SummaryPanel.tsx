import type { SessionSummaryResult } from "../../api/client";
import { MuscleMap } from "./MuscleMap";

interface SummaryPanelProps {
  summary: SessionSummaryResult;
  nameOf: (exerciseId: string) => string;
  durationMin: number;
  srpe: number;
}

const TILE = "rounded-2xl bg-surface-subtle p-4";
const kg = (value: number) => `${value.toLocaleString("es-ES")} kg`;

export function SummaryPanel({ summary, nameOf, durationMin, srpe }: SummaryPanelProps) {
  const count = summary.records.length;
  const tiles = [
    ["Volumen total", kg(summary.tonnage_kg)],
    ["Récords (PR)", `${count}`],
    ["Series efectivas", `${summary.effective_sets}`],
    ["Esfuerzo (sRPE)", `${srpe} / 10`],
  ];
  return (
    <section aria-label="Resumen post-sesión" className="mt-4 space-y-4">
      <p className="text-sm text-text-secondary">Resumen post-sesión · {durationMin} min</p>
      <dl className="grid grid-cols-2 gap-3">
        {tiles.map(([label, value]) => (
          <div key={label} className={TILE}>
            <dt className="text-xs font-semibold uppercase text-text-muted">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <MuscleMap sets={summary.fractional_sets} />
      {count > 0 && (
        <div className={TILE}>
          <p className="text-xs font-semibold uppercase text-domain-nutrition-ink">
            ★ Récords logrados hoy
          </p>
          <ul className="mt-2 space-y-1 text-sm font-semibold">
            {summary.records.map((r) => (
              <li key={r.exercise_id}>
                {nameOf(r.exercise_id)} · {kg(r.weight_kg)} × {r.reps}
                {r.e1rm_gain_kg !== null && r.e1rm_kg !== null
                  ? ` (1RM estimado ${kg(r.e1rm_kg)}, +${kg(r.e1rm_gain_kg)})`
                  : ` (+${kg(r.weight_gain_kg ?? 0)})`}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
