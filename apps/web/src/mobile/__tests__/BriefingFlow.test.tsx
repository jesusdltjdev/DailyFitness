import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BRIEFING_AI_NOTICE } from "../briefing/briefingModel";
import { mockStoreReducer } from "../MockStoreContext";
import { ShowcaseShell } from "../ShowcaseShell";
import { createScenarioProfile } from "../scenarios";
import type { MockStoreState, ScenarioId } from "../types";

// Matches Unicode emoji presentation / pictographic code points.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

function assertGuardrails(container: HTMLElement) {
  const text = container.textContent ?? "";
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
  expect(EMOJI_PATTERN.test(text)).toBe(false);
  expect(text).not.toContain("(Readiness)");
}

function openBriefing(scenarioId: ScenarioId) {
  const view = render(<ShowcaseShell initialScenarioId={scenarioId} />);
  const phone = screen.getByTestId("phone-frame");
  fireEvent.click(within(phone).getByRole("button", { name: "Briefing de hoy" }));
  return { ...view, phone };
}

function progress(phone: HTMLElement) {
  return within(phone).getByRole("progressbar");
}

function goToSlide(phone: HTMLElement, slideNumber: number) {
  while (Number(progress(phone).getAttribute("aria-valuenow")) < slideNumber) {
    fireEvent.click(within(phone).getByRole("button", { name: "Siguiente" }));
  }
}

function createState(scenarioId: ScenarioId): MockStoreState {
  return {
    activeScenarioId: scenarioId,
    activeTab: "resumen",
    activeOverlay: "briefing",
    profile: createScenarioProfile(scenarioId),
    sessionLogs: [],
  };
}

