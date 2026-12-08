import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getHistory, type History, type HistoryActivity } from "../../../api/client";
import { HistoryView } from "../HistoryView";

vi.mock("../../../api/client", () => ({ getHistory: vi.fn() }));

afterEach(cleanup);

// Invented values.
const activity = (changes: Partial<HistoryActivity>): HistoryActivity => ({
  workout_id: "run-1",
  date: "2026-03-11",
  started_at: "2026-03-11T07:30:00Z",
  discipline: "running",
  duration_min: 50,
  srpe: 6,
  load_au: 300,
  distance_m: 10000,
  pace_s_per_km: 300,
  hr_avg_bpm: 140,
  tonnage_kg: null,
  working_sets: null,
  source_device: "Reloj de prueba",
  ...changes,
});

const history: History = {
  as_of: "2026-03-11",
  month_sessions: 2,
  week: {
    start: "2026-03-09",
    end: "2026-03-15",
    sessions: 2,
    running_sessions: 1,
    strength_sessions: 1,
    other_sessions: 0,
    running_distance_m: 10000,
    training_load_au: 720,
    active_dates: ["2026-03-09", "2026-03-11"],
    sleep_avg_hours: null,
    sleep_efficiency_avg_pct: null,
  },
  activities: [
    activity({}),
    activity({
      workout_id: "gym-1",
      discipline: "strength",
      distance_m: null,
      pace_s_per_km: null,
      tonnage_kg: 4200,
      working_sets: 12,
    }),
  ],
};

const respond = (data: History) =>
  vi.mocked(getHistory).mockResolvedValue({ data } as Awaited<ReturnType<typeof getHistory>>);

describe("HistoryView", () => {
  it("lists sessions, filters them and opens a run", async () => {
    respond(history);
    const onOpenRun = vi.fn();
    render(<HistoryView userId="demo-optimo" onOpenRun={onOpenRun} />);

    expect(await screen.findByText(/5:00 \/km/)).toBeTruthy();
    expect(screen.getByText(/4\.200 kg/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ver carrera ›" }));
    expect(onOpenRun).toHaveBeenCalledWith("run-1");

    fireEvent.click(screen.getByRole("button", { name: "Gimnasio" }));
    expect(screen.queryByText(/5:00 \/km/)).toBeNull();
    expect(screen.getByText(/12 series/)).toBeTruthy();
  });

  it("shows the same pace as the run screen", async () => {
    // 72 min over 11 885 m is 363.47 s/km; the API sends it rounded to 363.5.
    const run = activity({ duration_min: 72, distance_m: 11885, pace_s_per_km: 363.5 });
    respond({ ...history, activities: [run] });
    render(<HistoryView userId="demo-doble" onOpenRun={vi.fn()} />);

    expect(await screen.findByText(/6:03 \/km/)).toBeTruthy();
  });

  it("shows an empty state without data", async () => {
    respond({ as_of: null, month_sessions: 0, week: null, activities: [] });
    render(<HistoryView userId="personal-garmin" onOpenRun={vi.fn()} />);

    expect(await screen.findByText("Todavía no hay datos registrados.")).toBeTruthy();
  });
});
