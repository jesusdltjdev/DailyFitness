import { useEffect, useState } from "react";
import { type Dashboard, getProgression, type Progression } from "../../api/client";
import { LoadCard } from "./LoadCard";
import { RunningVolumeCard } from "./RunningVolumeCard";
import { StrengthCard } from "./StrengthCard";

export function ProgressionView({ userId, load }: { userId: string; load: Dashboard["load"] }) {
  const [progression, setProgression] = useState<Progression | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getProgression({ path: { user_id: userId } })
      .then(({ data }) => {
        if (cancelled) return;
        if (data) setProgression(data);
        else setFailed(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (failed) return <p role="alert">No se pudo cargar la progresión.</p>;
  if (!progression) return <p className="text-sm text-text-secondary">Cargando progresión…</p>;
  if (!progression.as_of) {
    return <p className="text-sm text-text-secondary">Todavía no hay datos registrados.</p>;
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <RunningVolumeCard weeks={progression.running_weeks} />
      <LoadCard load={load} />
      <StrengthCard groups={progression.strength} />
    </div>
  );
}
