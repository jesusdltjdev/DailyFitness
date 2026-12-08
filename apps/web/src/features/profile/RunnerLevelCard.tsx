import { useState } from "react";
import { type AthleteLevel, setAthleteLevel } from "../../api/client";
import { Card } from "../summary/Card";

const LEVELS: Array<[AthleteLevel, string]> = [
  ["beginner", "Principiante"],
  ["intermediate", "Intermedio"],
  ["experienced", "Con experiencia"],
];

const EFFECT: Record<AthleteLevel, string> = {
  beginner:
    "La deriva cardiaca (Pa:Hr) se sigue calculando y mostrando, pero no limita tus próximas sesiones.",
  intermediate:
    "Si la deriva cardiaca (Pa:Hr) de tu último rodaje supera el 8 %, la siguiente sesión se queda en Z2.",
  experienced:
    "Si la deriva cardiaca (Pa:Hr) de tu último rodaje supera el 8 %, la siguiente sesión se queda en Z2.",
};

type Status = "idle" | "saving" | "error";

export function RunnerLevelCard({
  userId,
  isDemo,
  level,
  onSaved,
}: {
  userId: string;
  isDemo: boolean;
  level: AthleteLevel;
  onSaved: (level: AthleteLevel) => void;
}) {
  const [status, setStatus] = useState<Status>("idle");

  const choose = async (next: AthleteLevel) => {
    if (next === level) return;
    setStatus("saving");
    try {
      const { error } = await setAthleteLevel({
        path: { user_id: userId, discipline: "running" },
        body: { level: next },
      });
      if (error) {
        setStatus("error");
        return;
      }
      setStatus("idle");
      onSaved(next);
    } catch {
      setStatus("error");
    }
  };

  return (
    <Card title="Nivel como corredor">
      <fieldset
        disabled={isDemo || status === "saving"}
        className="grid min-w-0 grid-cols-3 gap-1 rounded-2xl bg-surface-subtle p-1"
      >
        <legend className="sr-only">Nivel como corredor</legend>
        {LEVELS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={level === id}
            onClick={() => void choose(id)}
            className={`min-w-0 rounded-xl px-2 py-1.5 text-sm leading-tight disabled:cursor-not-allowed ${
              level === id ? "bg-surface-card font-semibold shadow-xs" : "text-text-secondary"
            }`}
          >
            {label}
          </button>
        ))}
      </fieldset>
      <p className="mt-3 text-sm text-text-secondary">{EFFECT[level]}</p>
      <p className="mt-2 text-xs text-text-muted">
        {isDemo
          ? "Los perfiles demo no se pueden modificar."
          : "Tu elección manda. La app también lo ajusta según tu constancia y te avisa."}
      </p>
      {status === "error" && (
        <p role="alert" className="mt-2 text-sm text-macro-protein">
          No se pudo guardar el nivel. Inténtalo de nuevo.
        </p>
      )}
    </Card>
  );
}