describe("BriefingFlow (Mobile Mock Slice 3)", () => {
  it("walks hybrid_optimal through DB_01 to DB_05b with six segments and a clean gym slide", () => {
    const { container, phone } = openBriefing("hybrid_optimal");

    expect(progress(phone).getAttribute("aria-valuemax")).toBe("6");
    expect(within(phone).getAllByTestId("briefing-segment")).toHaveLength(6);

    // DB_01
    expect(within(phone).getByText("Buenos días, Carlos")).toBeDefined();
    expect(within(phone).getByText("Viernes, 4 de diciembre")).toBeDefined();
    const week = within(phone).getByRole("list", { name: "Semana actual" });
    expect(within(week).getAllByRole("listitem")).toHaveLength(7);
    expect(week.querySelector('[aria-current="date"]')?.textContent).toBe("V4");
    expect(
      (within(phone).getByRole("button", { name: "Anterior" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    assertGuardrails(container);

    // DB_02
    fireEvent.click(within(phone).getByRole("button", { name: "Siguiente" }));
    expect(within(phone).getByRole("heading", { name: "Sueño" })).toBeDefined();
    expect(within(phone).getByText("7 h 48 m")).toBeDefined();
    expect(within(phone).getByRole("img", { name: "Fases del sueño" })).toBeDefined();

    // DB_03
    fireEvent.click(within(phone).getByRole("button", { name: "Siguiente" }));
    expect(within(phone).getByText("68 ms")).toBeDefined();
    expect(within(phone).getByText("49 lpm")).toBeDefined();

    // DB_04
    fireEvent.click(within(phone).getByRole("button", { name: "Siguiente" }));
    expect(within(phone).getByRole("heading", { name: "Estado general" })).toBeDefined();
    expect(within(phone).getByText("Descanso")).toBeDefined();
    expect(within(phone).getByText("Actividad")).toBeDefined();
    expect(within(within(phone).getByTestId("briefing-flow")).getByText("Nutrición")).toBeDefined();
    assertGuardrails(container);

    // DB_05a
    fireEvent.click(within(phone).getByRole("button", { name: "Siguiente" }));
    expect(within(phone).getByText("Rodaje aeróbico Z2 · 40 min")).toBeDefined();
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    fireEvent.click(within(phone).getByRole("button", { name: "Ver sesión de gimnasio" }));

    // DB_05b
    expect(progress(phone).getAttribute("aria-valuenow")).toBe("6");
    expect(within(phone).getByRole("heading", { name: "Tren Superior A" })).toBeDefined();
    const exercisesCard = within(phone).getByTestId("db05b-exercises-card");
    expect(within(exercisesCard).getByText("Press de banca con barra")).toBeDefined();
    expect(phone.textContent).not.toContain("Puedes elegir otra en vivo");
    expect(phone.textContent?.toLowerCase()).not.toContain("mesociclo");
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    expect(within(phone).getByRole("button", { name: "Posponer" })).toBeDefined();
    assertGuardrails(container);

    fireEvent.click(within(phone).getByRole("button", { name: "Aceptar sesión" }));
    expect(within(phone).getByText(/Sesión aceptada/)).toBeDefined();
    fireEvent.click(within(phone).getByRole("button", { name: "Volver a Resumen" }));
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      "Briefing de hoy · Sesión aceptada",
    );
  });

  it("closes the briefing with the close button and keeps the decision pending", () => {
    const { phone } = openBriefing("hybrid_optimal");
    fireEvent.click(within(phone).getByRole("button", { name: "Cerrar briefing" }));
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      "Briefing de hoy · Pendiente",
    );
  });

  it("fatigue_veto: never offers Mantener plan and accepts the safety change", () => {
    const { container, phone } = openBriefing("fatigue_veto");
    expect(progress(phone).getAttribute("aria-valuemax")).toBe("5");
    goToSlide(phone, 5);

    expect(within(phone).getByText("Cambio propuesto · Seguridad")).toBeDefined();
    expect(within(phone).getByText("Rodaje suave Z2 · 30 min")).toBeDefined();
    expect(within(phone).getByText("Plan guardado sin cambios: Series 5×800 m")).toBeDefined();
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    expect(within(phone).queryByRole("button", { name: "Mantener plan" })).toBeNull();
    expect(within(phone).getByRole("button", { name: "Hacer otra cosa" })).toBeDefined();
    assertGuardrails(container);

    fireEvent.click(within(phone).getByRole("button", { name: "Aceptar cambio" }));
    expect(within(phone).getByText(/Cambio aceptado: Rodaje suave Z2 · 30 min/)).toBeDefined();
    fireEvent.click(within(phone).getByRole("button", { name: "Volver a Resumen" }));
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      "Briefing de hoy · Cambio aceptado",
    );
  });

  it("fatigue_veto: Hacer otra cosa logs an against-veto option without lifting the cap", () => {
    const { container, phone } = openBriefing("fatigue_veto");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");
    goToSlide(phone, 5);

    fireEvent.click(within(phone).getByRole("button", { name: "Hacer otra cosa" }));
    const dialog = within(phone).getByRole("dialog", { name: "Registrar otra actividad" });
    expect(within(dialog).getByText("Se mantiene el límite de seguridad")).toBeDefined();
    expect(within(dialog).getByText(/Hecho contra la recomendación · Por encima/)).toBeDefined();
    assertGuardrails(container);

    const save = within(dialog).getByRole("button", { name: "Guardar registro" });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(dialog).getByRole("button", { name: /Fuerza completa de gimnasio/ }));
    expect(
      within(dialog).getByText("Se marcará como «Hecho contra la recomendación»."),
    ).toBeDefined();
    fireEvent.click(save);

    expect(within(phone).queryByRole("dialog")).toBeNull();
    expect(within(phone).getByText("Hecho contra la recomendación")).toBeDefined();
    expect(
      within(phone).getByText(
        /El límite de seguridad de hoy sigue siendo Rodaje suave Z2 · 30 min/,
      ),
    ).toBeDefined();
    expect(within(rightGuide).getByText(/Cambios en esta sesión \(1\)/)).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Volver a Resumen" }));
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      "Briefing de hoy · Alternativa registrada",
    );
    expect(within(phone).getByText("Hecho contra la recomendación")).toBeDefined();
  });

  it("fatigue_veto: cancelling the alternative sheet logs nothing", () => {
    const { phone } = openBriefing("fatigue_veto");
    goToSlide(phone, 5);
    fireEvent.click(within(phone).getByRole("button", { name: "Hacer otra cosa" }));
    fireEvent.click(within(phone).getByRole("button", { name: "Cancelar" }));
    expect(within(phone).queryByRole("dialog")).toBeNull();
    expect(within(phone).getByRole("button", { name: "Aceptar cambio" })).toBeDefined();
  });

  it("moderate_change: shows Sin veto de seguridad and allows keeping the plan", () => {
    const { container, phone } = openBriefing("moderate_change");
    goToSlide(phone, 5);

    expect(within(phone).getByText("Sin veto de seguridad")).toBeDefined();
    expect(within(phone).getByText("Plan original")).toBeDefined();
    const original = within(phone).getByText("Series 4×1.000 m a ritmo umbral");
    expect(original.className).not.toContain("line-through");
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    assertGuardrails(container);

    fireEvent.click(within(phone).getByRole("button", { name: "Mantener plan" }));
    expect(
      within(phone).getByText(/Plan mantenido: Series 4×1.000 m a ritmo umbral/),
    ).toBeDefined();
    fireEvent.click(within(phone).getByRole("button", { name: "Volver a Resumen" }));
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      "Briefing de hoy · Plan mantenido",
    );
  });

  it("moderate_change: accepts the moderated proposal", () => {
    const { phone } = openBriefing("moderate_change");
    goToSlide(phone, 5);
    fireEvent.click(within(phone).getByRole("button", { name: "Aceptar cambio" }));
    expect(
      within(phone).getByText(/Cambio aceptado: Rodaje aeróbico Z2–Z3 · 35 min/),
    ).toBeDefined();
  });

  it("missed_session: explains re-placement without cramming or paying back volume", () => {
    const { container, phone } = openBriefing("missed_session");
    goToSlide(phone, 5);

    expect(within(phone).getByText("Reubicamos tu sesión sin acumular carga")).toBeDefined();
    expect(within(phone).getByText(/Reubicada dentro de tus días disponibles/)).toBeDefined();
    expect(within(phone).getByText(/nunca se acumula carga/)).toBeDefined();
    expect(within(phone).getByText("El volumen perdido no se recupera.")).toBeDefined();
    expect(within(phone).getByText("Tu rutina de gimnasio no cambia.")).toBeDefined();
    expect(within(phone).getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    expect(within(phone).queryByRole("button", { name: "Mantener plan" })).toBeNull();
    assertGuardrails(container);

    fireEvent.click(within(phone).getByRole("button", { name: "Aceptar reajuste" }));
    expect(within(phone).getByText(/Reajuste aceptado/)).toBeDefined();
  });

  it("missed_session: Ver semana opens the Entreno tab", () => {
    const { phone } = openBriefing("missed_session");
    goToSlide(phone, 5);
    fireEvent.click(within(phone).getByRole("button", { name: "Ver semana" }));
    const entreno = within(phone).getByRole("tab", { name: "Entreno" });
    expect(entreno.getAttribute("aria-selected")).toBe("true");
  });
});

