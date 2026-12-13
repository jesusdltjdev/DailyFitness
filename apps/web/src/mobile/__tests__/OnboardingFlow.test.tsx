import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RaceDateModal } from "../onboarding/RaceDateModal";
import { ShowcaseShell } from "../ShowcaseShell";
import { MOBILE_AI_NOTICE } from "../types";

// Matches Unicode emoji presentation / pictographic code points.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

function assertNoFreeTextOrEmojis(container: HTMLElement) {
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
  expect(EMOJI_PATTERN.test(container.textContent ?? "")).toBe(false);
  expect((container.textContent ?? "").toLowerCase()).not.toContain("mesociclo");
}

function getStepperState(phone: HTMLElement) {
  const progressbar = within(phone).getByRole("progressbar");
  return {
    now: progressbar.getAttribute("aria-valuenow"),
    max: progressbar.getAttribute("aria-valuemax"),
    segments: progressbar.querySelectorAll("[data-stepper-segment]").length,
  };
}

describe("OnboardingFlow (Mobile Mock Slice 2)", () => {
  it("completes the full 8-step walkthrough for hybrid, selects 18 abr 2027, and shows Day-1 calibration", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    // Step 1: Bienvenida
    expect(within(phone).getByText("Bienvenido a DailyFitness")).toBeDefined();
    expect(getStepperState(phone)).toEqual({ now: "1", max: "8", segments: 8 });
    expect(within(phone).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));

    // Step 2: Enfoque -> Híbrido (Running + Fuerza)
    expect(getStepperState(phone)).toEqual({ now: "2", max: "8", segments: 8 });
    fireEvent.click(within(phone).getByRole("button", { name: /Híbrido \(Running \+ Fuerza\)/i }));
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 3: Objetivo (shown for hybrid)
    expect(getStepperState(phone)).toEqual({ now: "3", max: "8", segments: 8 });
    expect(within(phone).getByText("¿Qué objetivo quieres preparar?")).toBeDefined();
    fireEvent.click(within(phone).getByRole("button", { name: /10K/i }));

    // Open RaceDateModal from Fecha objetivo row
    fireEvent.click(within(phone).getByRole("button", { name: /Fecha objetivo/i }));
    const dialog = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });
    expect(within(dialog).getByText("Abril 2027")).toBeDefined();
    expect(within(dialog).getByText(/19 semanas · Plan en bloques de 4 semanas/i)).toBeDefined();
    expect(within(dialog).queryByText(/Plazo corto/i)).toBeNull();

    // Confirm Domingo 18 abr 2027 is selectable and save
    const day18Button = within(dialog).getByRole("button", { name: "Domingo, 18 abr 2027" });
    fireEvent.click(day18Button);
    expect(day18Button.getAttribute("aria-pressed")).toBe("true");
    assertNoFreeTextOrEmojis(container);

    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar fecha" }));
    expect(within(phone).queryByRole("dialog", { name: "Fecha de la carrera" })).toBeNull();
    expect(within(phone).getByText("18 abr 2027")).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 4: Disponibilidad
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("4");
    const tuesdayButton = within(phone).getByRole("button", { name: "Martes (M)" });
    expect(tuesdayButton.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(tuesdayButton);
    expect(tuesdayButton.getAttribute("aria-pressed")).toBe("true");
    expect(within(phone).getByText("5 días/sem")).toBeDefined();
    // Ensure gym access is Sí (defaulted ON for hybrid)
    const gymGroup = within(phone).getByRole("group", { name: "Acceso a gimnasio" });
    expect(within(gymGroup).getByRole("button", { name: "Sí" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 5: Datos básicos (no Ritmo semanal, no free-text)
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("5");
    expect(within(phone).getByText("Calibra tu punto de partida")).toBeDefined();
    expect(within(phone).queryByText(/Ritmo semanal/i)).toBeNull();
    fireEvent.click(within(phone).getByRole("button", { name: "Aumentar peso" }));
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 6: Nivel de running
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("6");
    fireEvent.click(within(phone).getByRole("button", { name: /Intermedio/i }));
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 7: Volumen semanal -> 10–25 km/sem
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("7");
    fireEvent.click(within(phone).getByRole("button", { name: /10–25 km\/sem/i }));
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 8: Permisos y conexiones
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("8");
    const garminSwitch = within(phone).getByRole("switch", {
      name: "Garmin (sincronización manual)",
    });
    expect(garminSwitch.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(garminSwitch);
    expect(garminSwitch.getAttribute("aria-checked")).toBe("true");
    assertNoFreeTextOrEmojis(container);

    // Complete onboarding -> State_01_Calibracion_Dia1
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    expect(within(phone).getByText("Plan inicial · Calibrando")).toBeDefined();
    expect(
      within(phone).getByText("Hecho con tus respuestas · Se ajustará con tus datos."),
    ).toBeDefined();
    expect(within(phone).getByText("Rodaje suave Z2 · 30 min")).toBeDefined();
    expect(within(phone).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    expect(
      within(rightGuide).getByText(/Objetivo 10K \(18 abr 2027\) · 5 días\/sem/i),
    ).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    // Ver plan switches to Entreno tab with generated plan reflecting gym & 10K
    fireEvent.click(within(phone).getByRole("button", { name: "Ver plan" }));
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(within(phone).getByText(/Objetivo 10K · 18 abr 2027/i)).toBeDefined();
    expect(within(phone).getByText(/Gimnasio · Rutina recomendada/i)).toBeDefined();
  });

  it("skips Objetivo and Volumen semanal (03c) for Salud general with a 6-segment stepper", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /Salud general/i }));
    expect(getStepperState(phone)).toEqual({ now: "2", max: "6", segments: 6 });
    expect(within(phone).getByText("Paso 2 de 6")).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Objetivo must be skipped -> lands directly on Disponibilidad (step 3 of 6)
    expect(getStepperState(phone)).toEqual({ now: "3", max: "6", segments: 6 });
    expect(within(phone).getByText("¿Qué días puedes entrenar?")).toBeDefined();

    // Going back from Disponibilidad returns directly to Enfoque (step 2 of 6)
    fireEvent.click(within(phone).getByRole("button", { name: "Atrás" }));
    expect(getStepperState(phone)).toEqual({ now: "2", max: "6", segments: 6 });

    // Continue through remaining steps and confirm 03c (Volumen semanal) is skipped
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Disponibilidad (3/6)
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Datos básicos (4/6)
    expect(getStepperState(phone)).toEqual({ now: "4", max: "6", segments: 6 });
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Nivel de running (5/6)
    expect(getStepperState(phone)).toEqual({ now: "5", max: "6", segments: 6 });
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Permisos (6/6, skips 03c)

    expect(getStepperState(phone)).toEqual({ now: "6", max: "6", segments: 6 });
    expect(within(phone).getByText("Permisos y conexiones")).toBeDefined();
    expect(within(phone).queryByText("¿Cuánto corres ahora por semana?")).toBeNull();

    // Going back from Permisos returns directly to Nivel de running without showing 03c
    fireEvent.click(within(phone).getByRole("button", { name: "Atrás" }));
    expect(getStepperState(phone)).toEqual({ now: "5", max: "6", segments: 6 });
    expect(within(phone).getByText("¿Cuál es tu nivel de running?")).toBeDefined();
    expect(within(phone).queryByText("¿Cuánto corres ahora por semana?")).toBeNull();

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Permisos (6/6)
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    expect(within(phone).getByText("Plan inicial · Calibrando")).toBeDefined();
    expect(within(phone).getByText(/Salud y fitness/i)).toBeDefined();
    expect(within(rightGuide).getByText(/Objetivo Salud y fitness · 4 días\/sem/i)).toBeDefined();
    assertNoFreeTextOrEmojis(container);
  });

  it("skips Objetivo and Volumen semanal (03c) for Ganar músculo with a 6-segment stepper", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /Ganar músculo/i }));
    expect(getStepperState(phone)).toEqual({ now: "2", max: "6", segments: 6 });

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Disponibilidad (3/6)
    expect(getStepperState(phone)).toEqual({ now: "3", max: "6", segments: 6 });
    const gymGroup = within(phone).getByRole("group", { name: "Acceso a gimnasio" });
    expect(within(gymGroup).getByRole("button", { name: "Sí" }).getAttribute("aria-pressed")).toBe(
      "true",
    );

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Datos básicos (4/6)
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Nivel de running (5/6)
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Permisos (6/6)

    expect(getStepperState(phone)).toEqual({ now: "6", max: "6", segments: 6 });
    expect(within(phone).getByText("Permisos y conexiones")).toBeDefined();
    expect(within(phone).queryByText("¿Cuánto corres ahora por semana?")).toBeNull();
    assertNoFreeTextOrEmojis(container);
  });

  it("shows weekly-volume step (03c) and an 8-segment stepper for Running focus", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /^Running/i }));
    expect(getStepperState(phone)).toEqual({ now: "2", max: "8", segments: 8 });

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 3/8 Objetivo
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 4/8 Disponibilidad
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 5/8 Datos básicos
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 6/8 Nivel
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 7/8 Volumen semanal

    expect(getStepperState(phone)).toEqual({ now: "7", max: "8", segments: 8 });
    expect(within(phone).getByText("¿Cuánto corres ahora por semana?")).toBeDefined();
    assertNoFreeTextOrEmojis(container);
  });

  it("shows Plazo corto notice in RaceDateModal under minimum lead time and still creates the plan", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /^Running/i }));
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> Objetivo (10K)

    fireEvent.click(within(phone).getByRole("button", { name: /Fecha objetivo/i }));
    const dialog = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });

    // Default 18 abr 2027 (19 weeks) is above 10K minimum (8 weeks) -> no short notice
    expect(within(dialog).queryByText(/Plazo corto/i)).toBeNull();
    expect(within(dialog).getByText("19 semanas · Plan en bloques de 4 semanas")).toBeDefined();

    // Navigate back from Abril 2027 -> Marzo -> Febrero -> Enero 2027
    const prevMonthButton = within(dialog).getByRole("button", { name: "Mes anterior" });
    fireEvent.click(prevMonthButton);
    fireEvent.click(prevMonthButton);
    fireEvent.click(prevMonthButton);
    expect(within(dialog).getByText("Enero 2027")).toBeDefined();

    // Select Domingo, 10 ene 2027 (5 weeks < 8 weeks minimum for 10K)
    fireEvent.click(within(dialog).getByRole("button", { name: "Domingo, 10 ene 2027" }));
    const notice = within(dialog).getByRole("status");
    expect(
      within(notice).getByText("Plazo corto · 5 semanas (mín. recomendado 8 sem)"),
    ).toBeDefined();
    expect(within(notice).getByText("10K · Domingo, 10 ene 2027")).toBeDefined();
    expect(
      within(notice).getByText(/Crearemos tu plan adaptado al tiempo disponible\./i),
    ).toBeDefined();
    expect(
      within(notice).getByText(/Ninguna semana superará el \+10 % de volumen\./i),
    ).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    // Plan can still be saved and created with a short-lead-time date
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar fecha" }));
    expect(within(phone).queryByRole("dialog", { name: "Fecha de la carrera" })).toBeNull();
    expect(within(phone).getByText("10 ene 2027")).toBeDefined();
    expect(within(phone).getByText("Plazo corto · 5 semanas (mín. 8 sem)")).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 4/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 5/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 6/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 7/8
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 8/8
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    expect(within(phone).getByText("Plan inicial · Calibrando")).toBeDefined();
    expect(within(phone).getByText(/10 ene 2027/)).toBeDefined();
    expect(within(phone).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    assertNoFreeTextOrEmojis(container);
  });

  it("hides Plazo corto notice at exact minimum lead time and supports custom leadTimeLookup seam", () => {
    const onSave = vi.fn();
    const { container, rerender } = render(
      <RaceDateModal
        isOpen
        goal="10k"
        initialRaceDate="2027-01-31"
        onClose={() => {}}
        onSave={onSave}
      />,
    );

    // 2027-01-31 is 8 weeks from 2026-12-04 -> meets 10K minimum (8 weeks)
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("8 semanas · Plan en bloques de 4 semanas")).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    // Same 8-week date for Marathon (minimum 16 weeks) shows short notice
    rerender(
      <RaceDateModal
        isOpen
        goal="marathon"
        initialRaceDate="2027-01-31"
        onClose={() => {}}
        onSave={onSave}
      />,
    );
    const marathonNotice = screen.getByRole("status");
    expect(
      within(marathonNotice).getByText("Plazo corto · 8 semanas (mín. recomendado 16 sem)"),
    ).toBeDefined();
    expect(
      within(marathonNotice).getByText(/Ninguna semana superará el \+10 % de volumen\./i),
    ).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    // Swappable lookup seam overrides lead-time evaluation cleanly
    const customLookup = vi.fn(() => ({
      goal: "marathon" as const,
      weeksUntilRace: 8,
      minimumWeeks: 12,
      isShortLeadTime: true,
    }));
    rerender(
      <RaceDateModal
        isOpen
        goal="marathon"
        initialRaceDate="2027-01-31"
        leadTimeLookup={customLookup}
        onClose={() => {}}
        onSave={onSave}
      />,
    );
    expect(customLookup).toHaveBeenCalledWith("marathon", 8);
    expect(screen.getByText("Plazo corto · 8 semanas (mín. recomendado 12 sem)")).toBeDefined();
  });

  it("saves raceDate = null when toggling Sin fecha inside RaceDateModal", () => {
    render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /^Running/i }));
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // First pick a concrete date
    fireEvent.click(within(phone).getByRole("button", { name: /Fecha objetivo/i }));
    const dialog1 = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });
    fireEvent.click(within(dialog1).getByRole("button", { name: "Guardar fecha" }));
    expect(within(phone).getByText("18 abr 2027")).toBeDefined();

    // Reopen modal, toggle Sin fecha, and save
    fireEvent.click(within(phone).getByRole("button", { name: /Fecha objetivo/i }));
    const dialog2 = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });
    fireEvent.click(within(dialog2).getByRole("button", { name: "Sin fecha" }));
    fireEvent.click(within(dialog2).getByRole("button", { name: "Guardar sin fecha" }));

    expect(within(phone).getByText("Sin fecha")).toBeDefined();
    expect(within(phone).queryByText("18 abr 2027")).toBeNull();

    // Finish onboarding and verify raceDate stays null (no date in profileSummary)
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 4
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 5
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 6
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 7
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 8
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    expect(within(phone).getByText("Plan inicial · Calibrando")).toBeDefined();
    expect(within(rightGuide).queryByText(/18 abr 2027/)).toBeNull();
  });

  it("enforces zero emojis and zero free-text inputs across onboarding and calibration states", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");

    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    for (let step = 2; step <= 7; step += 1) {
      assertNoFreeTextOrEmojis(container);
      fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));
    }
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));
    assertNoFreeTextOrEmojis(container);
  });
});
