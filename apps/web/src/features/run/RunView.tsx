import { useEffect, useState } from "react";
import { getRun, listRuns, type Run, type RunSummary } from "../../api/client";
import { StateNotice } from "../../components/StateNotice";
import { formatDay } from "../summary/format";
import { IntervalControl } from "./IntervalControl";
import { formatKm, RunDetailView } from "./RunDetailView";

const LOAD_ERROR = "No se pudieron cargar las carreras.";

export function RunView({
  userId,
  isDemo = false,
  initialRunId,
}: {
  userId: string;
  isDemo?: boolean;
  initialRunId?: string;
}) {
  // Defense in depth: personal profiles must never request external map tiles.
  const showMapTiles = isDemo && userId.startsWith("demo-");
  const canEdit = !isDemo && !userId.startsWith("demo-");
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

  // After a change of the interval mark: the run's name follows it.
  const reload = async (changedId: string) => {
    try {
      const [detail, list] = await Promise.all([
        getRun({ path: { user_id: userId, run_id: changedId } }),
        listRuns({ path: { user_id: userId } }),
      ]);
      if (!detail.data || !list.data) return setFailed(true);
      const fresh = detail.data;
      setRuns(list.data.runs);
      // Another run may have been picked while this one was being saved.
      setRun((current) => (current?.summary.run_id === changedId ? fresh : current));
    } catch {
      setFailed(true);
    }
  };

  if (runs?.length === 0) {
    return <StateNotice kind="empty" message="Todavía no hay carreras registradas." />;
  }

  return (
    <div className="space-y-5">
      {failed && <StateNotice kind="error" message={LOAD_ERROR} />}
      {!failed && (!runs || (runId && !run)) && (
        <StateNotice kind="loading" message="Cargando carreras…" />
      )}
      {runs && runId && (
        <label className="block text-sm font-semibold">
          Carrera
          <select
            value={runId}
            onChange={(event) => setRunId(event.target.value)}
            className="ml-3 rounded-xl border border-border-hairline bg-surface-card px-3 py-2 font-medium"
          >
            {/* A record can point to a run older than the listed ones. */}
            {run && !runs.some((item) => item.run_id === runId) && (
              <option value={runId}>
                {formatDay(run.summary.date)} · {formatKm(run.summary.distance_m)}
              </option>
            )}
            {runs.map((item) => (
              <option key={item.run_id} value={item.run_id}>
                {formatDay(item.date)} · {formatKm(item.distance_m)}
              </option>
            ))}
          </select>
        </label>
      )}
      {run && (
        <RunDetailView
          run={run}
          showMapTiles={showMapTiles}
          intervalControl={
            canEdit && (
              <IntervalControl
                key={run.summary.run_id}
                userId={userId}
                runId={run.summary.run_id}
                isInterval={run.is_interval}
                origin={run.interval_origin}
                onSaved={() => reload(run.summary.run_id)}
              />
            )
          }
        />
      )}
    </div>
  );
}
