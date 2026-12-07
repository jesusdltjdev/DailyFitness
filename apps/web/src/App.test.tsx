import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { client } from "./api/client";
import { AI_NOTICE } from "./components/CoachCard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const PRESCRIPTION = {
  session_title: "Sesión del perfil óptimo",
  coach_rationale: "Mantén el plan.",
  decision_status: "maintain_plan",
  source_mode: "precalculated",
  safety_flags: [],
  workout_blocks: [],
  citations: [],
};

describe("App (Web MVP)", () => {
  it("renders DailyFitness shell, demo profiles, and Art. 50 EU AI Act notice", () => {
    render(<App />);

    expect(screen.getByText("DailyFitness")).toBeDefined();
    expect(screen.getByText(AI_NOTICE)).toBeDefined();

    const selector = screen.getByLabelText("Perfil fisiológico") as HTMLSelectElement;
    const optionValues = Array.from(selector.options).map((opt) => opt.value);
    expect(optionValues).toContain("demo-optimo");
    expect(optionValues).toContain("demo-fatiga");
    expect(optionValues).toContain("demo-doble");
    expect(optionValues).not.toContain("personal-garmin");
  });

  it("never keeps one profile's prescription on screen for another", async () => {
    vi.stubGlobal("fetch", async (request: Request) =>
      request.url.includes("/demo-optimo/prescription")
        ? json(200, PRESCRIPTION)
        : json(404, { detail: "NOT_FOUND" }),
    );
    // The generated client captures fetch at setup time, so hand it the stub explicitly.
    client.setConfig({ fetch: globalThis.fetch });
    render(<App />);
    await screen.findByText(PRESCRIPTION.session_title);

    fireEvent.change(screen.getByLabelText("Perfil fisiológico"), {
      target: { value: "demo-fatiga" },
    });

    await waitFor(() => screen.getByText(/no tiene una prescripción precalculada/));
    expect(screen.queryByText(PRESCRIPTION.session_title)).toBeNull();
  });

  it("opens BYOK modal in Live mode and clears ephemeral key from RAM", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Live (BYOK)" }));
    expect(screen.getByRole("dialog", { name: "Configuración Live BYOK" })).toBeDefined();

    const keyInput = screen.getByLabelText("API Key efímera (X-LLM-API-Key)") as HTMLInputElement;
    fireEvent.change(keyInput, { target: { value: "sk-test-ephemeral" } });
    expect(keyInput.value).toBe("sk-test-ephemeral");

    fireEvent.click(screen.getByRole("button", { name: "Borrar clave de memoria" }));
    expect(keyInput.value).toBe("");
  });
});
