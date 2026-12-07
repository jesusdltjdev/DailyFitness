import { useEffect, useState } from "react";
import { getRun, listRuns, type Run, type RunSummary } from "../../api/client";
import { formatDay } from "../summary/format";
import { formatKm, RunDetailView } from "./RunDetailView";

const LOAD_ERROR = "No se pudieron cargar las carreras.";

export function RunView({ userId, initialRunId }: { userId: string; initialRunId?: string }) {
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listRuns({ path: { user_id: userId } })
      .then(({ data }) => {
        if (cancelled) return;
        if (!data) return setFailed(true);
        setRuns(data.runs);
        setRunId(initialRunId ?? data.runs[0]?.run_id ?? null);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [userId, initialRunId]);

  useEffect(() => {
    if (!runId) return;
    let cancelled = false;
    setRun(null);
    setFailed(false);
    getRun({ path: { user_id: userId, run_id: runId } })
      .then(({ data }) => {
        if (cancelled) return;
        if (data) setRun(data);
        else setFailed(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [userId, runId]);

  if (runs?.length === 0) {
    return <p className="text-sm text-text-secondary">Todavía no hay carreras registradas.</p>;
  }

  return (
    <div className="space-y-5">
      {failed && <p role="alert">{LOAD_ERROR}</p>}
      {runs && runId && (
        <label className="block text-sm font-semibold">
          Carrera
          <select
            value={runId}
            onChange={(event) => setRunId(event.target.value)}
            className="ml-3 rounded-xl border border-border-hairline bg-surface-card px-3 py-2 font-medium"
          >
            {runs.map((item) => (
              <option key={item.run_id} value={item.run_id}>
                {formatDay(item.date)} · {formatKm(item.distance_m)}
              </option>
            ))}
          </select>
        </label>
      )}
      {run && <RunDetailView run={run} />}
    </div>
  );
}
