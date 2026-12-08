import type { BiometricsOverview } from "../api/client";

export type Band = NonNullable<BiometricsOverview["trends"]["hr_rest_band"]>;

/** Ink tokens only: they keep WCAG AA contrast as text and as chart marks on white. */
export const BAND: Record<Band, { name: string; text: string; fill: string; dot: string }> = {
  green: {
    name: "Verde",
    text: "text-domain-nutrition-ink",
    fill: "fill-domain-nutrition-ink",
    dot: "bg-domain-nutrition-ink",
  },
  amber: {
    name: "Ámbar",
    text: "text-macro-fat-ink",
    fill: "fill-macro-fat-ink",
    dot: "bg-macro-fat-ink",
  },
  red: {
    name: "Rojo",
    text: "text-macro-protein",
    fill: "fill-macro-protein",
    dot: "bg-macro-protein",
  },
};

/** The range is always written out: colour is never the only cue. */
export function RangeLabel({ band, children }: { band: Band; children: string }) {
  const { name, text, dot } = BAND[band];
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${text}`}>
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      {`${name} · ${children}`}
    </span>
  );
}
