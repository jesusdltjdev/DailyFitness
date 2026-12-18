import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { countFinishedWeekSessions } from "../data/planAdvanceMapper";
import { MockStoreProvider } from "../MockStoreContext";
import { ShowcaseShell } from "../ShowcaseShell";
import { createScenarioProfile } from "../scenarios";
import { EntrenoTab } from "./EntrenoTab";
import { MonthlyPlanSheet } from "./MonthlyPlanSheet";
import { buildThirtyDayPlanCells, resolvePlanCellVisualState } from "./planCalendar";
import {
  buildGymRoutineSegments,
  buildHybridSessionSegments,
  buildSegmentsFromApiRunSegments,
  buildSegmentsFromApiWorkoutBlocks,
  resolveRunPrescription,
  type WorkoutSegment,
} from "./workoutStructure";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function sumSegmentWidths(segments: readonly WorkoutSegment[]): number {
  return segments.reduce((sum, seg) => sum + seg.widthPct, 0);
}

function readRenderedSegmentWidths(barElement: HTMLElement): number[] {
  const nodes = within(barElement).getAllByTestId("workout-structure-segment");
  return nodes.map((node) => Number(node.getAttribute("data-width-pct")));
}

describe("Week plan missed-day rendering (neutral rest language, CU-05/CU-08 data preserved)", () => {
  it("renders missed days as neutral rest cells without X or alert marks while keeping status='missed' in data", () => {
    const profile = createScenarioProfile("missed_session");
    const thursday = profile.week1Days.find((day) => day.dayKey === "J");
    expect(thursday?.status).toBe("missed");

    // CU-08 logic still counts the missed session as planned and not done
    const counts = countFinishedWeekSessions(profile.week1Days);
    expect(counts.sessionsPlanned).toBe(3);
    expect(counts.sessionsDone).toBe(1);

    // Visual state maps missed -> rest
    expect(thursday ? resolvePlanCellVisualState(thursday) : null).toBe("rest");

    const { container } = render(
      <MockStoreProvider initialScenarioId="missed_session">
        <EntrenoTab />
      </MockStoreProvider>,
    );

    const thursdayCell = screen.getByTestId("plan-day-cell-w1-J");
    expect(thursdayCell.getAttribute("data-plan-cell-state")).toBe("rest");
    expect(thursdayCell.textContent).toContain("Jue 3 dic, Descanso");
    expect(thursdayCell.textContent).not.toMatch(/[×xX✕✖]/);
    // No red/alert dot or any discipline dot inside the missed cell
    expect(thursdayCell.querySelectorAll(".rounded-full.h-1\\.5").length).toBe(0);

    // Legend is neutral and has no missed/failed entry
    const legend = screen.getByTestId("plan-calendar-legend");
    expect(legend.textContent).toContain("Running");
    expect(legend.textContent).toContain("Fuerza");
    expect(legend.textContent).toContain("Hoy");
    expect(legend.textContent).toContain("Descanso");
    expect(legend.textContent?.toLowerCase()).not.toContain("no realizada");
    expect(legend.textContent?.toLowerCase()).not.toContain("perdida");

    // Selecting the missed day shows neutral rest view in EntrenoTab
    fireEvent.click(thursdayCell);
    expect(screen.getByText("Descanso · Jue 3 dic")).toBeDefined();
    expect(screen.queryByText("Sesión no realizada")).toBeNull();
    expect(EMOJI_PATTERN.test(container.textContent ?? "")).toBe(false);
    expect((container.textContent ?? "").toLowerCase()).not.toContain("mesociclo");
  });

  it("renders missed days identically as neutral rest cells in MonthlyPlanSheet 30-day view", () => {
    const profile = createScenarioProfile("missed_session");
    render(
      <MonthlyPlanSheet
        profile={profile}
        activeRoutine={profile.savedRoutines[0] ?? null}
        onClose={() => undefined}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "Plan de 4 semanas" });
    const thursdayCell = within(dialog).getByTestId("plan-day-cell-w1-J");
    expect(thursdayCell.getAttribute("data-plan-cell-state")).toBe("rest");
    expect(thursdayCell.textContent).toContain("Jue 3 dic, Descanso");
    expect(within(dialog).queryByText("No realizada")).toBeNull();
  });
});

