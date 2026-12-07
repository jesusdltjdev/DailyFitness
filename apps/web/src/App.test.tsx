import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "./App";
import { AI_NOTICE } from "./components/CoachCard";

afterEach(() => {
  cleanup();
});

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
