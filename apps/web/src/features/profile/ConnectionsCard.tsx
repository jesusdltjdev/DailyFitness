import { useState } from "react";
import type { GarminSyncResult } from "../../api/client";
import { Card } from "../summary/Card";
import { formatDay } from "../summary/format";
import type { GarminSync, SyncDays } from "./useGarminSync";

const RANGES: SyncDays[] = [7, 14, 28];

export function ConnectionsCard({
  isDemo,
  lastDataDate,
  sync,
}: {
  isDemo: boolean;
  lastDataDate: string | null;
  sync: GarminSync;
}) {
  return (
    <Card
      title="Conexiones"
      aside={lastDataDate ? `Último dato: ${formatDay(lastDataDate)}` : "Sin datos todavía"}
    >
      {isDemo ? (
        <p className="text-sm text-text-secondary">
          Perfil de demostración con datos sintéticos y de solo lectura: no admite conexiones.
        </p>
      ) : (
        <GarminPanel sync={sync} />
      )}
    </Card>
  );
}

function GarminPanel({ sync }: { sync: GarminSync }) {
  const [days, setDays] = useState<SyncDays>(14);
  const isRunning = sync.state.status === "running";

  return (
    <div className="rounded-2xl bg-surface-subtle p-4">
      <h3 className="text-base font-semibold">Garmin Connect</h3>
      <p className="mt-1 text-sm text-text-secondary">
        Trae sueño, VHR, FC en reposo y entrenamientos a esta instalación local.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="text-sm font-semibold">
          Periodo
          <select
            value={days}
            disabled={isRunning}
            onChange={(e) => setDays(Number(e.target.value) as SyncDays)}
            className="ml-2 rounded-xl border border-border-hairline bg-surface-card px-3 py-2 font-medium"
          >
            {RANGES.map((range) => (
              <option key={range} value={range}>
                {range} días
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={isRunning}
          onClick={() => void sync.run(days)}
          className="rounded-full bg-domain-running-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {isRunning ? "Sincronizando…" : "Sincronizar Garmin"}
        </button>
      </div>
      {isRunning && (
        <div role="status" className="mt-3 text-sm text-text-secondary">
          <progress aria-label="Sincronizando con Garmin" className="w-full" />
          <p>Puede tardar unos minutos. Puedes seguir usando la aplicación sin recargarla.</p>
        </div>
      )}
      {sync.state.status === "failed" && (
        <p role="alert" className="mt-3 text-sm text-macro-protein">
          {sync.state.message}
        </p>
      )}
      {sync.state.status === "done" && <SyncSummary result={sync.state.result} />}
    </div>
  );
}

function SyncSummary({ result }: { result: GarminSyncResult }) {
  const skipped = result.workouts_skipped;
  const reasons: Array<[string, number | undefined]> = [
    ["sin esfuerzo percibido anotado", skipped.without_rpe],
    ["carreras sin datos de ritmo suficientes", skipped.running_without_speed_cv],
    ["tipo de actividad no admitido", skipped.unsupported_type],
    ["datos incompletos", skipped.incomplete_data],
  ];
  return (
    <div role="status" className="mt-3 text-sm">
      <p className="font-semibold text-domain-nutrition-ink">
        Sincronizado del {formatDay(result.from_date)} al {formatDay(result.to_date)}
      </p>
      <p>
        Días con datos: {result.biometric_days_upserted} · Sesiones guardadas:{" "}
        {result.workouts_upserted}
      </p>
      {reasons
        .filter(([, count]) => count)
        .map(([reason, count]) => (
          <p key={reason} className="text-text-secondary">
            Sesiones omitidas ({reason}): {count}
          </p>
        ))}
    </div>
  );
}
