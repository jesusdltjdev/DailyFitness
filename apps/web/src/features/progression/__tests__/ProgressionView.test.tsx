import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { type Dashboard, getProgression, type Progression } from "../../../api/client";
import { TrainingTabs } from "../TrainingTabs";

vi.mock("../../../api/client", () => ({ getProgression: vi.fn() }));

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(cleanup);

// Invented values.
const load = {
  acwr: null,
  acwr_status: "cold_start",
  ewma_7: null,
  ewma_28: null,
  monotony_7d: null,
  srpe_strength_7d: 0,
} as Dashboard["load"];

const group: Progression["strength"][number] = {
  muscle_group: "pierna",
  relative_progress_pct: 4.5,
  compared_exercises: 1,
  fractional_sets_7d: 6,
  sessions_30d: 3,
  top_exercise_name: "Sentadilla trasera",
  top_e1rm_kg: 100,
  trend: [],
};

const open = async (data: Progression) => {
  vi.mocked(getProgression).mockResolvedValue({ data } as Awaited<
    ReturnType<typeof getProgression>
  >);
  render(
    <TrainingTabs userId="demo-optimo" load={load}>
      <p>Contenido del plan</p>
    </TrainingTabs>,
  );
  expect(screen.getByText("Contenido del plan")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Progresión" }));
};

describe("ProgressionView", () => {
  it("shows running volume, load and strength progress", async () => {
    await open({
      as_of: "2026-03-11",
      running_weeks: [{ week_start: "2026-03-09", distance_km: 12.5, runs: 2 }],
      strength: [group],
    });

    expect(await screen.findByText("km esta semana", {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText("+4,5 %")).toBeTruthy();
    expect(screen.getByText("Sin historial suficiente")).toBeTruthy();
  });

  it("explains each missing block", async () => {
    await open({
      as_of: "2026-03-11",
      running_weeks: [{ week_start: "2026-03-09", distance_km: 0, runs: 0 }],
      strength: [{ ...group, top_e1rm_kg: null, fractional_sets_7d: 0 }],
    });

    expect(await screen.findByText("Sin carreras en las últimas 6 semanas.")).toBeTruthy();
    expect(screen.getByText("Sin series de fuerza registradas.")).toBeTruthy();
  });

  it("handles a profile with nothing recorded", async () => {
    await open({ as_of: null, running_weeks: [], strength: [] });

    expect(await screen.findByText("Todavía no hay datos registrados.")).toBeTruthy();
  });
});
