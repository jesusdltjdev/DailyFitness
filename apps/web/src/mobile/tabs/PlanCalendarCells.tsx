import { useEffect, useRef, useState } from "react";
import type { PlanCalendarCellModel } from "./planCalendar";

const DRAG_OPEN_THRESHOLD_PX = 36;
const DRAG_ACTIVATE_THRESHOLD_PX = 10;
const MAX_DRAG_PREVIEW_PX = 42;

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    return undefined;
  }, []);

  return reduced;
}

export interface PlanDayCellProps {
  cell: PlanCalendarCellModel;
  selected?: boolean;
  showWeekdayLabel?: boolean;
  onSelect?: (cell: PlanCalendarCellModel) => void;
}

/**
 * Single shared calendar day cell used in both the 7-day week bar (EntrenoTab)
 * and the 30-day plan view (MonthlyPlanSheet).
 * Strictly uses the 32 W3C tokens and renders missed/rest days neutrally (no X or alert mark).
 */
export function PlanDayCell({
  cell,
  selected = false,
  showWeekdayLabel = false,
  onSelect,
}: PlanDayCellProps) {
  const showRunDot = cell.visualState === "run" || cell.visualState === "hybrid";
  const showStrengthDot = cell.visualState === "strength" || cell.visualState === "hybrid";
  const isRest = cell.visualState === "rest";

  const numberCircleClass = selected
    ? cell.isToday
      ? "bg-domain-running-ink text-surface-card"
      : "bg-text-primary text-surface-card"
    : cell.isToday
      ? "border-[1.5px] border-domain-running-ink bg-surface-card text-domain-running-ink"
      : isRest
        ? "text-text-muted"
        : cell.isDetailed
          ? "bg-surface-subtle text-text-primary"
          : "bg-surface-subtle/75 text-text-secondary";

  return (
    <button
      type="button"
      data-testid={`plan-day-cell-${cell.id}`}
      data-plan-cell-state={cell.visualState}
      data-is-today={cell.isToday ? "true" : "false"}
      data-is-detailed={cell.isDetailed ? "true" : "false"}
      aria-pressed={selected}
      aria-current={cell.isToday ? "date" : undefined}
      onClick={() => onSelect?.(cell)}
      className="hit-area relative flex flex-col items-center gap-1 rounded-[14px] py-1 transition-colors hover:bg-surface-canvas focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-domain-running-ink"
    >
      <span className="sr-only">{cell.ariaLabel}</span>
      {showWeekdayLabel && (
        <span
          aria-hidden="true"
          className={`text-[10.5px] font-semibold ${
            selected || cell.isToday ? "text-text-primary" : "text-text-muted"
          }`}
        >
          {cell.dayKey}
        </span>
      )}
      <span
        aria-hidden="true"
        className={`tabular-nums flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-bold min-[375px]:h-8 min-[375px]:w-8 min-[375px]:text-[13px] ${numberCircleClass}`}
      >
        {cell.dayNumber}
      </span>
      <span className="flex h-2 items-center justify-center gap-1">
        {showRunDot && (
          <span className="h-1.5 w-1.5 rounded-full bg-domain-running" aria-hidden="true" />
        )}
        {showStrengthDot && (
          <span className="h-1.5 w-1.5 rounded-full bg-domain-strength" aria-hidden="true" />
        )}
      </span>
    </button>
  );
}