describe("Week plan drag / keyboard interaction -> 30-day view sharing PlanDayCell", () => {
  it("opens the 30-day view via pointer drag on the week-plan bar with 30 shared cells and today marked", () => {
    render(
      <MockStoreProvider initialScenarioId="hybrid_optimal">
        <EntrenoTab />
      </MockStoreProvider>,
    );

    const weekBar = screen.getByTestId("entreno-week-plan-bar");
    expect(screen.queryByRole("dialog", { name: "Plan de 4 semanas" })).toBeNull();

    fireEvent.pointerDown(weekBar, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 180,
      clientY: 100,
    });
    fireEvent.pointerMove(weekBar, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 182,
      clientY: 156,
    });
    fireEvent.pointerUp(weekBar, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 182,
      clientY: 160,
    });

    const dialog = screen.getByRole("dialog", { name: "Plan de 4 semanas" });
    const grid = within(dialog).getByTestId("monthly-plan-30day-grid");
    const cells = within(grid).getAllByRole("button");
    expect(cells).toHaveLength(30);

    // Today is marked with aria-current="date" and data-is-today="true"
    const todayCells = cells.filter((cell) => cell.getAttribute("data-is-today") === "true");
    expect(todayCells).toHaveLength(1);
    expect(todayCells[0]?.getAttribute("aria-current")).toBe("date");

    // Clicking a Week 2 outline cell updates the selected summary cleanly
    const day8Cell = cells[7];
    expect(day8Cell).toBeDefined();
    if (day8Cell) {
      fireEvent.click(day8Cell);
    }
    const summary = within(dialog).getByTestId("thirty-day-selected-summary");
    expect(summary.textContent).toContain("Semana 2");
  });

  it("opens the 30-day view via touch drag and respects prefers-reduced-motion fallback", () => {
    const matchMediaMock = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    vi.stubGlobal("matchMedia", matchMediaMock);

    render(
      <MockStoreProvider initialScenarioId="hybrid_optimal">
        <EntrenoTab />
      </MockStoreProvider>,
    );

    const weekBar = screen.getByTestId("entreno-week-plan-bar");
    fireEvent.touchStart(weekBar, { touches: [{ clientX: 160, clientY: 120 }] });
    fireEvent.touchMove(weekBar, { touches: [{ clientX: 160, clientY: 175 }] });
    // Reduced motion avoids translateY drag transform
    expect(weekBar.style.transform).toBe("");
    fireEvent.touchEnd(weekBar, { changedTouches: [{ clientX: 160, clientY: 180 }] });

    const dialog = screen.getByRole("dialog", { name: "Plan de 4 semanas" });
    expect(dialog.getAttribute("data-reduced-motion")).toBe("true");
    expect(within(dialog).getByTestId("monthly-plan-30day-grid")).toBeDefined();

    // Escape closes the 30-day sheet
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Plan de 4 semanas" })).toBeNull();

    vi.unstubAllGlobals();
  });

  it("opens the 30-day view via the keyboard-accessible handle button", () => {
    render(
      <MockStoreProvider initialScenarioId="hybrid_optimal">
        <EntrenoTab />
      </MockStoreProvider>,
    );

    const expandButton = screen.getByRole("button", {
      name: "Desliza o pulsa para ver 30 días del plan",
    });
    expect(expandButton.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(expandButton);

    expect(screen.getByRole("dialog", { name: "Plan de 4 semanas" })).toBeDefined();
    expect(buildThirtyDayPlanCells(createScenarioProfile("hybrid_optimal"))).toHaveLength(30);
  });
});

