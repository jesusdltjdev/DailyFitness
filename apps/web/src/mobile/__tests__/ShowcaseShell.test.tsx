import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockDataSource } from "../data";
import { ShowcaseShell } from "../ShowcaseShell";
import { MOBILE_AI_NOTICE, SESSION_ONLY_NOTICE } from "../types";

// Matches Unicode emoji presentation / pictographic code points.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

function setViewport(width: number, height: number, isTouchOnly = false) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    writable: true,
    value: height,
  });
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("pointer: coarse") ? isTouchOnly : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
}

beforeEach(() => {
  setViewport(1440, 900, false);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("showcase-body-lock");
  document.body.classList.remove("showcase-body-lock");
});

describe("ShowcaseShell (Mobile Mock Slice 1)", () => {
  it("renders default scenario Carlos inside phone frame with Art. 50 and session-only notices", async () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    const phoneFrame = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    expect(within(phoneFrame).getByRole("heading", { name: "Resumen" })).toBeDefined();
    expect(await within(phoneFrame).findByText("Sábado, 5 de diciembre de 2026")).toBeDefined();
    expect(
      within(phoneFrame).getByText("Sesión de calidad Z4 · 50 min + Tren Superior A"),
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
      expect(within(phoneFrame).getAllByText("Descanso obligatorio").length).toBeGreaterThan(0);
    });
    expect(
      within(phoneFrame).getByText("Plan guardado sin cambios: Descanso programado"),
    ).toBeDefined();

    // Marcos · Doble sesión
    fireEvent.click(within(selector).getByRole("button", { name: /Marcos · Doble sesión/i }));
    expect(within(rightGuide).getByText("Marcos · Doble sesión")).toBeDefined();
    expect(within(rightGuide).getByText(/Doble sesión con separación/i)).toBeDefined();
    await waitFor(() => {
      expect(
        within(phoneFrame).getAllByText("Rodaje suave Z2 · 45 min + Tren Superior A").length,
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

    // Switch to Sofía, open Briefing de hoy, log another activity under the veto, and switch to Entreno
    fireEvent.click(within(selector).getByRole("button", { name: /Sofía · Veto de seguridad/i }));
    fireEvent.click(within(phoneFrame).getByRole("button", { name: "Briefing de hoy" }));
    for (let step = 0; step < 5; step += 1) {
      fireEvent.click(within(phoneFrame).getByRole("button", { name: "Siguiente" }));
    }
    fireEvent.click(within(phoneFrame).getByRole("button", { name: "Hacer otra cosa" }));
    const dialog = within(phoneFrame).getByRole("dialog", { name: "Registrar otra actividad" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Rodaje suave Z2/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Medio" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar registro" }));

    await waitFor(() => {
      expect(within(rightGuide).getByText(/Cambios en esta sesión \(1\)/)).toBeDefined();
    });

    // Saving on the last briefing slide returns to Resumen, so the bottom tab bar is back
    const entrenoTab = within(phoneFrame).getByRole("tab", { name: "Entreno" });
    fireEvent.click(entrenoTab);
    expect(entrenoTab.getAttribute("aria-selected")).toBe("true");

    // Reset restores Sofía to Resumen tab, pending briefing, and empty session logs
    fireEvent.click(screen.getByRole("button", { name: "Reiniciar sesión" }));

    const resumenTab = within(phoneFrame).getByRole("tab", { name: "Resumen" });
    expect(resumenTab.getAttribute("aria-selected")).toBe("true");
    expect(within(rightGuide).getByText("Sofía · Veto de seguridad")).toBeDefined();
    expect(within(rightGuide).queryByText(/Cambios en esta sesión/)).toBeNull();
    await waitFor(() => {
      expect(within(phoneFrame).getAllByText("Descanso obligatorio").length).toBeGreaterThan(0);
    });
  });

  it("renders zero emojis and zero free-text textarea or text inputs across scenarios", () => {
    const { container } = render(<ShowcaseShell dataSource={mockDataSource} />);
    const selector = screen.getByLabelText("Selector de escenarios demo");

    const scenarioButtons = [
      /Carlos · Atleta híbrido/i,
      /Sofía · Veto de seguridad/i,
      /Marcos · Doble sesión/i,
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

  it("applies scroll-containment, phone-screen containing block, and body scroll lock on desktop", () => {
    const { unmount } = render(<ShowcaseShell dataSource={mockDataSource} />);

    const shell = screen.getByTestId("showcase-shell");
    expect(shell.getAttribute("data-shell-mode")).toBe("desktop");
    expect(document.body.classList.contains("showcase-body-lock")).toBe(true);

    const phoneFrame = screen.getByTestId("phone-frame");
    const phoneScreen = screen.getByTestId("phone-screen");
    const scroller = screen.getByTestId("phone-scroll-container");
    const scaleBox = screen.getByTestId("phone-scale-box");

    expect(phoneFrame.getAttribute("data-phone-mode")).toBe("framed");
    expect(phoneScreen.className).toContain("phone-screen-contain");
    expect(phoneScreen.className).toContain("overflow-hidden");
    expect(scroller.className).toContain("overscroll-contain");
    expect(Number(scaleBox.getAttribute("data-phone-scale"))).toBeGreaterThan(0.5);
    expect(screen.queryByRole("button", { name: "Menú" })).toBeNull();

    unmount();
    expect(document.body.classList.contains("showcase-body-lock")).toBe(false);
  });

  it("switches to tablet 2-column framed mode at 768×1024 with uniform phone scaling", () => {
    setViewport(768, 1024, false);
    render(<ShowcaseShell dataSource={mockDataSource} />);

    expect(screen.getByTestId("showcase-shell").getAttribute("data-shell-mode")).toBe("tablet");
    expect(screen.getByTestId("phone-frame").getAttribute("data-phone-mode")).toBe("framed");
    expect(screen.getByLabelText("Selector de escenarios demo")).toBeDefined();
    expect(screen.getByLabelText("Guía de prueba del escenario activo")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Menú" })).toBeNull();
  });

  it("renders native mobile shell with classic hamburger menu drawer, focus trap, and Escape close", async () => {
    setViewport(390, 844, false);
    render(<ShowcaseShell dataSource={mockDataSource} />);

    expect(screen.getByTestId("showcase-shell").getAttribute("data-shell-mode")).toBe("mobile");
    const phoneFrame = screen.getByTestId("phone-frame");
    expect(phoneFrame.getAttribute("data-phone-mode")).toBe("native");
    // No simulated iOS status bar time in native mobile mode
    expect(within(phoneFrame).queryByText("9:41")).toBeNull();
    // Desktop side panels are hidden until the menu drawer opens
    expect(screen.queryByLabelText("Selector de escenarios demo")).toBeNull();

    const menuButton = screen.getByRole("button", { name: "Menú" });
    expect(menuButton.tagName).toBe("BUTTON");
    expect(menuButton.textContent?.trim()).toBe("");
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");
    expect(menuButton.querySelector("svg")).not.toBeNull();

    // Open mobile menu drawer
    fireEvent.click(menuButton);
    expect(menuButton.getAttribute("aria-expanded")).toBe("true");
    const drawer = screen.getByRole("dialog", { name: "Menú de escenarios demo" });
    expect(drawer.getAttribute("aria-modal")).toBe("true");
    expect(within(drawer).getByLabelText("Selector de escenarios demo")).toBeDefined();
    expect(within(drawer).getByLabelText("Guía de prueba del escenario activo")).toBeDefined();
    expect(within(drawer).getByRole("button", { name: "Reiniciar sesión" })).toBeDefined();

    // Focus moves into the drawer and Tab wraps cleanly within the drawer (focus trap)
    const closeBtn = within(drawer).getByRole("button", { name: "Cerrar menú" });
    expect(document.activeElement).toBe(closeBtn);
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(drawer.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(closeBtn);
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(closeBtn);

    // Escape closes the drawer and restores focus to the Menú trigger
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Menú de escenarios demo" })).toBeNull();
    await waitFor(() => {
      expect(document.activeElement).toBe(menuButton);
    });

    // Re-open, select a scenario inside the drawer -> switches profile and closes drawer
    fireEvent.click(menuButton);
    const reopened = screen.getByRole("dialog", { name: "Menú de escenarios demo" });
    fireEvent.click(within(reopened).getByRole("button", { name: /Sofía · Veto de seguridad/i }));
    expect(screen.queryByRole("dialog", { name: "Menú de escenarios demo" })).toBeNull();
    await waitFor(() => {
      expect(within(phoneFrame).getAllByText("Descanso obligatorio").length).toBeGreaterThan(0);
    });
  });

  it("renders native mobile shell on touch-only devices even at wider viewports", () => {
    setViewport(844, 390, true);
    render(<ShowcaseShell dataSource={mockDataSource} />);

    expect(screen.getByTestId("showcase-shell").getAttribute("data-shell-mode")).toBe("mobile");
    expect(screen.getByTestId("phone-frame").getAttribute("data-phone-mode")).toBe("native");
    expect(screen.getByRole("button", { name: "Menú" })).toBeDefined();
  });

  it("keeps NutritionGoalModal and WeightLogModal inside phone-screen without fixed positioning", async () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    const phoneScreen = screen.getByTestId("phone-screen");
    fireEvent.click(within(phoneScreen).getByRole("tab", { name: "Nutrición" }));

    // Open NutritionGoalModal
    fireEvent.click(within(phoneScreen).getByRole("button", { name: "Ajustar meta nutricional" }));
    const goalDialog = within(phoneScreen).getByRole("dialog", { name: "Meta nutricional" });
    expect(goalDialog.parentElement?.className).toContain("absolute");
    expect(goalDialog.parentElement?.className).not.toContain("fixed");
    fireEvent.click(within(goalDialog).getByRole("button", { name: "Cancelar" }));

    // Open WeightLogModal once Nutrición dashboard data finishes loading
    const registerWeightBtn = await within(phoneScreen).findByRole("button", {
      name: /Registrar peso/i,
    });
    fireEvent.click(registerWeightBtn);
    const weightDialog = within(phoneScreen).getByRole("dialog", { name: "Registrar peso" });
    expect(weightDialog.parentElement?.className).toContain("absolute");
    expect(weightDialog.parentElement?.className).not.toContain("fixed");
  });
});
