import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { isMobileMockRoute } from "../../App";
import { ShowcaseShell } from "../ShowcaseShell";
import { CANONICAL_MOCK_DATE, MOBILE_AI_NOTICE, SESSION_ONLY_NOTICE } from "../types";

// Matches Unicode emoji presentation / pictographic code points.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

describe("ShowcaseShell (Mobile Mock Slice 1)", () => {
  it("renders default scenario Carlos inside phone frame with Art. 50 and session-only notices", () => {
    render(<ShowcaseShell />);

    const phoneFrame = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    expect(within(phoneFrame).getByRole("heading", { name: "Resumen" })).toBeDefined();
    expect(within(phoneFrame).getByText(CANONICAL_MOCK_DATE)).toBeDefined();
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

  it("switches to Sofía, Marcos, Elena, and Onboarding and updates phone view and right test guide", () => {
    render(<ShowcaseShell />);

    const selector = screen.getByLabelText("Selector de escenarios demo");
    const phoneFrame = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    // Sofía · Veto de seguridad
    fireEvent.click(within(selector).getByRole("button", { name: /Sofía · Veto de seguridad/i }));
    expect(within(rightGuide).getByText("Sofía · Veto de seguridad")).toBeDefined();
    expect(within(rightGuide).getByText(/Veto honesto sin sobrescribir el plan/i)).toBeDefined();
    expect(within(phoneFrame).getAllByText("Rodaje suave Z2 · 30 min").length).toBeGreaterThan(0);
    expect(within(phoneFrame).getByText("Plan guardado sin cambios: Series 5×800 m")).toBeDefined();

    // Marcos · Cambio moderado
    fireEvent.click(within(selector).getByRole("button", { name: /Marcos · Cambio moderado/i }));
    expect(within(rightGuide).getByText("Marcos · Cambio moderado")).toBeDefined();
    expect(within(rightGuide).getByText(/Decisión del atleta en cambio moderado/i)).toBeDefined();
    expect(
      within(phoneFrame).getAllByText("Rodaje aeróbico Z2–Z3 · 35 min").length,
    ).toBeGreaterThan(0);

    // Elena · Sesión no realizada
    fireEvent.click(within(selector).getByRole("button", { name: /Elena · Sesión no realizada/i }));
    expect(within(rightGuide).getByText("Elena · Sesión no realizada")).toBeDefined();
    expect(within(rightGuide).getByText(/Reubicación sin acumular volumen/i)).toBeDefined();
    expect(
      within(phoneFrame).getAllByText("Rodaje progresivo Z2–Z3 · 38 min").length,
    ).toBeGreaterThan(0);

    // Onboarding (8 pasos)
    fireEvent.click(within(selector).getByRole("button", { name: /Onboarding \(8 pasos\)/i }));
    expect(within(rightGuide).getByText("Onboarding (8 pasos)")).toBeDefined();
    expect(within(rightGuide).getByText(/Estado inicial en frío \(8 pasos\)/i)).toBeDefined();
    expect(within(phoneFrame).getByText("Bienvenido a DailyFitness")).toBeDefined();
  });

  it("switches all 4 bottom tabs and updates active tab and phone content", () => {
    render(<ShowcaseShell />);

    const phoneFrame = screen.getByTestId("phone-frame");
    const tablist = within(phoneFrame).getByRole("tablist", { name: "Navegación principal móvil" });

    const resumenTab = within(tablist).getByRole("tab", { name: "Resumen" });
    const saludTab = within(tablist).getByRole("tab", { name: "Salud" });
    const entrenoTab = within(tablist).getByRole("tab", { name: "Entreno" });
    const nutricionTab = within(tablist).getByRole("tab", { name: "Nutrición" });

    expect(resumenTab.getAttribute("aria-selected")).toBe("true");
    expect(within(phoneFrame).getByText("Estado físico")).toBeDefined();

    fireEvent.click(saludTab);
    expect(saludTab.getAttribute("aria-selected")).toBe("true");
    expect(within(phoneFrame).getByRole("heading", { name: "Salud" })).toBeDefined();
    expect(within(phoneFrame).getByText("VFC y recuperación")).toBeDefined();

    fireEvent.click(entrenoTab);
    expect(entrenoTab.getAttribute("aria-selected")).toBe("true");
    expect(within(phoneFrame).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(within(phoneFrame).getByText("Plan de 4 semanas · 10K")).toBeDefined();
    expect(within(phoneFrame).getByText("Sesiones de hoy")).toBeDefined();

    fireEvent.click(nutricionTab);
    expect(nutricionTab.getAttribute("aria-selected")).toBe("true");
    expect(within(phoneFrame).getByRole("heading", { name: "Nutrición" })).toBeDefined();
    expect(within(phoneFrame).getByText("Objetivo energético hoy")).toBeDefined();

    fireEvent.click(resumenTab);
    expect(resumenTab.getAttribute("aria-selected")).toBe("true");
    expect(within(phoneFrame).getByText("Constancia semanal")).toBeDefined();
  });

  it("restores initial scenario state cleanly when clicking Reiniciar sesión", () => {
    render(<ShowcaseShell />);

    const selector = screen.getByLabelText("Selector de escenarios demo");
    const phoneFrame = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    // Switch to Marcos, open Briefing de hoy, keep the stored plan, and switch to Entreno
    fireEvent.click(within(selector).getByRole("button", { name: /Marcos · Cambio moderado/i }));
    fireEvent.click(within(phoneFrame).getByRole("button", { name: "Briefing de hoy" }));
    for (let step = 0; step < 4; step += 1) {
      fireEvent.click(within(phoneFrame).getByRole("button", { name: "Siguiente" }));
    }
    fireEvent.click(within(phoneFrame).getByRole("button", { name: "Mantener plan" }));

    expect(within(rightGuide).getByText(/Cambios en esta sesión \(1\)/)).toBeDefined();

    const entrenoTab = within(phoneFrame).getByRole("tab", { name: "Entreno" });
    fireEvent.click(entrenoTab);
    expect(entrenoTab.getAttribute("aria-selected")).toBe("true");

    // Reset restores Marcos to Resumen tab, pending briefing, and empty session logs
    fireEvent.click(screen.getByRole("button", { name: "Reiniciar sesión" }));

    const resumenTab = within(phoneFrame).getByRole("tab", { name: "Resumen" });
    expect(resumenTab.getAttribute("aria-selected")).toBe("true");
    expect(within(rightGuide).getByText("Marcos · Cambio moderado")).toBeDefined();
    expect(within(rightGuide).queryByText(/Cambios en esta sesión/)).toBeNull();
    expect(
      within(phoneFrame).getAllByText("Rodaje aeróbico Z2–Z3 · 35 min").length,
    ).toBeGreaterThan(0);
  });

  it("renders zero emojis and zero free-text textarea or text inputs across scenarios", () => {
    const { container } = render(<ShowcaseShell />);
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

describe("isMobileMockRoute", () => {
  it("detects ?mock=1 and #/mock while preserving default / route", () => {
    expect(isMobileMockRoute({ search: "", hash: "" })).toBe(false);
    expect(isMobileMockRoute({ search: "?mock=0", hash: "" })).toBe(false);
    expect(isMobileMockRoute({ search: "?mock=1", hash: "" })).toBe(true);
    expect(isMobileMockRoute({ search: "?foo=bar&mock=1", hash: "" })).toBe(true);
    expect(isMobileMockRoute({ search: "", hash: "#/mock" })).toBe(true);
    expect(isMobileMockRoute({ search: "", hash: "#/mock/resumen" })).toBe(true);
  });
});
