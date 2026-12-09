import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ShowcaseShell } from "../ShowcaseShell";
import { MOBILE_AI_NOTICE } from "../types";

// Matches Unicode emoji presentation / pictographic code points.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

const PROFILE_ROWS = [
  "Apple Salud / Dispositivos",
  "Google Calendar",
  "Entrenamiento y zonas FC",
  "Meta nutricional",
  "Resumen semanal",
  "Unidades",
  "Notificaciones",
  "Apariencia",
  "Exportar mis datos",
  "Política de privacidad y términos",
  "Eliminar cuenta",
] as const;

afterEach(() => {
  cleanup();
});

function assertNoFreeTextOrEmojis(container: HTMLElement) {
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
  expect(EMOJI_PATTERN.test(container.textContent ?? "")).toBe(false);
}

function openProfileHub() {
  const view = render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
  const phone = screen.getByTestId("phone-frame");
  fireEvent.click(within(phone).getByRole("button", { name: "Perfil y ajustes" }));
  return { ...view, phone };
}

describe("Profile hub and training config (Mobile Mock Slice 5)", () => {
  it("opens Perfil y ajustes from Resumen with all 11 rows and the weekly summary", () => {
    const { container, phone } = openProfileHub();
    const hub = within(phone).getByTestId("profile-hub");

    expect(within(hub).getByRole("heading", { name: "Perfil y ajustes" })).toBeDefined();
    expect(within(hub).getByText("Carlos")).toBeDefined();
    expect(within(hub).getByText("carlos@ejemplo.com")).toBeDefined();
    expect(within(hub).getByText("Atleta híbrido")).toBeDefined();
    for (const label of PROFILE_ROWS) {
      expect(within(hub).getByText(label)).toBeDefined();
    }
    expect(within(hub).getByText("5 días/sem")).toBeDefined();
    expect(within(hub).getByText(/Definición · 2\.?540 kcal/)).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    const weekly = within(hub).getByRole("button", { name: /Resumen semanal/ });
    expect(weekly.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(weekly);
    expect(weekly.getAttribute("aria-expanded")).toBe("true");
    expect(within(hub).getByText("Semana del 30 nov al 6 dic")).toBeDefined();
    expect(within(hub).getByText(MOBILE_AI_NOTICE)).toBeDefined();

    fireEvent.click(within(hub).getByRole("button", { name: /Eliminar cuenta/ }));
    expect(within(hub).getByText(/perfiles de demostración están protegidos/)).toBeDefined();
    expect(within(hub).queryByText("Semana del 30 nov al 6 dic")).toBeNull();

    fireEvent.click(within(hub).getByRole("button", { name: "Resumen" }));
    expect(within(phone).queryByTestId("profile-hub")).toBeNull();
    expect(within(phone).getByText("Constancia semanal")).toBeDefined();
  });

  it("updates goal, race date, weekdays and gym access live and reflects them in Entreno and Perfil", () => {
    const { container, phone } = openProfileHub();
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    fireEvent.click(within(phone).getByRole("button", { name: /Entrenamiento y zonas FC/ }));
    const config = within(phone).getByTestId("training-config");
    expect(within(config).getByRole("heading", { name: "Entrenamiento y zonas FC" })).toBeDefined();
    expect(within(config).getByText("Z5")).toBeDefined();
    expect(within(config).getByText("Gimnasio en vivo")).toBeDefined();

    // Weekday circles
    const wednesday = within(config).getByRole("button", { name: "Miércoles (X)" });
    expect(wednesday.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(wednesday);
    expect(wednesday.getAttribute("aria-pressed")).toBe("true");
    expect(within(config).getByText("6 días/sem")).toBeDefined();

    // Goal chips: 10K -> Media maratón
    const goals = within(config).getByRole("group", { name: "Objetivo del plan" });
    expect(within(goals).getByRole("button", { name: "10K" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    fireEvent.click(within(goals).getByRole("button", { name: "Media maratón" }));
    expect(
      within(goals).getByRole("button", { name: "Media maratón" }).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(within(goals).getByRole("button", { name: "10K" }).getAttribute("aria-pressed")).toBe(
      "false",
    );

    // Race date via the shared RaceDateModal
    fireEvent.click(within(config).getByRole("button", { name: /Fecha objetivo/ }));
    const dialog = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Domingo, 25 abr 2027" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar fecha" }));
    expect(within(phone).queryByRole("dialog", { name: "Fecha de la carrera" })).toBeNull();
    expect(within(config).getByText("25 abr 2027")).toBeDefined();

    // Gym access OFF
    const gym = within(config).getByRole("group", { name: "Acceso a gimnasio" });
    fireEvent.click(within(gym).getByRole("button", { name: "No" }));
    expect(within(gym).getByRole("button", { name: "No" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(
      within(rightGuide).getAllByText(/Configuración actualizada: Media maratón \(21K\), 6 días/)
        .length,
    ).toBeGreaterThan(0);
    assertNoFreeTextOrEmojis(container);

    // Back to Perfil reflects the weekday count
    fireEvent.click(within(config).getByRole("button", { name: "Perfil y ajustes" }));
    expect(within(phone).getByTestId("profile-hub")).toBeDefined();
    expect(within(phone).getByText("6 días/sem")).toBeDefined();

    // Entreno hides the gym card and shows the new goal and date
    fireEvent.click(within(phone).getByRole("tab", { name: "Entreno" }));
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(within(phone).getByText(/Objetivo Media maratón \(21K\) · 25 abr 2027/)).toBeDefined();
    expect(within(phone).queryByRole("button", { name: "Empezar entrenamiento" })).toBeNull();
    assertNoFreeTextOrEmojis(container);
  });

  it("never lets the athlete deselect the last training day and keeps the long-run day valid", () => {
    const { phone } = openProfileHub();
    fireEvent.click(within(phone).getByRole("button", { name: /Entrenamiento y zonas FC/ }));
    const config = within(phone).getByTestId("training-config");

    for (const name of ["Lunes (L)", "Martes (M)", "Jueves (J)", "Sábado (S)"]) {
      fireEvent.click(within(config).getByRole("button", { name }));
    }
    const friday = within(config).getByRole("button", { name: "Viernes (V)" });
    expect(within(config).getByText("1 día/sem")).toBeDefined();
    fireEvent.click(friday);
    expect(friday.getAttribute("aria-pressed")).toBe("true");

    const longRun = within(config).getByRole("group", { name: "Día de tirada larga" });
    const options = within(longRun).getAllByRole("button");
    expect(options).toHaveLength(1);
    expect(options[0]?.textContent).toBe("Viernes");
    expect(options[0]?.getAttribute("aria-pressed")).toBe("true");
  });
});