describe("mockStoreReducer safety veto guard", () => {
  it("rejects DECIDE_BRIEFING kept_plan when hasSafetyVeto is true", () => {
    const state = createState("fatigue_veto");
    expect(state.profile.briefing.hasSafetyVeto).toBe(true);
    const next = mockStoreReducer(state, { type: "DECIDE_BRIEFING", decision: "kept_plan" });
    expect(next).toBe(state);
    expect(next.profile.briefing.decision).toBe("pending");
    expect(next.sessionLogs).toHaveLength(0);
  });

  it("logs an against-veto alternative without changing the prescribed cap or the week", () => {
    const state = createState("fatigue_veto");
    const next = mockStoreReducer(state, {
      type: "LOG_ALTERNATIVE_ACTIVITY",
      activityId: "gym_light_35",
    });
    expect(next.profile.briefing.decision).toBe("logged_alternative");
    expect(next.profile.briefing.proposedTitle).toBe(state.profile.briefing.proposedTitle);
    expect(next.profile.briefing.storedPlanTitle).toBe(state.profile.briefing.storedPlanTitle);
    expect(next.profile.week1Days).toBe(state.profile.week1Days);
    expect(next.sessionLogs[0]?.againstRecommendation).toBe(true);
    expect(next.sessionLogs[0]?.category).toBe("alternative");

    const stillGuarded = mockStoreReducer(next, { type: "DECIDE_BRIEFING", decision: "kept_plan" });
    expect(stillGuarded).toBe(next);
  });

  it("does not tag an alternative within the cap as against the recommendation", () => {
    const next = mockStoreReducer(createState("fatigue_veto"), {
      type: "LOG_ALTERNATIVE_ACTIVITY",
      activityId: "mobility_20",
    });
    expect(next.sessionLogs[0]?.againstRecommendation).toBe(false);
  });

  it("allows kept_plan without a safety veto", () => {
    const next = mockStoreReducer(createState("moderate_change"), {
      type: "DECIDE_BRIEFING",
      decision: "kept_plan",
    });
    expect(next.profile.briefing.decision).toBe("kept_plan");
  });
});
