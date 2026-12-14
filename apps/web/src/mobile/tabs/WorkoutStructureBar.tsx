import type { WorkoutSegment, WorkoutZone } from "./workoutStructure";

/**
 * Exact 32 W3C token colors from tokens/dailyfitness.tokens.json:
 * - Z1: color.garmin.z1 (#8E8E93 == text-tertiary)
 * - Z2: color.garmin.z2 (#007AFF == domain-running)
 * - Z3: color.garmin.z3 (#24A148 == domain-nutrition)
 * - Z4: color.garmin.z4 (#E06500 == domain-strength)
 * - Z5: color.garmin.z5 (#E02820)
 * - strength: color.domain.strength (#E06500 == domain-strength)
 */
const ZONE_BAR_CLASS: Record<WorkoutZone, string> = {
  Z1: "bg-text-tertiary",
  Z2: "bg-domain-running",
  Z3: "bg-domain-nutrition",
  Z4: "bg-domain-strength",
  Z5: "bg-[#E02820]",
  strength: "bg-domain-strength",
};

interface WorkoutStructureBarProps {
  segments: readonly WorkoutSegment[];
  ariaLabel: string;
  variant?: "compact" | "detailed";
  activeIntervalIndex?: number;
  onSelectInterval?: (intervalIndex: number) => void;
  testId?: string;
}

/**
 * Proportional workout structure bar driven directly by prescription segments.
 * Every segment renders with `width: ${seg.widthPct}%` summing strictly to 100%,
 * and height reflecting its intensity zone (Z1–Z5 / strength) using the 32 W3C tokens.
 */
export function WorkoutStructureBar({
  segments,
  ariaLabel,
  variant = "compact",
  activeIntervalIndex,
  onSelectInterval,
  testId = "workout-structure-bar",
}: WorkoutStructureBarProps) {
  if (segments.length === 0) {
    return null;
  }

  if (variant === "detailed") {
    return (
      <div
        data-testid={testId}
        className="mt-4 flex h-[96px] w-full items-end rounded-[14px] bg-surface-canvas/70 px-1.5 pt-2 pb-1"
        role="img"
        aria-label={ariaLabel}
      >
        {segments.map((segment) => {
          const zoneClass = ZONE_BAR_CLASS[segment.zone];
          const isInteractiveInterval =
            segment.kind === "work" &&
            segment.intervalIndex !== undefined &&
            onSelectInterval !== undefined;
          const isSelected = isInteractiveInterval && segment.intervalIndex === activeIntervalIndex;

          if (isInteractiveInterval && segment.intervalIndex !== undefined) {
            const blockNum = segment.intervalIndex;
            return (
              <div
                key={segment.id}
                data-testid="workout-structure-segment"
                data-segment-kind={segment.kind}
                data-segment-zone={segment.zone}
                data-width-pct={segment.widthPct}
                style={{ width: `${segment.widthPct}%` }}
                className="flex h-full min-w-[4px] items-end px-[1px]"
              >
                <button
                  type="button"
                  aria-label={`Seleccionar bloque ${blockNum}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectInterval(blockNum)}
                  style={{ height: `${segment.heightPct}%` }}
                  className={`w-full rounded-[6px] transition-opacity focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-domain-running-ink ${zoneClass} ${
                    isSelected
                      ? "ring-2 ring-domain-running-ink ring-offset-1"
                      : "opacity-90 hover:opacity-100"
                  }`}
                />
              </div>
            );
          }

          return (
            <div
              key={segment.id}
              data-testid="workout-structure-segment"
              data-segment-kind={segment.kind}
              data-segment-zone={segment.zone}
              data-width-pct={segment.widthPct}
              style={{ width: `${segment.widthPct}%` }}
              className="flex h-full min-w-[3px] items-end px-[1px]"
            >
              <span
                title={segment.label}
                style={{ height: `${segment.heightPct}%` }}
                className={`block w-full rounded-[6px] ${zoneClass}`}
              />
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div
      data-testid={testId}
      className="flex h-9 w-full items-end rounded-[12px] bg-surface-canvas px-1.5 pt-1.5 pb-1"
      role="img"
      aria-label={ariaLabel}
    >
      {segments.map((segment) => {
        const zoneClass = ZONE_BAR_CLASS[segment.zone];
        return (
          <div
            key={segment.id}
            data-testid="workout-structure-segment"
            data-segment-kind={segment.kind}
            data-segment-zone={segment.zone}
            data-width-pct={segment.widthPct}
            style={{ width: `${segment.widthPct}%` }}
            className="flex h-full min-w-[3px] items-end px-[1px]"
          >
            <span
              title={segment.label}
              style={{ height: `${segment.heightPct}%` }}
              className={`block w-full rounded-[5px] ${zoneClass}`}
            />
          </div>
        );
      })}
    </div>
  );
}
