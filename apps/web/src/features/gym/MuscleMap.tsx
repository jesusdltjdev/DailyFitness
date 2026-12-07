import type { SessionSummaryResult } from "../../api/client";

type Group = keyof SessionSummaryResult["fractional_sets"];

const GROUP_NAMES: Record<Group, string> = {
  pecho_hombro: "Pecho y hombro",
  espalda: "Espalda",
  pierna: "Pierna",
  brazos_core: "Brazos y core",
};

// [x, y, width, height] of each region inside a 60 × 150 silhouette.
type Box = [number, number, number, number];
const LEGS: Box[] = [
  [18, 84, 10, 58],
  [32, 84, 10, 58],
];
const ARMS: Box[] = [
  [5, 34, 8, 40],
  [47, 34, 8, 40],
];
const FRONT: Partial<Record<Group, Box[]>> = {
  pecho_hombro: [
    [14, 29, 15, 17],
    [31, 29, 15, 17],
  ],
  brazos_core: [...ARMS, [20, 49, 20, 30]],
  pierna: LEGS,
};
const BACK: Partial<Record<Group, Box[]>> = {
  espalda: [[16, 29, 28, 40]],
  brazos_core: ARMS,
  pierna: LEGS,
};

function Body({
  title,
  regions,
  sets,
}: {
  title: string;
  regions: Partial<Record<Group, Box[]>>;
  sets: SessionSummaryResult["fractional_sets"];
}) {
  const most = Math.max(1, ...Object.values(sets));
  return (
    <figure className="text-center text-xs text-text-muted">
      <svg viewBox="0 0 60 150" className="mx-auto h-40" aria-hidden="true">
        <circle cx="30" cy="14" r="10" className="fill-surface-subtle" />
        {Object.entries(regions).flatMap(([group, boxes]) =>
          (boxes ?? []).map(([x, y, width, height]) => {
            const done = sets[group as Group] ?? 0;
            return (
              <rect
                key={`${group}-${x}-${y}`}
                x={x}
                y={y}
                width={width}
                height={height}
                rx="4"
                className={done ? "fill-domain-strength-ink" : "fill-surface-subtle"}
                opacity={done ? 0.35 + (0.65 * done) / most : 1}
              />
            );
          }),
        )}
      </svg>
      <figcaption>{title}</figcaption>
    </figure>
  );
}

export function MuscleMap({ sets }: { sets: SessionSummaryResult["fractional_sets"] }) {
  const worked = (Object.keys(GROUP_NAMES) as Group[]).filter((g) => sets[g]);
  return (
    <div>
      <div className="flex justify-center gap-10">
        <Body title="Frontal" regions={FRONT} sets={sets} />
        <Body title="Posterior" regions={BACK} sets={sets} />
      </div>
      <p className="mt-2 text-center text-sm text-text-secondary">
        {worked.map((g) => `${GROUP_NAMES[g]} ${sets[g]?.toLocaleString("es-ES")}`).join(" · ") ||
          "Sin series efectivas"}
        {worked.length > 0 && " series"}
      </p>
    </div>
  );
}
