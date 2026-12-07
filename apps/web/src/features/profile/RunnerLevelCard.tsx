import { useState } from "react";
import { type RunnerLevel, setRunnerLevel } from "../../api/client";
import { Card } from "../summary/Card";

const LEVELS: Array<[RunnerLevel, string]> = [
  ["beginner", "Principiante"],
  ["experienced", "Con experiencia"],
];

const EFFECT: Record<RunnerLevel, string> = {
  beginner:
    "La deriva cardiaca (Pa:Hr) se sigue calculando y mostrando, pero no limita tus próximas sesiones.",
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
  level: RunnerLevel;
  onSaved: (level: RunnerLevel) => void;
}) {
  const [status, setStatus] = useState<Status>("idle");

  const choose = async (next: RunnerLevel) => {
    if (next === level) return;
    setStatus("saving");
    try {
      const { error } = await setRunnerLevel({
        path: { user_id: userId },
        body: { runner_level: next },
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
        className="flex gap-1 rounded-full bg-surface-subtle p-1"
      >
        <legend className="sr-only">Nivel como corredor</legend>
        {LEVELS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={level === id}
            onClick={() => void choose(id)}
            className={`flex-1 rounded-full px-4 py-1.5 text-sm disabled:cursor-not-allowed ${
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
          : "Lo eliges tú; la app no lo deduce de tu historial."}
      </p>
      {status === "error" && (
        <p role="alert" className="mt-2 text-sm text-macro-protein">
          No se pudo guardar el nivel. Inténtalo de nuevo.
        </p>
      )}
    </Card>
  );
}
