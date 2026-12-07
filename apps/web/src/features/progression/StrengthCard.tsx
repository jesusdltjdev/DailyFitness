import { Line, LineChart } from "recharts";
import type { Progression } from "../../api/client";
import { Card } from "../summary/Card";
import { decimal, signedPct } from "./format";

type Group = Progression["strength"][number];

const NAMES: Record<Group["muscle_group"], string> = {
  pecho_hombro: "Pecho y hombro",
  espalda: "Espalda",
  pierna: "Pierna",
  brazos_core: "Brazos y core",
};

function GroupTile({ group }: { group: Group }) {
  const progress = group.relative_progress_pct;
  return (
    <li className="rounded-2xl bg-surface-subtle p-4">
      <h3 className="text-sm font-semibold text-text-primary">{NAMES[group.muscle_group]}</h3>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="tabular-nums text-2xl font-semibold text-text-primary">
          {progress == null ? "—" : signedPct(progress)}
        </p>
        {group.trend.length > 1 && (
          <div aria-hidden="true">
            <LineChart width={120} height={40} data={group.trend}>
              <Line
                dataKey="e1rm_kg"
                stroke="var(--color-domain-strength)"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </div>
        )}
      </div>
      {progress == null && group.top_e1rm_kg != null && (
        <p className="text-xs text-text-muted">Sin periodo anterior comparable</p>
      )}
      <p className="mt-2 text-xs text-text-secondary">
        {group.top_e1rm_kg == null
          ? "Sin series con e1RM en 30 días"
          : `${group.top_exercise_name ?? "Ejercicio"} ${decimal(group.top_e1rm_kg)} kg e1RM · ${group.sessions_30d} ${group.sessions_30d === 1 ? "sesión" : "sesiones"}`}
      </p>
      <p className="mt-1 text-xs text-text-muted">
        Estímulo 7 días: {decimal(group.fractional_sets_7d)} series
      </p>
    </li>
  );
}

export function StrengthCard({ groups }: { groups: Group[] }) {
  const empty = groups.every((g) => g.top_e1rm_kg == null && g.fractional_sets_7d === 0);
  return (
    <Card
      title="Progresión de fuerza"
      titleClass="text-domain-strength-ink"
      aside="30 días frente a los 30 anteriores"
      className="xl:col-span-2"
    >
      {empty ? (
        <p className="text-sm text-text-secondary">Sin series de fuerza registradas.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {groups.map((group) => (
            <GroupTile key={group.muscle_group} group={group} />
          ))}
        </ul>
      )}
    </Card>
  );
}
