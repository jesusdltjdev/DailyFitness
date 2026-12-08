import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Dashboard, NutritionPlanResult } from "../../../api/client";
import { NutritionView, type WeightEntry } from "../NutritionView";

afterEach(cleanup);

// Invented values.
const plan = {
  kcal_base: 2500,
  kcal_base_goal: 2200,
  kcal_today: 2600,
  kcal_reds_floor: 2300,
  weekly_bank_adj_kcal: 0,
  reds_floor_triggered: false,
  protein_g: 140,
  carbs_g: 300,
  fat_g: 80,
  pre_workout_cho_g_range: [70, 140],
  planned_intra_cho_g_per_h_range: [0, 0],
  post_workout_cho_g_range: [0, 0],
  post_workout_pro_g: 21,
} as unknown as NutritionPlanResult;
const rest = { ...plan, kcal_today: 2200, kcal_reds_floor: 1900, carbs_g: 245 };

const dashboard = {
  as_of: "2026-03-05",
  days: [{ date: "2026-03-05", nutrition: null }],
  nutrition: {
    planned: plan,
    rest,
    weekly_bank_net_kcal: 100,
    week_balance: [{ date: "2026-03-02", balance_kcal: -100 }],
  },
} as unknown as Dashboard;

const renderView = (
  isRestMode: boolean,
  handlers = { post: vi.fn(), restore: vi.fn() },
  isRestDay = false,
  weightEntries?: readonly WeightEntry[],
) =>
  render(
    <NutritionView
      dashboard={dashboard}
      activePlan={isRestMode ? rest : plan}
      sessionTitle="Series"
      isRestMode={isRestMode}
      isRestDay={isRestDay}
      isRecalculating={false}
      onPostpone={handlers.post}
      onRestore={handlers.restore}
      weightEntries={weightEntries}
    />,
  );

describe("NutritionView (PC_05)", () => {
  it("shows the budget and week balance, and hides the weight card when empty", () => {
    renderView(false);

    expect(screen.getByText("Sin ingesta registrada")).toBeDefined();
    expect(screen.getByText("Definición · -300")).toBeDefined();
    expect(screen.getByText(/Entreno \+400/)).toBeDefined();
    expect(screen.getByText("-100")).toBeDefined();
    expect(screen.queryByRole("region", { name: "Peso y etapa" })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("shows the weight card when the profile has weight data", () => {
    renderView(false, undefined, false, [
      { date: "2026-02-20", weight_kg: 62.3 },
      { date: "2026-03-05", weight_kg: 61.5, body_fat_pct: 18.4, lean_mass_kg: 50.2 },
    ]);

    const card = within(screen.getByRole("region", { name: "Peso y etapa" }));
    expect(card.getByText("61,5")).toBeDefined();
    expect(card.getByText(/-0,8 kg/)).toBeDefined();
    expect(card.getByText("18,4 %")).toBeDefined();
    expect(card.getByText("50,2 kg")).toBeDefined();
  });

  it("has nothing to postpone when today is already rest", () => {
    renderView(false, undefined, true);

    expect(screen.getByText(/Hoy es descanso: tu meta es/)).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("offers to postpone, then to restore on a rest day without training fuel (CU-05)", () => {
    const handlers = { post: vi.fn(), restore: vi.fn() };
    renderView(false, handlers);
    fireEvent.click(screen.getByRole("button", { name: "Posponer / Descanso" }));
    expect(handlers.post).toHaveBeenCalledOnce();
    cleanup();

    renderView(true, handlers);
    expect(screen.getByText("Día de descanso: sin combustible de entreno.")).toBeDefined();
    expect(screen.queryByText("Series")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Restaurar sesión" }));
    expect(handlers.restore).toHaveBeenCalledOnce();
  });
});
