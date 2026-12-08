import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { Dashboard } from "../../../api/client";
import { CoachView } from "../CoachView";

afterEach(cleanup);

// Invented values: only the fields the screen reads.
const DASHBOARD = {
  days: [],
  load: { acwr: null },
  safety: { medical_referral_advisory: false },
  nutrition: {
    planned: { kcal_today: 2500, carbs_g: 300 },
    rest: { kcal_today: 2100, carbs_g: 220 },
  },
} as unknown as Dashboard;

it("shows empty metrics and evidence, the rest comparison and no key entry", () => {
  const { container } = render(
    <CoachView dashboard={DASHBOARD} citations={[]} coach={null} isRestDay={false} />,
  );

  expect(screen.getAllByText("Sin datos")).toHaveLength(4);
  expect(screen.getByText("No hay citas registradas para esta prescripción.")).toBeTruthy();
  expect(screen.getByText("2.500 → 2.100 kcal")).toBeTruthy();
  expect(container.querySelector("input")).toBeNull();
});
