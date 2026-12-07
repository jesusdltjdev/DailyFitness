import { useEffect, useState } from "react";
import { getRun, listRuns, type RunSample } from "../../api/client";
import { RouteMap } from "../run/RouteMap";

/** The route of the run behind "Última actividad". Nothing is shown without GPS. */
export function LastRunRoute({ userId, date }: { userId: string; date: string }) {
  const [series, setSeries] = useState<RunSample[]>([]);

  useEffect(() => {
    let cancelled = false;
    setSeries([]);
    const load = async () => {
      const list = await listRuns({ path: { user_id: userId } });
      // Runs arrive most recent first.
      const latest = list.data?.runs[0];
      if (latest?.date !== date) return;
      const run = await getRun({ path: { user_id: userId, run_id: latest.run_id } });
      if (!cancelled) setSeries(run.data?.detail?.series ?? []);
    };
    // The card stands without its drawing.
    load().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId, date]);

  if (series.filter(({ lat, lon }) => lat != null && lon != null).length < 2) return null;
  return (
    <div className="mt-3">
      <RouteMap series={series} />
    </div>
  );
}
