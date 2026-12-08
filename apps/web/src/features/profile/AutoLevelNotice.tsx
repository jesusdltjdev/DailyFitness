import { useState } from "react";
import { type AthleteLevels, undoLevelChange } from "../../api/client";
import {
  autoChangeHeadline,
  autoChangeReason,
  LEVEL_DISCIPLINES,
  type LevelDiscipline,
} from "./athleteLevels";

export function AutoLevelNotice({
  userId,
  levels,
  onUpdated,
  className = "",
}: {
  userId: string;
  levels: AthleteLevels;
  onUpdated: (next: AthleteLevels) => void;
  className?: string;
}) {
  const [undoing, setUndoing] = useState<LevelDiscipline | null>(null);
  const [errorDiscipline, setErrorDiscipline] = useState<LevelDiscipline | null>(null);

  const automatic = LEVEL_DISCIPLINES.filter((discipline) => levels[discipline].origin === "auto");
  if (automatic.length === 0) return null;

  const handleUndo = async (discipline: LevelDiscipline) => {
    setUndoing(discipline);
    setErrorDiscipline(null);
    try {
      const { data, error } = await undoLevelChange({
        path: { user_id: userId, discipline },
      });
      if (error || !data) {
        setErrorDiscipline(discipline);
        return;
      }
      onUpdated(data);
    } catch {
      setErrorDiscipline(discipline);
    } finally {
      setUndoing(null);
    }
  };

  return (
    <section
      className={`space-y-2.5 ${className}`}
      aria-label="Avisos de cambio automático de nivel"
    >
      {automatic.map((discipline) => {
        const info = levels[discipline];
        const isBusy = undoing === discipline;
        return (
          <aside
            key={discipline}
            role="status"
            className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-domain-running/30 bg-surface-subtle p-4"
          >
            <div className="min-w-0 flex-1 space-y-1 text-sm">
              <p className="font-semibold text-text-primary">
                {autoChangeHeadline(discipline, info)}
              </p>
              <p className="text-text-secondary">
                Motivo: {autoChangeReason(info.previous_level, info.level)}
              </p>
              {errorDiscipline === discipline && (
                <p role="alert" className="text-xs font-medium text-macro-protein">
                  No se pudo deshacer el cambio. Inténtalo de nuevo.
                </p>
              )}
            </div>
            {info.can_undo && (
              <button
                type="button"
                disabled={undoing !== null}
                onClick={() => void handleUndo(discipline)}
                className="shrink-0 rounded-xl border border-domain-running-ink/30 bg-surface-card px-3.5 py-1.5 text-xs font-semibold text-domain-running-ink shadow-xs transition hover:bg-domain-running-ink hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isBusy ? "Deshaciendo…" : "Deshacer"}
              </button>
            )}
          </aside>
        );
      })}
    </section>
  );
}