describe("Proportional workout structure bar (widths sum to 100 % and match prescription)", () => {
  it("easy run: segments sum to 100 % and match EntrenoTab and RunningPreSessionDetail 1:1", () => {
    const profile = createScenarioProfile("hybrid_optimal");
    const today = profile.week1Days.find((day) => day.dayKey === "L");
    const resolved = resolveRunPrescription({ day: today });

    expect(resolved.sessionKind).toBe("easy_run");
    expect(resolved.segments.map((s) => s.kind)).toEqual(["warmup", "main", "cooldown"]);
    expect(resolved.segments.map((s) => s.zone)).toEqual(["Z1", "Z2", "Z1"]);
    expect(sumSegmentWidths(resolved.segments)).toBeCloseTo(100, 5);
    // 6 min warmup + 33 min main + 6 min cooldown = 45 min -> 13.33%, 73.33%, 13.33%
    expect(resolved.segments[0]?.widthPct).toBeCloseTo(13.34, 2);
    expect(resolved.segments[1]?.widthPct).toBeCloseTo(73.33, 2);
    expect(resolved.segments[2]?.widthPct).toBeCloseTo(13.33, 2);

    render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });
    fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));

    const cardBar = within(phone).getByTestId("entreno-running-structure-bar");
    const cardWidths = readRenderedSegmentWidths(cardBar);
    expect(cardWidths.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);

    // Open RunningPreSessionDetail and assert exact same proportional segments
    fireEvent.click(within(phone).getByTestId("entreno-running-today-card"));
    const detailBar = within(phone).getByTestId("running-detail-structure-bar");
    const detailWidths = readRenderedSegmentWidths(detailBar);
    expect(detailWidths).toEqual(cardWidths);
    expect(detailWidths.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);
  });

  it("intervals: segments sum to 100 % for both 4×6 min Z3 and 5×800 m VO2 Max, including after editing reps/toggles", () => {
    const profile = createScenarioProfile("hybrid_optimal");
    const thursday = profile.week1Days.find((day) => day.dayKey === "J");
    const thursdayIntervals = resolveRunPrescription({ day: thursday });

    expect(thursdayIntervals.sessionKind).toBe("intervals");
    expect(thursdayIntervals.isIntervals).toBe(true);
    expect(thursdayIntervals.repsCount).toBe(4);
    expect(sumSegmentWidths(thursdayIntervals.segments)).toBeCloseTo(100, 5);
    expect(thursdayIntervals.segments.filter((s) => s.kind === "work")).toHaveLength(4);
    expect(thursdayIntervals.segments.filter((s) => s.kind === "recovery")).toHaveLength(3);

    const vo2Catalog = resolveRunPrescription({ selectedPreviewId: "run-vo2-5x800" });
    expect(vo2Catalog.sessionKind).toBe("intervals");
    expect(vo2Catalog.segments.filter((s) => s.kind === "work")).toHaveLength(5);
    expect(vo2Catalog.segments.filter((s) => s.zone === "Z5")).toHaveLength(5);
    expect(sumSegmentWidths(vo2Catalog.segments)).toBeCloseTo(100, 5);

    // UI check on Thursday intervals + adding a rep + disabling warmup still sums to 100%
    render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });
    fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));
    fireEvent.click(within(phone).getByRole("button", { name: /Jue 3 dic/i }));

    const cardBar = within(phone).getByTestId("entreno-running-structure-bar");
    const cardWidths = readRenderedSegmentWidths(cardBar);
    expect(cardWidths).toHaveLength(9); // warmup + 4 work + 3 rec + cooldown
    expect(cardWidths.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);

    fireEvent.click(within(phone).getByTestId("entreno-running-today-card"));
    const detail = within(phone).getByTestId("running-pre-session-detail");
    fireEvent.click(within(detail).getByRole("button", { name: "Sumar serie" }));
    fireEvent.click(within(detail).getByRole("switch", { name: "Activar calentamiento" }));

    const updatedBar = within(detail).getByTestId("running-detail-structure-bar");
    const updatedWidths = readRenderedSegmentWidths(updatedBar);
    expect(updatedWidths).toHaveLength(10); // 5 work + 4 rec + cooldown (no warmup)
    expect(updatedWidths.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);
  });

  it("long run: segments sum to 100 % for steady 70 min Z2 and progressive 85 min Z2–Z3 long runs", () => {
    const optimal = createScenarioProfile("hybrid_optimal");
    const friday = optimal.week1Days.find((day) => day.dayKey === "V");
    const steadyLong = resolveRunPrescription({ day: friday });

    expect(steadyLong.sessionKind).toBe("long_run");
    expect(steadyLong.durationMin).toBe(70);
    expect(sumSegmentWidths(steadyLong.segments)).toBeCloseTo(100, 5);
    const mainSeg = steadyLong.segments.find((s) => s.kind === "main");
    const warmupSeg = steadyLong.segments.find((s) => s.kind === "warmup");
    expect((mainSeg?.widthPct ?? 0) > (warmupSeg?.widthPct ?? 0) * 4).toBe(true);

    const moderate = createScenarioProfile("moderate_change");
    const progressiveFri = moderate.week1Days.find((day) => day.dayKey === "V");
    const progressiveLong = resolveRunPrescription({ day: progressiveFri });

    expect(progressiveLong.sessionKind).toBe("long_run");
    expect(progressiveLong.segments.map((s) => s.zone)).toEqual(["Z1", "Z2", "Z3", "Z1"]);
    expect(sumSegmentWidths(progressiveLong.segments)).toBeCloseTo(100, 5);

    // Render Friday long run on EntrenoTab
    render(
      <MockStoreProvider initialScenarioId="hybrid_optimal">
        <EntrenoTab />
      </MockStoreProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Vie 4 dic/i }));
    const bar = screen.getByTestId("entreno-running-structure-bar");
    const widths = readRenderedSegmentWidths(bar);
    expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);
  });

  it("hybrid / gym session: gym card bar and hybrid/API block segments strictly sum to 100 %", () => {
    const profile = createScenarioProfile("hybrid_optimal");
    const routine = profile.savedRoutines[0];
    expect(routine).toBeDefined();
    if (!routine) return;

    const gymSegments = buildGymRoutineSegments(routine);
    expect(gymSegments[0]?.kind).toBe("warmup");
    expect(gymSegments[gymSegments.length - 1]?.kind).toBe("cooldown");
    expect(gymSegments.filter((s) => s.kind === "strength")).toHaveLength(routine.exercises.length);
    expect(sumSegmentWidths(gymSegments)).toBeCloseTo(100, 5);

    const runPrescription = resolveRunPrescription({
      day: profile.week1Days.find((d) => d.dayKey === "S"),
    });
    const hybridSegments = buildHybridSessionSegments(runPrescription, routine);
    expect(hybridSegments.some((s) => s.zone === "Z2")).toBe(true);
    expect(hybridSegments.some((s) => s.zone === "strength")).toBe(true);
    expect(sumSegmentWidths(hybridSegments)).toBeCloseTo(100, 5);

    // API WorkoutBlock & RunSegment mappers also sum to 100%
    const apiHybrid = buildSegmentsFromApiWorkoutBlocks([
      {
        block_type: "warmup",
        discipline: "running",
        duration_min: 5,
        zone: "Z1",
        target_rpe: 3,
        muscle_groups: [],
      },
      {
        block_type: "main",
        discipline: "running",
        duration_min: 30,
        zone: "Z2",
        target_rpe: 5,
        muscle_groups: [],
      },
      {
        block_type: "cooldown",
        discipline: "running",
        duration_min: 5,
        zone: "Z1",
        target_rpe: 3,
        muscle_groups: [],
      },
      {
        block_type: "strength",
        discipline: "strength",
        duration_min: 45,
        zone: null,
        target_rpe: 7,
        muscle_groups: [],
      },
    ]);
    expect(sumSegmentWidths(apiHybrid)).toBeCloseTo(100, 5);

    const apiIntervals = buildSegmentsFromApiRunSegments([
      {
        repeat_count: 1,
        steps: [
          {
            step_type: "warmup",
            duration_s: 600,
            distance_m: null,
            zone: "Z2",
            target_rpe: 4,
            hr_min_bpm: 130,
            hr_max_bpm: 145,
          },
        ],
      },
      {
        repeat_count: 4,
        steps: [
          {
            step_type: "work",
            duration_s: 240,
            distance_m: 1000,
            zone: "Z4",
            target_rpe: 8,
            hr_min_bpm: 164,
            hr_max_bpm: 174,
          },
          {
            step_type: "recovery",
            duration_s: 120,
            distance_m: null,
            zone: "Z1",
            target_rpe: 3,
            hr_min_bpm: 125,
            hr_max_bpm: 138,
          },
        ],
      },
      {
        repeat_count: 1,
        steps: [
          {
            step_type: "cooldown",
            duration_s: 480,
            distance_m: null,
            zone: "Z1",
            target_rpe: 3,
            hr_min_bpm: 120,
            hr_max_bpm: 135,
          },
        ],
      },
    ]);
    expect(sumSegmentWidths(apiIntervals)).toBeCloseTo(100, 5);

    // Rendered gym structure bar on EntrenoTab sums to 100%
    render(
      <MockStoreProvider initialScenarioId="hybrid_optimal">
        <EntrenoTab />
      </MockStoreProvider>,
    );
    const gymBar = screen.getByTestId("entreno-gym-structure-bar");
    const gymWidths = readRenderedSegmentWidths(gymBar);
    expect(gymWidths.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);
  });
});
