import { useEffect, useState } from "react";
import { getHistory, type History } from "../../api/client";
import { ActivityList } from "./ActivityList";
import { WeekPanel } from "./WeekPanel";

export function HistoryView({
  userId,
  onOpenRun,
}: {
  userId: string;
  onOpenRun: (runId: string) => void;
}) {
  const [history, setHistory] = useState<History | null>(null);
  const [failed, setFailed] = useState(false);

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
      />
      <WeekPanel week={history.week} asOf={history.as_of} />
    </div>
  );
}
