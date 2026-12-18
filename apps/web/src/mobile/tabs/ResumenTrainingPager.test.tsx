import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { mockDataSource } from "../data";
import { ShowcaseShell } from "../ShowcaseShell";
import type { ScenarioId } from "../types";

afterEach(() => {
  cleanup();
});

async function openResumen(scenario: ScenarioId): Promise<HTMLElement> {
  render(<ShowcaseShell initialScenarioId={scenario} dataSource={mockDataSource} />);
  const phone = screen.getByTestId("phone-frame");
  await within(phone).findByTestId("resumen-training-card");
  return phone;
}

function dot(phone: HTMLElement, index: number): HTMLElement {
  return within(phone).getByRole("button", { name: `Ir a la sesión ${index} de 2` });
}

describe("Resumen training card pager", () => {
  it("running + gym: two slides, dot 1 active, running title first", async () => {
    const phone = await openResumen("hybrid_optimal");
    const card = within(phone).getByTestId("resumen-training-card");
    expect(card.querySelectorAll('[aria-roledescription="diapositiva"]').length).toBe(2);
    expect(dot(phone, 1).getAttribute("aria-current")).toBe("true");
    expect(within(card).getByTestId("resumen-today-title").textContent).toContain(
      "Sesión de calidad",
    );
    // The gym slide is inert while hidden, so only the running region is reachable.
    expect(within(card).queryByRole("button", { name: /Abrir entrenamiento/ })).toBeNull();
  });

  it("dot 2 and ArrowRight show the gym preview with chips, first exercise and CTA text", async () => {
    const phone = await openResumen("hybrid_optimal");
    fireEvent.click(dot(phone, 2));
    expect(dot(phone, 2).getAttribute("aria-current")).toBe("true");
    const gym = within(phone).getByTestId("resumen-training-gym-slide");
    expect(within(gym).getByText("Gimnasio · Tren Superior A")).toBeDefined();
    expect(within(gym).getByText("Abrir entrenamiento")).toBeDefined();
    expect(within(gym).getAllByRole("listitem").length).toBeGreaterThan(0);
    expect(within(gym).getAllByRole("listitem").length).toBeLessThanOrEqual(3);

    const pager = within(phone).getByRole("region", { name: "Entrenamiento de hoy" });
    fireEvent.keyDown(pager, { key: "ArrowLeft" });
    expect(dot(phone, 1).getAttribute("aria-current")).toBe("true");
    fireEvent.keyDown(pager, { key: "ArrowRight" });
    expect(dot(phone, 2).getAttribute("aria-current")).toBe("true");
  });

  it("each slide opens its own detail and back keeps the gym slide", async () => {
    const phone = await openResumen("hybrid_optimal");
    fireEvent.click(dot(phone, 2));
    fireEvent.click(within(phone).getByTestId("resumen-training-gym-slide"));
    const live = within(phone).getByTestId("live-gym-view");
    fireEvent.click(within(live).getByRole("button", { name: /Volver/ }));
    expect(dot(phone, 2).getAttribute("aria-current")).toBe("true");

    fireEvent.click(dot(phone, 1));
    fireEvent.click(within(phone).getByTestId("resumen-training-running-slide"));
    expect(within(phone).queryByTestId("resumen-training-card")).toBeNull();
  });

  it("a single slide (no gym routine) renders no dots", async () => {
    const phone = await openResumen("fatigue_veto");
    expect(within(phone).getByTestId("resumen-training-running-slide")).toBeDefined();
    expect(within(phone).queryByRole("button", { name: /Ir a la sesión/ })).toBeNull();
    expect(within(phone).queryByTestId("resumen-training-gym-slide")).toBeNull();
  });
});
