import type { RunSplit } from "../../api/client";
import { Card } from "../summary/Card";
import { formatPace } from "../summary/format";

const secondsPerMetre = (split: RunSplit) => split.duration_s / split.distance_m;

export function SplitsCard({ splits }: { splits: RunSplit[] }) {
  // The partial last kilometre does not compete for the best one.
  const full = splits.filter((split) => split.distance_m >= 1000);
  const fastest = Math.min(...(full.length ? full : splits).map(secondsPerMetre));

  return (
    <Card title="Parciales por kilómetro">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border-hairline text-left text-xs uppercase text-text-muted">
            <th className="py-2">Km</th>
            <th>Ritmo</th>
            <th className="w-2/5">Progresión</th>
            <th className="text-right">FC</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {splits.map((split, index) => {
            const best = split.distance_m >= 1000 && secondsPerMetre(split) === fastest;
            return (
              <tr
                // biome-ignore lint/suspicious/noArrayIndexKey: the kilometre is the identity
                key={index}
                className={best ? "bg-domain-running/10 font-semibold" : ""}
              >
                <td className="py-2">
                  {split.distance_m >= 1000
                    ? index + 1
                    : (index + split.distance_m / 1000).toLocaleString("es-ES", {
                        maximumFractionDigits: 2,
                      })}
                  {best && <span className="sr-only"> (mejor)</span>}
                </td>
                <td>{formatPace(split.duration_s / 60, split.distance_m)}</td>
                <td>
                  <div aria-hidden="true" className="h-1.5 rounded-full bg-surface-subtle">
                    <div
                      className="h-full rounded-full bg-domain-running"
                      style={{ width: `${Math.min(fastest / secondsPerMetre(split), 1) * 100}%` }}
                    />
                  </div>
                </td>
                <td className="text-right">
                  {split.hr_avg_bpm == null ? "–" : `${Math.round(split.hr_avg_bpm)} lpm`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
