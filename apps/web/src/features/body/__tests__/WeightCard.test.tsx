import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { client, type WeightHistory } from "../../../api/client";
import { WeightCard } from "../WeightCard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// Invented values.
const EMPTY: WeightHistory = { is_demo: false, goal_delta_kcal: 0, entries: [] };
const HISTORY: WeightHistory = {
  is_demo: false,
  goal_delta_kcal: -300,
  entries: [
    { measured_on: "2026-02-20", weight_kg: 62.3, body_fat_pct: null, fat_free_mass_kg: null },
    { measured_on: "2026-03-05", weight_kg: 61.5, body_fat_pct: 18.4, fat_free_mass_kg: 50.2 },
  ],
};

type Call = { method: string; url: string; body: unknown };

const stub = (handler: (call: Call) => [number, unknown]) => {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", async (request: Request) => {
    const text = await request.text();
    const call = { method: request.method, url: request.url, body: text && JSON.parse(text) };
    calls.push(call);
    const [status, body] = handler(call);
    return new Response(status === 204 ? null : JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  });
  client.setConfig({ fetch: globalThis.fetch });
  return calls;
};

const card = () => screen.findByRole("region", { name: "Peso y etapa" });

const renderCard = (isDemo = false, onSaved = vi.fn()) =>
  render(<WeightCard userId="personal-garmin" isDemo={isDemo} onSaved={onSaved} />);

describe("WeightCard (PC_05)", () => {
  it("shows weight, composition, goal and history", async () => {
    stub(() => [200, HISTORY]);
    renderCard();

    const content = within(await card());
    expect(content.getByText("61,5")).toBeDefined();
    expect(content.getByText(/-0,8 kg desde/)).toBeDefined();
    expect(content.getByText("18,4 %")).toBeDefined();
    expect(content.getByText("50,2 kg")).toBeDefined();
    expect(content.getByText("Definición · −300 kcal/día")).toBeDefined();
    // The chart is a lazy chunk: its first import is slow under Vitest.
    const list = await content.findByRole("list", { name: "Historial de peso" }, { timeout: 5000 });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);

    fireEvent.click(content.getByRole("button", { name: "Grasa corporal" }));
    expect(content.getByRole("list", { name: "Historial de grasa corporal" })).toBeDefined();
  });

  it("logs a weight, shows it and asks for the nutrition to be recalculated", async () => {
    const onSaved = vi.fn();
    const calls = stub(({ method }) => [
      200,
      method === "PUT"
        ? {
            ...EMPTY,
            entries: [
              {
                measured_on: "2026-03-06",
                weight_kg: 72.4,
                body_fat_pct: null,
                fat_free_mass_kg: null,
              },
            ],
          }
        : EMPTY,
    ]);
    renderCard(false, onSaved);

    fireEvent.click(await screen.findByRole("button", { name: "Registrar peso" }));
    const weight = screen.getByLabelText("Peso (kg)") as HTMLInputElement;
    expect([weight.type, weight.min, weight.max]).toEqual(["number", "30.1", "249.9"]);
    fireEvent.change(weight, { target: { value: "72.4" } });
    fireEvent.submit(screen.getByRole("form", { name: "Registrar peso" }));

    expect(await screen.findByText("72,4")).toBeDefined();
    expect(onSaved).toHaveBeenCalledOnce();
    expect(calls.at(-1)?.body).toMatchObject({ weight_kg: 72.4, body_fat_pct: null });
  });

  it("sends a deficit as a negative adjustment and explains a rejected goal", async () => {
    const calls = stub(({ method }) =>
      method === "PUT" ? [422, { detail: "PROTEIN_ABOVE_GOAL_LIMIT" }] : [200, EMPTY],
    );
    renderCard();

    fireEvent.click(await screen.findByRole("button", { name: "Fijar objetivo" }));
    fireEvent.change(screen.getByLabelText("Etapa"), { target: { value: "deficit" } });
    fireEvent.change(screen.getByLabelText("Ajuste diario (kcal)"), { target: { value: "250" } });
    fireEvent.submit(screen.getByRole("form", { name: "Fijar objetivo" }));

    expect((await screen.findByRole("alert")).textContent).toContain("2,4 g/kg en definición");
    expect(calls.at(-1)?.body).toEqual({ goal_delta_kcal: -250 });
  });

  it("stays hidden for a demo profile without entries", async () => {
    const calls = stub(() => [200, { ...EMPTY, is_demo: true }]);
    const view = renderCard(true);

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(view.container.textContent).toBe("");
  });

  it("has no edit controls on a demo profile with entries", async () => {
    stub(() => [200, { ...HISTORY, is_demo: true }]);
    renderCard(true);

    await card();
    expect(screen.queryByRole("button", { name: "Registrar peso" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Fijar objetivo" })).toBeNull();
  });
});
