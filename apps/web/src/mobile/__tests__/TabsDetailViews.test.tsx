import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { mockDataSource } from "../data";
import { ShowcaseShell } from "../ShowcaseShell";
import { MOBILE_AI_NOTICE } from "../types";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

function assertNoFreeTextOrEmojis(container: HTMLElement) {
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
  expect(EMOJI_PATTERN.test(container.textContent ?? "")).toBe(false);
}

describe("TabsDetailViews (Polish Slice B push navigation & modals)", () => {
  it("Resumen -> Constancia semanal pushes Detail_Calendario_Constancia with Diciembre 2026 grid, day selection, and < Resumen back", async () => {
    const { container } = render(
      <ShowcaseShell initialScenarioId="hybrid_optimal" dataSource={mockDataSource} />,
    );
    const phone = screen.getByTestId("phone-frame");

    // Tap Constancia semanal card once dashboard loads
    const consistencyButton = await within(phone).findByRole("button", {
      name: /Constancia semanal/i,
    });
    fireEvent.click(consistencyButton);

    // Detail screen hides bottom tab bar
    expect(within(phone).queryByRole("tablist", { name: "Navegación principal móvil" })).toBeNull();
    const detail = within(phone).getByTestId("consistency-calendar-detail");
    expect(within(detail).getByRole("heading", { name: "Constancia" })).toBeDefined();
    expect(within(detail).getByRole("heading", { name: "Diciembre 2026" })).toBeDefined();
    expect(within(detail).getByText("RACHA ACTIVA")).toBeDefined();
    expect(within(detail).getByText("Mejor: 14 sem")).toBeDefined();
    expect(within(detail).getByTestId("calendar-selected-day").textContent).toContain(
      "Sábado 5 de diciembre",
    );

    // Tap Tuesday 1 (running workout in demo-optimo fixture) and verify summary updates
    fireEvent.click(within(detail).getByRole("button", { name: /Martes 1 de diciembre/i }));
    expect(within(detail).getByTestId("calendar-selected-day").textContent).toContain("Carrera");

    // Switch to Noviembre 2026 and back
    fireEvent.click(within(detail).getByRole("button", { name: "Mes anterior" }));
    expect(within(detail).getByRole("heading", { name: "Noviembre 2026" })).toBeDefined();
    fireEvent.click(within(detail).getByRole("button", { name: "Mes siguiente" }));
    expect(within(detail).getByRole("heading", { name: "Diciembre 2026" })).toBeDefined();

    assertNoFreeTextOrEmojis(container);

    // Return via < Resumen
    fireEvent.click(within(detail).getByRole("button", { name: "Volver a Resumen" }));
    expect(within(phone).queryByTestId("consistency-calendar-detail")).toBeNull();
    expect(
      within(phone).getByRole("tablist", { name: "Navegación principal móvil" }),
    ).toBeDefined();
  });

  it("Salud pushes all 4 detail views (Sleep, HRV, Resting HR, Weight) and logs weight via closed stepper modal", async () => {
    const { container } = render(
      <ShowcaseShell initialScenarioId="hybrid_optimal" dataSource={mockDataSource} />,
    );
    const phone = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    await within(phone).findByText("Estado físico");
    fireEvent.click(within(tablist).getByRole("tab", { name: "Salud" }));

    // 1. SleepDetailView
    fireEvent.click(within(phone).getByRole("button", { name: /Sueño · 7 días/i }));
    expect(within(phone).queryByRole("tablist", { name: "Navegación principal móvil" })).toBeNull();
    const sleepDetail = within(phone).getByTestId("sleep-detail-view");
    expect(within(sleepDetail).getByRole("heading", { name: "Hipnograma completo" })).toBeDefined();
    expect(within(sleepDetail).getByRole("heading", { name: "Fases de sueño" })).toBeDefined();
    expect(within(sleepDetail).getAllByText("Profundo").length).toBeGreaterThanOrEqual(2);
    expect(within(sleepDetail).getAllByText("REM").length).toBeGreaterThanOrEqual(2);
    expect(within(sleepDetail).getAllByText("Ligero").length).toBeGreaterThanOrEqual(2);
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(sleepDetail).getByRole("button", { name: "Volver a Salud" }));

    // 2. HrvDetailView
    fireEvent.click(within(phone).getByRole("button", { name: /Variabilidad \(VHR\)/i }));
    const hrvDetail = within(phone).getByTestId("hrv-detail-view");
    expect(within(hrvDetail).getByText("VARIABILIDAD NOCTURNA")).toBeDefined();
    expect(within(hrvDetail).getByText("Posición respecto a tu basal")).toBeDefined();
    fireEvent.click(within(hrvDetail).getByRole("tab", { name: "30D" }));
    expect(within(hrvDetail).getByRole("tab", { name: "30D" }).getAttribute("aria-selected")).toBe(
      "true",
    );
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(hrvDetail).getByRole("button", { name: "Volver a Salud" }));

    // 3. RestingHrDetailView
    fireEvent.click(within(phone).getByRole("button", { name: /FC en reposo/i }));
    const rhrDetail = within(phone).getByTestId("resting-hr-detail-view");
    expect(within(rhrDetail).getByText("FRECUENCIA CARDÍACA EN REPOSO")).toBeDefined();
    expect(within(rhrDetail).getByText("Interpretación fisiológica")).toBeDefined();
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(rhrDetail).getByRole("button", { name: "Volver a Salud" }));

    // 4. WeightDetailView + closed-stepper WeightLogModal
    fireEvent.click(within(phone).getByRole("button", { name: /Peso y composición/i }));
    const weightDetail = within(phone).getByTestId("weight-detail-view");
    expect(within(weightDetail).getByText("TENDENCIA ACTUAL")).toBeDefined();
    expect(within(weightDetail).getByText("Composición corporal")).toBeDefined();

    // Open Modal_Registrar_Peso via + Registrar
    fireEvent.click(within(weightDetail).getByRole("button", { name: "+ Registrar" }));
    const modal = screen.getByRole("dialog", { name: "Registrar peso" });
    expect(within(modal).getByTestId("weight-stepper-value").textContent).toBe("73,2");
    fireEvent.click(within(modal).getByRole("button", { name: "Restar 0,1 kg" }));
    fireEvent.click(within(modal).getByRole("button", { name: "Restar 0,1 kg" }));
    expect(within(modal).getByTestId("weight-stepper-value").textContent).toBe("73,0");
    assertNoFreeTextOrEmojis(container);

    fireEvent.click(within(modal).getByRole("button", { name: "Guardar peso" }));
    expect(screen.queryByRole("dialog", { name: "Registrar peso" })).toBeNull();
    expect(within(weightDetail).getByText("73,0 kg")).toBeDefined();
    expect(within(rightGuide).getByText(/Peso registrado: 73,0 kg/i)).toBeDefined();

    fireEvent.click(within(weightDetail).getByRole("button", { name: "Volver a Salud" }));
    expect(within(phone).getByRole("heading", { name: "Salud" })).toBeDefined();
  });

  it("Nutrición pushes FuelingDetailView and updates daily kcal & macros via NutritionGoalModal", async () => {
    const { container } = render(
      <ShowcaseShell initialScenarioId="hybrid_optimal" dataSource={mockDataSource} />,
    );
    const phone = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    await within(phone).findByText("Estado físico");
    fireEvent.click(within(tablist).getByRole("tab", { name: "Nutrición" }));

    // 1. Open Detail_Combustible_Entreno
    fireEvent.click(within(phone).getByRole("button", { name: /Combustible de entreno/i }));
    expect(within(phone).queryByRole("tablist", { name: "Navegación principal móvil" })).toBeNull();
    const fueling = within(phone).getByTestId("fueling-detail-view");
    expect(within(fueling).getByText("1 · ANTES (PRE)")).toBeDefined();
    expect(within(fueling).getByText("2 · DURANTE (INTRA)")).toBeDefined();
    expect(within(fueling).getByText("3 · DESPUÉS (POST)")).toBeDefined();
    expect(within(fueling).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    fireEvent.click(within(fueling).getByRole("button", { name: "Volver a Nutrición" }));
    expect(within(phone).getByRole("heading", { name: "Nutrición" })).toBeDefined();

    // 2. Open Modal_Config_Meta_Nutricional and switch from Definición to Volumen
    fireEvent.click(within(phone).getByRole("button", { name: "Ajustar meta nutricional" }));
    const goalDialog = screen.getByRole("dialog", { name: "Meta nutricional" });
    fireEvent.click(within(goalDialog).getByRole("button", { name: /Volumen/i }));
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(goalDialog).getByRole("button", { name: "Guardar meta nutricional" }));

    expect(screen.queryByRole("dialog", { name: "Meta nutricional" })).toBeNull();
    expect(within(phone).getByText("Volumen · +250 kcal")).toBeDefined();
    expect(within(phone).getByText(/2\.?497 kcal/)).toBeDefined();
    expect(within(rightGuide).getByText(/Meta nutricional actualizada: Volumen/i)).toBeDefined();
  });
});
