import type { Dashboard } from "../../api/client";
import { Meter, Ring } from "./Card";

const PARTS = [
  {
    key: "rest",
    label: "Descanso",
    barClass: "bg-domain-sleep",
    strokeClass: "stroke-domain-sleep",
  },
  {
    key: "nutrition",
    label: "Nutrición",
    barClass: "bg-domain-nutrition",
    strokeClass: "stroke-domain-nutrition",
  },
  {
    key: "activity",
    label: "Actividad",
    barClass: "bg-domain-strength",
    strokeClass: "stroke-domain-strength",
  },
] as const;

export function FitnessCard({ fitness }: { fitness: Dashboard["fitness"] }) {
  const parts = PARTS.map((part) => ({
    ...part,
    score: fitness[`${part.key}_score`],
    weight: fitness.active_weights[part.key] ?? 0,
  }));

  return (
    <section
      aria-label="Fitness Score"
      className="flex flex-wrap items-center justify-center gap-6 rounded-[22px] bg-surface-card p-6 shadow-xs"
    >
      <Ring
        segments={parts.map(({ weight, score, strokeClass }) => ({
          share: weight,
          fill: (score ?? 0) / 100,
          strokeClass,
        }))}
      >
        <span className="tabular-nums text-4xl font-bold">
          {fitness.fitness_score != null ? Math.round(fitness.fitness_score) : "—"}
        </span>
        <span className="text-xs text-text-secondary">Fitness Score</span>
      </Ring>
      <div className="min-w-48 flex-1 space-y-4">
        {parts.map(({ key, label, score, weight, barClass }) => (
          <Meter
            key={key}
            label={weight > 0 ? `${label} (${Math.round(weight * 100)}%)` : label}
            value={score != null ? String(Math.round(score)) : "Sin datos"}
            ratio={score != null ? score / 100 : null}
            barClass={barClass}
          />
        ))}
        {fitness.status !== "complete" && (
          <p className="text-xs text-text-muted">
            {fitness.status === "insufficient_data"
              ? "Faltan datos para calcular la puntuación."
              : "Puntuación parcial: los pesos se reparten entre los datos disponibles."}
          </p>
        )}
      </div>
    </section>
  );
}
