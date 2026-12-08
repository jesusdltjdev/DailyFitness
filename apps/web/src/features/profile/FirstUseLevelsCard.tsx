import { type FormEvent, useState } from "react";
import { type AthleteLevel, type AthleteLevels, setAthleteLevel } from "../../api/client";
import { ATHLETE_LEVEL_OPTIONS, BEGINNER_NOTE } from "./athleteLevels";

type Status = "idle" | "saving" | "error";

/**
 * Blocking first-use card on the personal profile: both questions are required,
 * nothing is pre-selected, and there is no skip path until both are answered.
 */
export function FirstUseLevelsCard({
  userId,
  levels,
  onCompleted,
}: {
  userId: string;
  levels: AthleteLevels;
  onCompleted: (next: AthleteLevels) => void;
}) {
  const [running, setRunning] = useState<AthleteLevel | null>(
    levels.running.origin !== null ? levels.running.level : null,
  );
  const [strength, setStrength] = useState<AthleteLevel | null>(
    levels.strength.origin !== null ? levels.strength.level : null,
  );
  const [status, setStatus] = useState<Status>("idle");

  const canSubmit = running !== null && strength !== null && status !== "saving";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!running || !strength || status === "saving") return;
    setStatus("saving");
    try {
      const runningRes = await setAthleteLevel({
        path: { user_id: userId, discipline: "running" },
        body: { level: running },
      });
      if (runningRes.error || !runningRes.data) {
        setStatus("error");
        return;
      }
      const strengthRes = await setAthleteLevel({
        path: { user_id: userId, discipline: "strength" },
        body: { level: strength },
      });
      if (strengthRes.error || !strengthRes.data) {
        setStatus("error");
        return;
      }
      setStatus("idle");
      onCompleted(strengthRes.data);
    } catch {
      setStatus("error");
    }
  };

  return (
    <section
      aria-labelledby="first-use-levels-title"
      className="mx-auto max-w-2xl rounded-[22px] border border-border-hairline bg-surface-card p-6 shadow-xs"
    >
      <h2
        id="first-use-levels-title"
        className="text-lg font-semibold tracking-tight text-text-primary"
      >
        Elige tu nivel inicial
      </h2>
      <p className="mt-1.5 text-sm text-text-secondary">
        Antes de continuar en tu perfil personal, responde a estas dos preguntas para ajustar tus
        sesiones y el plan de entrenamiento. Tu elección siempre manda y podrás cambiarla después en
        Perfil.
      </p>
      <p className="mt-3 rounded-xl bg-surface-subtle px-3.5 py-2.5 text-xs font-medium text-text-secondary">
        {BEGINNER_NOTE}
      </p>

      <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-5">
        <QuestionGroup
          legend="¿Cuál es tu nivel en carrera?"
          selected={running}
          disabled={status === "saving"}
          onSelect={setRunning}
        />

        <QuestionGroup
          legend="¿Cuál es tu nivel en fuerza?"
          selected={strength}
          disabled={status === "saving"}
          onSelect={setStrength}
        />

        {status === "error" && (
          <p role="alert" className="text-sm text-macro-protein">
            No se pudieron guardar tus niveles. Inténtalo de nuevo.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-4">
          <p className="text-xs text-text-muted">
            {running && strength
              ? "El nivel ajusta orientación deportiva y no evalúa tu salud."
              : "Responde a las dos preguntas para continuar."}
          </p>
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-xl bg-domain-running-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {status === "saving" ? "Guardando…" : "Guardar niveles"}
          </button>
        </div>
      </form>
    </section>
  );
}

function QuestionGroup({
  legend,
  selected,
  disabled,
  onSelect,
}: {
  legend: string;
  selected: AthleteLevel | null;
  disabled: boolean;
  onSelect: (level: AthleteLevel) => void;
}) {
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="mb-2 text-sm font-semibold text-text-primary">{legend}</legend>
      <div className="grid gap-2">
        {ATHLETE_LEVEL_OPTIONS.map((option) => {
          const isSelected = selected === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(option.id)}
              className={`flex w-full flex-col rounded-2xl border px-4 py-3 text-left transition disabled:cursor-not-allowed ${
                isSelected
                  ? "border-domain-running-ink bg-domain-running/8 shadow-xs"
                  : "border-border-hairline bg-surface-subtle/50 hover:bg-surface-subtle"
              }`}
            >
              <span className="text-sm font-semibold text-text-primary">{option.label}</span>
              <span className="mt-0.5 text-xs text-text-secondary">{option.definition}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
