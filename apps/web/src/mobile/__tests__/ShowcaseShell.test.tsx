import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { mockDataSource } from "../data";
import { ShowcaseShell } from "../ShowcaseShell";
import { MOBILE_AI_NOTICE, SESSION_ONLY_NOTICE } from "../types";

// Matches Unicode emoji presentation / pictographic code points.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

describe("ShowcaseShell (Mobile Mock Slice 1)", () => {
  it("renders default scenario Carlos inside phone frame with Art. 50 and session-only notices", async () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    const phoneFrame = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    expect(within(phoneFrame).getByRole("heading", { name: "Resumen" })).toBeDefined();
    expect(await within(phoneFrame).findByText("Sábado, 5 de diciembre de 2026")).toBeDefined();
    expect(
      within(phoneFrame).getByText("Rodaje aeróbico Z2 · 40 min + Tren Superior A"),
    ).toBeDefined();
    expect(within(phoneFrame).getByText("Gimnasio · Tren Superior A")).toBeDefined();
    expect(within(phoneFrame).getByText(MOBILE_AI_NOTICE)).toBeDefined();

    expect(within(rightGuide).getByText("Carlos · Atleta híbrido")).toBeDefined();
    expect(within(rightGuide).getByText("Qué probar en este escenario")).toBeDefined();
    expect(within(rightGuide).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    expect(screen.getAllByText(SESSION_ONLY_NOTICE).length).toBeGreaterThanOrEqual(1);
  });

  it("switches to Sofía, Marcos, Elena, and Onboarding and updates phone view and right test guide", async () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    const selector = screen.getByLabelText("Selector de escenarios demo");
    const phoneFrame = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    // Sofía · Veto de seguridad
    fireEvent.click(within(selector).getByRole("button", { name: /Sofía · Veto de seguridad/i }));
    expect(within(rightGuide).getByText("Sofía · Veto de seguridad")).toBeDefined();
    expect(within(rightGuide).getByText(/Veto honesto sin sobrescribir el plan/i)).toBeDefined();
    await waitFor(() => {
      expect(within(phoneFrame).getAllByText("Rodaje suave Z2 · 30 min").length).toBeGreaterThan(0);
    });
    expect(within(phoneFrame).getByText("Plan guardado sin cambios: Series 5×800 m")).toBeDefined();

    // Marcos · Cambio moderado
    fireEvent.click(within(selector).getByRole("button", { name: /Marcos · Cambio moderado/i }));
    expect(within(rightGuide).getByText("Marcos · Cambio moderado")).toBeDefined();
    expect(within(rightGuide).getByText(/Decisión del atleta en cambio moderado/i)).toBeDefined();
    await waitFor(() => {
      expect(
        within(phoneFrame).getAllByText("Rodaje aeróbico Z2–Z3 · 35 min").length,
      ).toBeGreaterThan(0);
    });

    // Elena · Sesión no realizada (demo-inicio: principiante 5K sin fecha)
    fireEvent.click(within(selector).getByRole("button", { name: /Elena · Sesión no realizada/i }));
    expect(within(rightGuide).getByText("Elena · Sesión no realizada")).toBeDefined();
    expect(within(rightGuide).getByText(/Reubicación sin acumular volumen/i)).toBeDefined();
    expect(within(rightGuide).getByText(/Objetivo 5K · Sin fecha/i)).toBeDefined();
    await waitFor(() => {
      expect(within(phoneFrame).getAllByText("Rodaje suave Z2 · 30 min").length).toBeGreaterThan(0);
    });

    // Onboarding (8 pasos) — full-screen immersive mode hides bottom tab bar
    fireEvent.click(within(selector).getByRole("button", { name: /Onboarding \(8 pasos\)/i }));
    expect(within(rightGuide).getByText("Onboarding (8 pasos)")).toBeDefined();
    expect(within(rightGuide).getByText(/Estado inicial en frío \(8 pasos\)/i)).toBeDefined();
    expect(within(phoneFrame).getByText("Bienvenido a DailyFitness")).toBeDefined();
    expect(within(phoneFrame).queryByRole("tablist")).toBeNull();
  });

  it("switches all 4 bottom tabs and updates active tab and phone content", async () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    const phoneFrame = screen.getByTestId("phone-frame");
    const tablist = within(phoneFrame).getByRole("tablist", { name: "Navegación principal móvil" });

    const resumenTab = within(tablist).getByRole("tab", { name: "Resumen" });
    const saludTab = within(tablist).getByRole("tab", { name: "Salud" });
    const entrenoTab = within(tablist).getByRole("tab", { name: "Entreno" });
    const nutricionTab = within(tablist).getByRole("tab", { name: "Nutrición" });

    expect(resumenTab.getAttribute("aria-selected")).toBe("true");
    expect(await within(phoneFrame).findByText("Estado físico")).toBeDefined();

    fireEvent.click(saludTab);
    expect(saludTab.getAttribute("aria-selected")).toBe("true");
    expect(within(phoneFrame).getByRole("heading", { name: "Salud" })).toBeDefined();
    expect(within(phoneFrame).getByText("Variabilidad (VHR)")).toBeDefined();

    fireEvent.click(entrenoTab);
    expect(entrenoTab.getAttribute("aria-selected")).toBe("true");
    expect(within(phoneFrame).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(within(phoneFrame).getByText("Bloque 2 de 4 · 10K")).toBeDefined();
    expect(within(phoneFrame).getByText("Sesiones de hoy")).toBeDefined();

    fireEvent.click(nutricionTab);
    expect(nutricionTab.getAttribute("aria-selected")).toBe("true");
    expect(within(phoneFrame).getByRole("heading", { name: "Nutrición" })).toBeDefined();
    expect(within(phoneFrame).getByText("Presupuesto de hoy")).toBeDefined();

    fireEvent.click(resumenTab);
    expect(resumenTab.getAttribute("aria-selected")).toBe("true");
    expect(within(phoneFrame).getByText("Constancia semanal")).toBeDefined();
  });

  it("restores initial scenario state cleanly when clicking Reiniciar sesión", async () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    const selector = screen.getByLabelText("Selector de escenarios demo");
    const phoneFrame = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    // Switch to Marcos, open Briefing de hoy, keep the stored plan, and switch to Entreno
    fireEvent.click(within(selector).getByRole("button", { name: /Marcos · Cambio moderado/i }));
    fireEvent.click(within(phoneFrame).getByRole("button", { name: "Briefing de hoy" }));
    for (let step = 0; step < 5; step += 1) {
      fireEvent.click(within(phoneFrame).getByRole("button", { name: "Siguiente" }));
    }
    fireEvent.click(within(phoneFrame).getByRole("button", { name: "Mantener plan" }));

    await waitFor(() => {
      expect(within(rightGuide).getByText(/Cambios en esta sesión \(1\)/)).toBeDefined();
    });

    // Exit briefing back to Resumen so bottom tab bar reappears, then switch to Entreno
    fireEvent.click(within(phoneFrame).getByRole("button", { name: "Ir a Resumen" }));
    const entrenoTab = within(phoneFrame).getByRole("tab", { name: "Entreno" });
    fireEvent.click(entrenoTab);
    expect(entrenoTab.getAttribute("aria-selected")).toBe("true");

    // Reset restores Marcos to Resumen tab, pending briefing, and empty session logs
    fireEvent.click(screen.getByRole("button", { name: "Reiniciar sesión" }));

    const resumenTab = within(phoneFrame).getByRole("tab", { name: "Resumen" });
    expect(resumenTab.getAttribute("aria-selected")).toBe("true");
    expect(within(rightGuide).getByText("Marcos · Cambio moderado")).toBeDefined();
    expect(within(rightGuide).queryByText(/Cambios en esta sesión/)).toBeNull();
    await waitFor(() => {
      expect(
        within(phoneFrame).getAllByText("Rodaje aeróbico Z2–Z3 · 35 min").length,
      ).toBeGreaterThan(0);
    });
  });

  it("renders zero emojis and zero free-text textarea or text inputs across scenarios", () => {
    const { container } = render(<ShowcaseShell dataSource={mockDataSource} />);
    const selector = screen.getByLabelText("Selector de escenarios demo");

    const scenarioButtons = [
      /Carlos · Atleta híbrido/i,
      /Sofía · Veto de seguridad/i,
      /Marcos · Cambio moderado/i,
      /Elena · Sesión no realizada/i,
      /Onboarding \(8 pasos\)/i,
    ];

    for (const label of scenarioButtons) {
      fireEvent.click(within(selector).getByRole("button", { name: label }));
      expect(container.querySelectorAll("textarea").length).toBe(0);
      expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
      expect(EMOJI_PATTERN.test(document.body.textContent ?? "")).toBe(false);
    }
  });
});