export function PlanCalendarLegend({ className = "" }: { className?: string }) {
  return (
    <div
      data-testid="plan-calendar-legend"
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10.5px] font-medium text-text-muted ${className}`}
    >
      <span className="inline-flex items-center gap-1">
        <span className="h-1.5 w-1.5 rounded-full bg-domain-running" aria-hidden="true" />
        Running
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="h-1.5 w-1.5 rounded-full bg-domain-strength" aria-hidden="true" />
        Fuerza
      </span>
      <span className="inline-flex items-center gap-1">
        <span
          className="h-2.5 w-2.5 rounded-full border-[1.5px] border-domain-running-ink bg-surface-card"
          aria-hidden="true"
        />
        Hoy
      </span>
      <span className="inline-flex items-center gap-1">
        <span
          className="h-2 w-2 rounded-full border border-border-hairline bg-surface-subtle"
          aria-hidden="true"
        />
        Descanso
      </span>
    </div>
  );
}

interface PlanWeekBarProps {
  weekRangeLabel: string;
  cells: readonly PlanCalendarCellModel[];
  selectedDayKey: string;
  isThirtyDayOpen: boolean;
  onSelectDay: (cell: PlanCalendarCellModel) => void;
  onOpenThirtyDayView: () => void;
}

/**
 * Interactive 7-day week strip in EntrenoTab.
 * Supports downward pointer and touch drag (with reduced-motion fallback)
 * plus a keyboard-accessible handle button to open the 30-day plan view.
 */
export function PlanWeekBar({
  weekRangeLabel,
  cells,
  selectedDayKey,
  isThirtyDayOpen,
  onSelectDay,
  onOpenThirtyDayView,
}: PlanWeekBarProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [dragOffsetY, setDragOffsetY] = useState(0);

  const gestureRef = useRef<{
    active: boolean;
    source: "pointer" | "touch" | null;
    pointerId: number | null;
    startX: number;
    startY: number;
    lastDeltaY: number;
    didDrag: boolean;
  }>({
    active: false,
    source: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastDeltaY: 0,
    didDrag: false,
  });

  const resetGesture = () => {
    gestureRef.current = {
      active: false,
      source: null,
      pointerId: null,
      startX: 0,
      startY: 0,
      lastDeltaY: 0,
      didDrag: false,
    };
    setDragOffsetY(0);
  };

  const beginDrag = (
    source: "pointer" | "touch",
    clientX: number,
    clientY: number,
    pointerId: number | null,
  ) => {
    gestureRef.current = {
      active: true,
      source,
      pointerId,
      startX: clientX,
      startY: clientY,
      lastDeltaY: 0,
      didDrag: false,
    };
  };

  const updateDrag = (source: "pointer" | "touch", clientX: number, clientY: number) => {
    const g = gestureRef.current;
    if (!g.active || g.source !== source) return;
    const deltaY = clientY - g.startY;
    const deltaX = clientX - g.startX;
    if (deltaY > DRAG_ACTIVATE_THRESHOLD_PX && deltaY > Math.abs(deltaX)) {
      g.didDrag = true;
      g.lastDeltaY = deltaY;
      if (!prefersReducedMotion) {
        setDragOffsetY(Math.min(MAX_DRAG_PREVIEW_PX, Math.round(deltaY * 0.55)));
      }
    }
  };

  const endDrag = (source: "pointer" | "touch", clientY?: number) => {
    const g = gestureRef.current;
    if (!g.active || g.source !== source) return;
    const finalDeltaY =
      clientY !== undefined ? Math.max(g.lastDeltaY, clientY - g.startY) : g.lastDeltaY;
    const shouldOpen = finalDeltaY >= DRAG_OPEN_THRESHOLD_PX;
    const wasDrag = g.didDrag || shouldOpen;
    resetGesture();
    if (wasDrag) {
      gestureRef.current.didDrag = true;
      window.setTimeout(() => {
        gestureRef.current.didDrag = false;
      }, 0);
    }
    if (shouldOpen) {
      onOpenThirtyDayView();
    }
  };

  const handleSelectCell = (cell: PlanCalendarCellModel) => {
    if (gestureRef.current.didDrag) {
      gestureRef.current.didDrag = false;
      return;
    }
    onSelectDay(cell);
  };

  return (
    <section
      aria-label={`Semana actual ${weekRangeLabel}`}
      data-testid="entreno-week-plan-bar"
      onPointerDown={(event) => {
        if (event.pointerType === "touch") return;
        beginDrag("pointer", event.clientX, event.clientY, event.pointerId);
      }}
      onPointerMove={(event) => {
        if (event.pointerType === "touch") return;
        updateDrag("pointer", event.clientX, event.clientY);
      }}
      onPointerUp={(event) => {
        if (event.pointerType === "touch") return;
        endDrag("pointer", event.clientY);
      }}
      onPointerCancel={() => {
        if (gestureRef.current.source === "pointer") {
          resetGesture();
        }
      }}
      onTouchStart={(event) => {
        const touch = event.touches[0];
        if (!touch) return;
        beginDrag("touch", touch.clientX, touch.clientY, null);
      }}
      onTouchMove={(event) => {
        const touch = event.touches[0];
        if (!touch) return;
        updateDrag("touch", touch.clientX, touch.clientY);
      }}
      onTouchEnd={(event) => {
        const touch = event.changedTouches[0];
        endDrag("touch", touch?.clientY);
      }}
      onTouchCancel={() => {
        if (gestureRef.current.source === "touch") {
          resetGesture();
        }
      }}
      style={
        !prefersReducedMotion && dragOffsetY > 0
          ? { transform: `translateY(${dragOffsetY}px)` }
          : undefined
      }
      className={`touch-pan-x rounded-[22px] bg-surface-card px-2.5 pt-3 pb-2 shadow-[0_2px_10px_rgba(28,28,30,0.04)] ${
        prefersReducedMotion ? "" : "transition-transform duration-150"
      }`}
    >
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell) => (
          <PlanDayCell
            key={cell.id}
            cell={cell}
            selected={cell.dayKey === selectedDayKey}
            showWeekdayLabel
            onSelect={handleSelectCell}
          />
        ))}
      </div>

      <PlanCalendarLegend className="mt-2 border-t border-border-hairline pt-2" />

      <button
        type="button"
        data-testid="week-plan-expand-button"
        aria-label="Desliza o pulsa para ver 30 días del plan"
        aria-expanded={isThirtyDayOpen}
        onClick={onOpenThirtyDayView}
        className="mt-1.5 flex min-h-11 w-full cursor-grab flex-col items-center gap-1 rounded-[14px] py-1 text-text-muted transition-colors hover:bg-surface-canvas active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-domain-running-ink"
      >
        <span className="h-1 w-9 rounded-full bg-text-tertiary/60" aria-hidden="true" />
        <span className="text-[10.5px] font-medium">Desliza o pulsa para ver 30 días</span>
      </button>
    </section>
  );
}
