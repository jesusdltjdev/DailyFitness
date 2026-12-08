import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Dashboard, NutritionPlanResult } from "../../../api/client";
import { BriefingView } from "../BriefingView";

afterEach(cleanup);

// Invented values: only the fields the briefing reads.
const DASHBOARD = {
  as_of: "2026-03-04",
  days: [{ date: "2026-03-04", sleep_hours: null, hrv_ms: null, nutrition: null }],
  workouts: [],
  fitness: { fitness_score: null, active_weights: {}, status: "insufficient_data" },
  hrv: { hrv_status: "calibrating", swc1_range: null },
  load: { acwr: null, acwr_status: "cold_start", ewma_7: null, ewma_28: null, srpe_strength_7d: 0 },
  safety: { max_allowed_zone: "Z2" },
  nutrition: { weekly_bank_net_kcal: 0 },
} as unknown as Dashboard;

const PLAN = {
  kcal_today: 2500,
  protein_g: 150,
  carbs_g: 300,
  fat_g: 70,
  pre_workout_cho_g_range: [0, 0],
  post_workout_cho_g_range: [0, 0],
  post_workout_pro_g: 0,
} as NutritionPlanResult;

it("walks the six steps with empty states and closes at the end", () => {
  const onClose = vi.fn();
  render(
    <BriefingView
      dashboard={DASHBOARD}
      activePlan={PLAN}
      prescription={null}
      isRestMode={false}
      coach={<p>decisión</p>}
      onClose={onClose}
    />,
  );
  const next = () => fireEvent.click(screen.getByRole("button", { name: /^Siguiente/ }));

  expect(screen.getByRole("button", { name: "Cerrar el resumen diario" })).toBeTruthy();
  expect(screen.getByRole("navigation", { name: "Pasos del resumen diario" })).toBeTruthy();
  expect(screen.getByText(/Paso 1 de 6/)).toBeTruthy();
  next();
  expect(screen.getByText("Sin registro de sueño.")).toBeTruthy();
  next();
  next();
  expect(screen.getByText("Hasta Z2")).toBeTruthy();
  next();
  expect(screen.getByText("decisión")).toBeTruthy();
  next();
  fireEvent.click(screen.getByRole("button", { name: "Terminar e ir al resumen" }));
  expect(onClose).toHaveBeenCalledOnce();
});
