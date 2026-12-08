import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type DailyPrescription,
  type Dashboard,
  getRun,
  listRuns,
  type NutritionPlanResult,
} from "../../../api/client";
import { formatPace, formatSleep, weekOf } from "../format";
import { SummaryView } from "../SummaryView";

vi.mock("../../../api/client", () => ({ listRuns: vi.fn(async () => ({})), getRun: vi.fn() }));

afterEach(cleanup);

// Invented values: only the fields the summary reads.
const PLAN = {
  kcal_today: 2500,
  protein_g: 150,
  carbs_g: 300,
  fat_g: 70,
  pre_workout_cho_g_range: [40, 60],
  post_workout_cho_g_range: [50, 50],
  post_workout_pro_g: 30,
} as NutritionPlanResult;

const dashboard = (overrides: object = {}) =>
  ({
    as_of: "2026-03-04",
    profile: { user_id: "demo-optimo" },
    days: [{ date: "2026-03-04", sleep_hours: null, hrv_ms: null, nutrition: null }],
    workouts: [],
    fitness: {
      fitness_score: null,
      rest_score: null,
      nutrition_score: null,
      activity_score: null,
      active_weights: {},
      status: "insufficient_data",
    },
    hrv: { hrv_status: "calibrating", swc1_range: null },
    load: { acwr: null, acwr_status: "cold_start" },
    nutrition: { weekly_bank_net_kcal: 0 },
    ...overrides,
  }) as unknown as Dashboard;

const renderSummary = (
  data: Dashboard,
  prescription: DailyPrescription | null = null,
  plan: NutritionPlanResult = PLAN,
) =>
  render(
    <SummaryView
      dashboard={data}
      activePlan={plan}
      prescription={prescription}
      isRestMode={false}
      coach={null}
    />,
  );

const card = (name: string) => within(screen.getByRole("region", { name }));

describe("SummaryView", () => {
  it("shows empty states instead of inventing missing data", () => {
    renderSummary(dashboard());

    expect(card("Última actividad").getByText(/Sin actividades/)).toBeDefined();
    expect(card("Sueño").getByText("Sin registro de sueño.")).toBeDefined();
    expect(card("Nutrición").getByText("Sin ingesta registrada")).toBeDefined();
    expect(card("Fitness Score").getAllByText("Sin datos")).toHaveLength(3);
  });

  it("keeps the fuel before training when there is no refuel afterwards", () => {
    renderSummary(dashboard(), null, {
      ...PLAN,
      post_workout_cho_g_range: [0, 0],
      post_workout_pro_g: 0,
    });

    expect(card("Nutrición").getByText("40–60 g CH")).toBeDefined();
    expect(card("Nutrición").queryByText("Después de entrenar")).toBeNull();
  });

  it("derives remaining energy, week sessions and pace from real rows", () => {
    renderSummary(
      dashboard({
        days: [
          {
            date: "2026-03-04",
            sleep_hours: 7.5,
            sleep_efficiency_pct: null,
            hrv_ms: 55,
            nutrition: { intake_kcal: 2000, protein_g: 100, carbs_g: 200, fat_g: 50 },
          },
        ],
        workouts: [
          { date: "2026-03-01", discipline: "strength", duration_min: 45, srpe: 6 },
          {
            date: "2026-03-03",
            discipline: "running",
            duration_min: 50,
            srpe: 4,
            distance_m: 10000,
          },
        ],
      }),
    );

    expect(card("Nutrición").getByText("Restan 500 kcal")).toBeDefined();
    // 1 March is the previous week's Sunday.
    expect(card("Constancia semanal").getByText("1 sesión esta semana")).toBeDefined();
    expect(card("Última actividad").getByText("10 km · 5:00 /km · 50 min")).toBeDefined();
    expect(card("Sueño").getByText("7h 30m")).toBeDefined();
  });

  it("draws the route of the latest run", async () => {
    vi.mocked(listRuns).mockResolvedValue({
      data: { runs: [{ run_id: "run-1", date: "2026-03-03" }] },
    } as Awaited<ReturnType<typeof listRuns>>);
    vi.mocked(getRun).mockResolvedValue({
      data: {
        detail: {
          series: [
            { lat: 0, lon: 0 },
            { lat: 0.01, lon: 0.01 },
          ],
        },
      },
    } as Awaited<ReturnType<typeof getRun>>);
    renderSummary(
      dashboard({
        workouts: [{ date: "2026-03-03", discipline: "running", duration_min: 50, srpe: 4 }],
      }),
    );

    expect(await screen.findByRole("img", { name: "Recorrido de la carrera" })).toBeDefined();
  });

  it("labels workout bars in Spanish with no English block or discipline names", () => {
    const prescription = {
      session_title: "Intervalos y fuerza",
      duration_min: 65,
      target_intensity: "Hasta Z4 · RPE 8",
      decision_status: "maintain_plan",
      workout_blocks: [
        {
          block_type: "warmup",
          discipline: "running",
          duration_min: 10,
          zone: "Z1",
          target_rpe: 3,
          muscle_groups: [],
        },
        {
          block_type: "main",
          discipline: "running",
          duration_min: 20,
          zone: "Z4",
          target_rpe: 8,
          muscle_groups: [],
        },
        {
          block_type: "cooldown",
          discipline: "running",
          duration_min: 10,
          zone: "Z1",
          target_rpe: 2,
          muscle_groups: [],
        },
        {
          block_type: "strength",
          discipline: "strength",
          duration_min: 20,
          zone: null,
          target_rpe: 7,
          muscle_groups: [],
        },
        {
          block_type: "mobility",
          discipline: "mobility",
          duration_min: 5,
          zone: null,
          target_rpe: 2,
          muscle_groups: [],
        },
      ],
    } as unknown as DailyPrescription;

    renderSummary(dashboard(), prescription);
    const list = card("Entrenamiento").getByRole("list", { name: "Bloques de entrenamiento" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(5);

    const ariaLabels = items.map((item) => item.getAttribute("aria-label") ?? "");
    const titles = items.map((item) => item.getAttribute("title") ?? "");

    expect(ariaLabels).toEqual([
      "Calentamiento · Carrera · Z1 · 10 min · RPE 3",
      "Parte principal · Carrera · Z4 · 20 min · RPE 8",
      "Vuelta a la calma · Carrera · Z1 · 10 min · RPE 2",
      "Fuerza · Libre · 20 min · RPE 7",
      "Movilidad · Libre · 5 min · RPE 2",
    ]);
    expect(titles).toEqual([
      "Calentamiento · 10 min · RPE 3",
      "Parte principal · 20 min · RPE 8",
      "Vuelta a la calma · 10 min · RPE 2",
      "Fuerza · 20 min · RPE 7",
      "Movilidad · 5 min · RPE 2",
    ]);

    for (const label of [...ariaLabels, ...titles]) {
      expect(label).not.toMatch(/\b(warmup|main|cooldown|running|strength|mobility)\b/i);
    }
  });

  it.each([
    [weekOf("2026-03-08")[0], "2026-03-02"],
    [formatSleep(7.999), "8h 00m"],
    [formatPace(29.99, 6000), "5:00 /km"],
  ])("formats %s", (actual, expected) => {
    expect(actual).toBe(expected);
  });
});
