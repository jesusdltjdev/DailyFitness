import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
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
}

describe("OnboardingFlow (Mobile Mock Slice 2)", () => {
  it("completes the full 8-step walkthrough for hybrid, selects 18 abr 2027, and shows Day-1 calibration", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    // Step 1: Bienvenida
    expect(within(phone).getByText("Bienvenido a DailyFitness")).toBeDefined();
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
    expect(within(phone).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));

    // Step 2: Enfoque -> Híbrido (Running + Fuerza)
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("2");
    fireEvent.click(within(phone).getByRole("button", { name: /Híbrido \(Running \+ Fuerza\)/i }));
    assertNoFreeTextOrEmojis(container);
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 3: Objetivo (shown for hybrid)
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("3");
    expect(within(phone).getByText("¿Qué objetivo quieres preparar?")).toBeDefined();
    fireEvent.click(within(phone).getByRole("button", { name: /10K/i }));

    // Open RaceDateModal from Fecha objetivo row
    fireEvent.click(within(phone).getByRole("button", { name: /Fecha objetivo/i }));
    const dialog = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });
    expect(within(dialog).getByText("Abril 2027")).toBeDefined();
    expect(within(dialog).getByText(/19 semanas · bloques de 4 semanas/i)).toBeDefined();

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

  it("skips Step 3 (Objetivo) when choosing Salud general and sets goal to Salud y fitness", () => {
    render(<ShowcaseShell initialScenarioId="onboarding" />);
    const phone = screen.getByTestId("phone-frame");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    fireEvent.click(within(phone).getByRole("button", { name: /Salud general/i }));
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));

    // Step 3 must be skipped -> lands directly on Step 4 (Disponibilidad)
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("4");
    expect(within(phone).getByText("¿Qué días puedes entrenar?")).toBeDefined();

    // Going back from Step 4 returns directly to Step 2 (Enfoque)
    fireEvent.click(within(phone).getByRole("button", { name: "Atrás" }));
    expect(within(phone).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("2");

    // Continue through remaining steps to verify goal = Salud y fitness and raceDate = null
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 4
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 5
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 6
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 7
    fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 8
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    expect(within(phone).getByText("Plan inicial · Calibrando")).toBeDefined();
    expect(within(phone).getByText(/Salud y fitness/i)).toBeDefined();
    expect(within(rightGuide).getByText(/Objetivo Salud y fitness · 4 días\/sem/i)).toBeDefined();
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
