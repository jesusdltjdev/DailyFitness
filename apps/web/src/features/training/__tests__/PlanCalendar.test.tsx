import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { client } from "../../../api/client";
import { PlanCalendar } from "../PlanCalendar";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("shows the empty state when there is no plan", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({ code: "TRAINING_PLAN_NOT_FOUND" }, { status: 404 }),
  );
  client.setConfig({ fetch: globalThis.fetch });
  render(<PlanCalendar userId="u" />);
  expect(await screen.findByText("Todavía no hay un plan de 4 semanas.")).toBeTruthy();
});

it("opens today and shows the details of the picked day", async () => {
  const kinds = ["easy_run", "strength", "rest", "interval_run", "rest", "long_run", "rest"];
  const weeks = [0, 1, 2, 3].map((week) => ({
    week_index: week + 1,
    focus: "mixed",
    days: kinds.map((session_kind, index) => ({
      plan_date: new Date(Date.UTC(2026, 2, 2 + week * 7 + index)).toISOString().slice(0, 10),
      session_kind,
      is_hard: false,
      run_duration_min: session_kind === "easy_run" ? 40 : 0,
      planned_workout_kcal: 0,
    })),
  }));
  vi.stubGlobal("fetch", async () => Response.json({ weeks }));
  client.setConfig({ fetch: globalThis.fetch });
  render(<PlanCalendar userId="u" today="2026-03-03" />);

  const detail = within(await screen.findByRole("region", { name: "Día seleccionado" }));
  expect(detail.getByText("Fuerza")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /, 2 mar/ }));
  expect(detail.getByText("Carrera: 40 min")).toBeTruthy();
});
