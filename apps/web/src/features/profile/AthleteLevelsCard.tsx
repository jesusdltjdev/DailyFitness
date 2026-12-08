import { useState } from "react";
import { type AthleteLevel, type AthleteLevels, setAthleteLevel } from "../../api/client";
import { Card } from "../summary/Card";
import { AutoLevelNotice } from "./AutoLevelNotice";
import {
  ATHLETE_LEVEL_OPTIONS,
  DISCIPLINE_LABELS,
  LEVEL_DISCIPLINES,
  type LevelDiscipline,
  levelDefinition,
  levelLabel,
} from "./athleteLevels";

const RUNNING_DRIFT_EFFECT: Record<AthleteLevel, string> = {
  beginner:
    "En carrera principiante la deriva cardiaca (Pa:Hr) se sigue mostrando, pero no limita tu siguiente sesión.",
  intermediate:
    "Si la deriva cardiaca (Pa:Hr) de tu último rodaje supera el 8 %, la siguiente sesión se queda en Z2.",
  experienced:
    "Si la deriva cardiaca (Pa:Hr) de tu último rodaje supera el 8 %, la siguiente sesión se queda en Z2.",
};

export function AthleteLevelsCard({
  userId,
  isDemo,
  levels,
  onUpdated,
}: {
  userId: string;
  isDemo: boolean;
  levels: AthleteLevels;
  onUpdated: (next: AthleteLevels) => void;
}) {
  const [saving, setSaving] = useState<LevelDiscipline | null>(null);
  const [error, setError] = useState(false);

  const choose = async (discipline: LevelDiscipline, next: AthleteLevel) => {
    if (isDemo || saving !== null || next === levels[discipline].level) return;
    setSaving(discipline);
    setError(false);
    try {
      const { data, error: apiError } = await setAthleteLevel({
        path: { user_id: userId, discipline },
        body: { level: next },
      });
      if (apiError || !data) {
        setError(true);
        return;
      }
      onUpdated(data);
    } catch {
      setError(true);
    } finally {
      setSaving(null);
    }
  };

  if (isDemo) {
    return (
      <Card title="Nivel" aside="Demo · solo lectura">
        <dl className="divide-y divide-border-hairline text-sm">
          {LEVEL_DISCIPLINES.map((discipline) => {
            const current = levels[discipline].level;
            return (
              <div
                key={discipline}
                className="flex flex-wrap items-baseline justify-between gap-2 py-2.5"
              >
                <dt className="font-semibold text-text-primary">{DISCIPLINE_LABELS[discipline]}</dt>
                <dd className="text-right">
                  <span className="font-semibold text-text-primary">{levelLabel(current)}</span>
                  <span className="block text-xs text-text-secondary">
                    {levelDefinition(current)}
                  </span>
                </dd>
              </div>
            );
          })}
        </dl>
        <p className="mt-3 text-xs text-text-muted">
          Los perfiles demo tienen un nivel fijo y no se pueden modificar.
        </p>
      </Card>
    );
  }

  return (
    <Card title="Nivel">
      <AutoLevelNotice userId={userId} levels={levels} onUpdated={onUpdated} className="mb-4" />

      <div className="space-y-4">
        {LEVEL_DISCIPLINES.map((discipline) => {
          const current = levels[discipline].level;
          return (
            <fieldset key={discipline} disabled={saving !== null} className="min-w-0 space-y-2">
              <legend className="mb-1.5 text-sm font-semibold text-text-primary">
                {DISCIPLINE_LABELS[discipline]}
              </legend>
              <div className="grid gap-1.5 rounded-2xl bg-surface-subtle p-1.5">
                {ATHLETE_LEVEL_OPTIONS.map((option) => {
                  const isSelected = current === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => void choose(discipline, option.id)}
                      className={`flex w-full flex-col rounded-xl px-3 py-2 text-left transition disabled:cursor-not-allowed ${
                        isSelected
                          ? "bg-surface-card shadow-xs"
                          : "text-text-secondary hover:bg-surface-card/60"
                      }`}
                    >
                      <span
                        className={`text-sm leading-tight ${
                          isSelected ? "font-semibold text-text-primary" : "font-medium"
                        }`}
                      >
                        {option.label}
                      </span>
                      <span className="mt-0.5 text-xs text-text-secondary">
                        {option.definition}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>

      <p className="mt-3 text-sm text-text-secondary">
        {RUNNING_DRIFT_EFFECT[levels.running.level]}
      </p>
      <p className="mt-2 text-xs text-text-muted">
        Tu elección manda. Si tu constancia cambia, la app puede ajustar el nivel automáticamente y
        avisarte para que puedas deshacerlo en un toque.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-macro-protein">
          No se pudo guardar el nivel. Inténtalo de nuevo.
        </p>
      )}
    </Card>
  );
}
