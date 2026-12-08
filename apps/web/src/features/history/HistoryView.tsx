import { useEffect, useState } from "react";
import { getHistory, type History } from "../../api/client";
import { ActivityList, type SessionFocus } from "./ActivityList";
import { RecordsPanel } from "./RecordsPanel";
import { WeekPanel } from "./WeekPanel";

export function HistoryView({
  userId,
  isDemo,
  onOpenRun,
  onRated,
}: {
  userId: string;
  isDemo: boolean;
  onOpenRun: (runId: string) => void;
  /** A rating changes the load figures of the other screens too. */
  onRated: () => void;
}) {
  const [history, setHistory] = useState<History | null>(null);
  const [failed, setFailed] = useState(false);
  // A new object on every request, so the same session can be shown twice.
  const [focus, setFocus] = useState<SessionFocus | null>(null);

  useEffect(() => {
    let cancelled = false;
    getHistory({ path: { user_id: userId } })
      .then(({ data }) => {
        if (cancelled) return;
        if (data) setHistory(data);
        else setFailed(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const rated = () => {
    onRated();
    getHistory({ path: { user_id: userId } })
      .then(({ data }) => (data ? setHistory(data) : setFailed(true)))
      .catch(() => setFailed(true));
  };

  if (failed) return <p role="alert">No se pudo cargar el historial.</p>;
  if (!history) return <p className="text-sm text-text-secondary">Cargando historial…</p>;
  if (!history.as_of || !history.week) {
    return <p className="text-sm text-text-secondary">Todavía no hay datos registrados.</p>;
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-5">
      <ActivityList
        activities={history.activities}
        asOf={history.as_of}
        monthSessions={history.month_sessions}
        onOpenRun={onOpenRun}
        focus={focus}
        rating={isDemo ? undefined : { userId, onRated: rated }}
      />
      <div className="space-y-5 xl:col-span-2">
        <WeekPanel week={history.week} asOf={history.as_of} />
        <RecordsPanel
          records={history.records}
          listedIds={new Set(history.activities.map((item) => item.workout_id))}
          onOpenRun={onOpenRun}
          onShowSession={(workoutId) => setFocus({ workoutId })}
        />
      </div>
    </div>
  );
}
