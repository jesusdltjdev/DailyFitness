import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockDataSource } from "../data";
import { DayOneCalibrationCard } from "../onboarding/DayOneCalibrationCard";
import { ShowcaseShell } from "../ShowcaseShell";
import { createScenarioProfile } from "../scenarios";
import { MOBILE_AI_NOTICE } from "../types";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

function assertGuardrails(container: HTMLElement) {
  const text = container.textContent ?? "";
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll("input").length).toBe(0);
  expect(EMOJI_PATTERN.test(text)).toBe(false);
  expect(text.toLowerCase()).not.toContain("mesociclo");
}

describe("State_01 (State_01_Calibracion_Dia1 · CU-07)", () => {
  it("renders the Penpot Day-1 calibration screen driven by typed mock data", () => {
    const profile = createScenarioProfile("onboarding");
    profile.onboardingCompleted = true;
    profile.goal = "10k";
    profile.goalLabel = "10K";
    profile.raceDate = "2027-04-18";
    profile.raceDateLabel = "18 abr 2027";
    profile.availableDays = ["L", "M", "J", "V", "S"];
    profile.longRunDay = "S";
    profile.hasGymAccess = true;

    const onStartSession = vi.fn();
    const onViewPlan = vi.fn();
    const onOpenHealthConnect = vi.fn();
    const onRestartOnboarding = vi.fn();

    const { container } = render(
      <DayOneCalibrationCard
        profile={profile}
        canStartSession
        onStartSession={onStartSession}
        onOpenBriefing={vi.fn()}
        onViewPlan={onViewPlan}
        onOpenHealthConnect={onStartSession}
        onRestartOnboarding={onRestartOnboarding}
      />,
    );

    const card = screen.getByTestId("state-01-calibration");
    expect(within(card).getByText("Plan inicial · Calibrando")).toBeDefined();
    expect(within(card).getByText("Día 1 de 7")).toBeDefined();
    expect(
      within(card).getByText("Creado con tus respuestas. Se ajustará con tus datos cada mañana."),
    ).toBeDefined();
    expect(
      within(card).getByText(
        /Bloque 1 de 4 · 10K · 18 abr 2027 · 5 días\/sem · Tirada larga Sábado/,
      ),
    ).toBeDefined();

    // Fitness Score cold-start card
    expect(within(card).getByText("Fitness Score")).toBeDefined();
    expect(within(card).getByText("Calibrando")).toBeDefined();
    expect(within(card).getByText("Descanso")).toBeDefined();
    expect(within(card).getByText("Actividad")).toBeDefined();
    expect(within(card).getByText("Nutrición")).toBeDefined();

    // Plan de hoy card driven by profile.week1Days today item + Art. 50 notice
    expect(within(card).getByText("Plan de hoy")).toBeDefined();
    expect(within(card).getByText("Plan inicial")).toBeDefined();
    expect(within(card).getByText("Rodaje suave Z2 · 30 min")).toBeDefined();
    expect(
      within(card).getByText("Hecho con tus respuestas · Se ajustará con tus datos."),
    ).toBeDefined();
    expect(within(card).getByText(MOBILE_AI_NOTICE)).toBeDefined();

    // Cold-start biometric tiles + footer copy
    expect(within(card).getByText("Sueño")).toBeDefined();
    expect(within(card).getByText("VHR")).toBeDefined();
    expect(within(card).getAllByRole("button", { name: "Conectar Salud" })).toHaveLength(2);
    expect(
      within(card).getByText(
        "Tu plan de 4 semanas ya está activo. Con tus noches y sesiones se ajustará automáticamente.",
      ),
    ).toBeDefined();

    fireEvent.click(within(card).getByRole("button", { name: "Empezar sesión" }));
    expect(onStartSession).toHaveBeenCalledOnce();
    fireEvent.click(within(card).getByRole("button", { name: "Ver plan" }));
    expect(onViewPlan).toHaveBeenCalledOnce();
    fireEvent.click(within(card).getByRole("button", { name: "Repetir configuración inicial" }));
    expect(onRestartOnboarding).toHaveBeenCalledOnce();
    expect(onOpenHealthConnect).not.toHaveBeenCalled();

    assertGuardrails(container);
  });

  it("shows Día 1 header pill and routes Conectar Salud to Detail_Conexiones_Salud in ShowcaseShell", async () => {
    const { container } = render(
      <ShowcaseShell initialScenarioId="onboarding" dataSource={mockDataSource} />,
    );
    const phone = screen.getByTestId("phone-frame");

    // Walk onboarding quickly to land on State_01
    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    for (let step = 0; step < 6; step += 1) {
      fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));
    }
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));

    await waitFor(() => {
      expect(within(phone).getByTestId("state-01-calibration")).toBeDefined();
    });
    expect(within(phone).getByRole("heading", { name: "Resumen" })).toBeDefined();
    expect(within(phone).getByRole("button", { name: "Día 1 · Briefing de hoy" })).toBeDefined();
    assertGuardrails(container);

    // Conectar Salud opens Detail_Conexiones_Salud directly
    const connectButtons = within(phone).getAllByRole("button", { name: "Conectar Salud" });
    fireEvent.click(connectButtons[0] as HTMLElement);
    expect(within(phone).getByTestId("health-connections-detail")).toBeDefined();
  });

  it("Empezar sesión opens today's session detail, not the briefing, and returns to Resumen", async () => {
    render(<ShowcaseShell initialScenarioId="onboarding" dataSource={mockDataSource} />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
    for (let step = 0; step < 6; step += 1) {
      fireEvent.click(within(phone).getByRole("button", { name: "Continuar" }));
    }
    fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));
    await waitFor(() => {
      expect(within(phone).getByTestId("state-01-calibration")).toBeDefined();
    });

    fireEvent.click(within(phone).getByRole("button", { name: "Empezar sesión" }));
    expect(within(phone).getByTestId("running-pre-session-detail")).toBeDefined();
    expect(within(phone).queryByTestId("briefing-flow")).toBeNull();

    fireEvent.click(within(phone).getByRole("button", { name: "Listo" }));
    expect(within(phone).getByTestId("state-01-calibration")).toBeDefined();
  });
});
