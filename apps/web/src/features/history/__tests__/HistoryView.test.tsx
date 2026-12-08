import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getHistory,
  type History,
  type HistoryActivity,
  listStrengthSessions,
  rateStrengthSession,
} from "../../../api/client";
import { HistoryView } from "../HistoryView";

vi.mock("../../../api/client", () => ({
  getHistory: vi.fn(),
  listStrengthSessions: vi.fn(),
  rateStrengthSession: vi.fn(),
}));

afterEach(cleanup);

// Invented values.
const activity = (changes: Partial<HistoryActivity>): HistoryActivity => ({
  workout_id: "run-1",
  name: "Rodaje Z2 · 50 min",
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

const noRecords: History["records"] = { runs: [], longest_week: null, lifts: [] };

const records: History["records"] = {
  runs: [
    {
      kind: "best_pace_5k",
      workout_id: "run-old",
      name: "Rodaje Z2 · 40 min",
      date: "2025-11-02",
      distance_m: 8000,
      duration_min: 40,
      pace_s_per_km: 300,
    },
  ],
  longest_week: { start: "2025-10-27", end: "2025-11-02", distance_m: 21000, runs: 3 },
  lifts: [
    {
      exercise_id: "bench_press",
      exercise_name: "Press de banca con barra",
      e1rm_kg: 99,
      weight_kg: 90,
      reps: 3,
      workout_id: "gym-1",
      name: "Fuerza: tren superior",
      date: "2026-03-09",
    },
  ],
};

const history: History = {
  records: noRecords,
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
      name: "Fuerza: tren superior",
      discipline: "strength",
      distance_m: null,
      pace_s_per_km: null,
      tonnage_kg: 4200,
      working_sets: 12,
    }),
  ],
};

const respond = (data: History, againstAdviceWorkoutIds: string[] = []) => {
  vi.mocked(getHistory).mockResolvedValue({ data } as Awaited<ReturnType<typeof getHistory>>);
  vi.mocked(listStrengthSessions).mockResolvedValue({
    data: {
      sessions: againstAdviceWorkoutIds.map((workout_id) => ({
        workout_id,
        against_advice: true,
      })),
    },
  } as Awaited<ReturnType<typeof listStrengthSessions>>);
};

describe("HistoryView", () => {
  it("lists sessions, filters them and opens a run", async () => {
    respond(history);
    const onOpenRun = vi.fn();
    render(<HistoryView userId="demo-optimo" isDemo onOpenRun={onOpenRun} onRated={vi.fn()} />);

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
    render(<HistoryView userId="demo-doble" isDemo onOpenRun={vi.fn()} onRated={vi.fn()} />);

    expect(await screen.findByText(/6:03 \/km/)).toBeTruthy();
  });

  it("shows an empty state without data", async () => {
    respond({ as_of: null, month_sessions: 0, week: null, activities: [], records: noRecords });
    render(
      <HistoryView userId="personal-garmin" isDemo={false} onOpenRun={vi.fn()} onRated={vi.fn()} />,
    );

    expect(await screen.findByText("Todavía no hay datos registrados.")).toBeTruthy();
  });

  it("shows the records with their date and opens their sessions", async () => {
    respond({ ...history, records });
    const onOpenRun = vi.fn();
    render(<HistoryView userId="demo-optimo" isDemo onOpenRun={onOpenRun} onRated={vi.fn()} />);

    const panel = within(await screen.findByRole("region", { name: "Récords personales" }));
    expect(panel.getByText("Mejor ritmo medio · 5 km o más")).toBeTruthy();
    expect(panel.getByText("Rodaje Z2 · 40 min · 2 nov 2025")).toBeTruthy();
    expect(panel.getByText("21 km")).toBeTruthy();
    expect(panel.getByText(/media de la carrera completa/)).toBeTruthy();
    fireEvent.click(panel.getByRole("button", { name: /^Ver carrera/ }));
    expect(onOpenRun).toHaveBeenCalledWith("run-old");

    // The strength record leads to its session even when the list hides it.
    fireEvent.click(screen.getByRole("button", { name: "Carrera" }));
    expect(screen.queryByRole("heading", { name: "Fuerza: tren superior" })).toBeNull();
    fireEvent.click(panel.getByRole("button", { name: /^Ver sesión/ }));
    const session = screen.getByRole("heading", { name: "Fuerza: tren superior" });
    expect(document.activeElement).toBe(session.closest("li"));
  });

  it("explains that there are no records yet", async () => {
    respond(history);
    render(<HistoryView userId="demo-optimo" isDemo onOpenRun={vi.fn()} onRated={vi.fn()} />);

    expect(await screen.findByText(/Todavía no hay récords/)).toBeTruthy();
  });

  const unrated = activity({
    workout_id: "gym-2",
    discipline: "strength",
    srpe: null,
    load_au: null,
    distance_m: null,
    pace_s_per_km: null,
  });

  it("rates an unrated gym session and reloads", async () => {
    respond({ ...history, activities: [unrated] });
    vi.mocked(rateStrengthSession).mockResolvedValue({ response: { ok: true } } as never);
    const onRated = vi.fn();
    render(
      <HistoryView userId="personal-garmin" isDemo={false} onOpenRun={vi.fn()} onRated={onRated} />,
    );

    expect(await screen.findByText("Sin valorar · no cuenta en la carga")).toBeTruthy();
    const save = screen.getByRole("button", { name: "Guardar valoración" });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByRole("radio")).toHaveLength(10);

    respond({ ...history, activities: [{ ...unrated, srpe: 7, load_au: 350 }] });
    fireEvent.click(screen.getByRole("radio", { name: "7" }));
    fireEvent.click(save);

    expect(await screen.findByText("Carga 350 · sRPE 7")).toBeTruthy();
    expect(rateStrengthSession).toHaveBeenCalledWith({
      path: { user_id: "personal-garmin", workout_id: "gym-2" },
      body: { srpe: 7 },
    });
    expect(onRated).toHaveBeenCalledOnce();
  });

  it("offers no picker on a read-only profile", async () => {
    respond({ ...history, activities: [unrated] });
    render(<HistoryView userId="demo-optimo" isDemo onOpenRun={vi.fn()} onRated={vi.fn()} />);

    expect(await screen.findByText("Sin valorar · no cuenta en la carga")).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("shows the against-advice badge only on flagged strength sessions", async () => {
    respond(history, ["gym-1"]);
    render(
      <HistoryView userId="personal-garmin" isDemo={false} onOpenRun={vi.fn()} onRated={vi.fn()} />,
    );

    const badges = await screen.findAllByText("Hecho contra la recomendación");
    expect(badges).toHaveLength(1);
    const gymItem = screen.getByRole("heading", { name: "Fuerza: tren superior" }).closest("li");
    const runItem = screen.getByRole("heading", { name: "Rodaje Z2 · 50 min" }).closest("li");
    expect(within(gymItem as HTMLElement).getByText("Hecho contra la recomendación")).toBeTruthy();
    expect(within(runItem as HTMLElement).queryByText("Hecho contra la recomendación")).toBeNull();
  });
});
