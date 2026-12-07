import { cleanup, render, screen } from "@testing-library/react";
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
