import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ShowcaseShell } from "../ShowcaseShell";
import { MOBILE_AI_NOTICE } from "../types";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

function assertGuardrails(container: HTMLElement) {
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
  expect(EMOJI_PATTERN.test(container.textContent ?? "")).toBe(false);
  expect((container.textContent ?? "").toLowerCase()).not.toContain("mesociclo");
}

describe("EntrenoDetails (Polish Slice C)", () => {
  it("opens Detail_Entreno_Running_Previo from Running · Hoy with interval bars, unit toggles, and safety veto comparison", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));

    // Running + gym today: gym brief card lives on the second slide of the pager
    expect(within(phone).getByTestId("entreno-sessions-pager")).toBeDefined();

    // Tap Running · Hoy card -> pushes Detail_Entreno_Running_Previo full-screen (no bottom tab bar)
    fireEvent.click(within(phone).getByTestId("entreno-running-today-card"));
    const runningDetail = within(phone).getByTestId("running-pre-session-detail");
    expect(within(phone).queryByRole("tablist", { name: "Navegación principal móvil" })).toBeNull();
    expect(within(runningDetail).getByText("Sesión planificada")).toBeDefined();
    expect(within(runningDetail).getByText("Edición rápida de bloques")).toBeDefined();
    expect(within(runningDetail).getByText("Rodaje aeróbico Z2 · 40 min")).toBeDefined();
    expect(within(runningDetail).getByText("29 min Z2")).toBeDefined();
    expect(within(runningDetail).getByText(MOBILE_AI_NOTICE)).toBeDefined();

    // Toggle unit display to FC on today's easy run
    fireEvent.click(within(runningDetail).getByRole("button", { name: "FC" }));
    expect(within(runningDetail).getAllByText("FC 136–148 lpm").length).toBeGreaterThanOrEqual(2);
    assertGuardrails(container);

    // Return to Entreno and open Thursday's interval session to verify interval bars + reps stepper
    fireEvent.click(within(runningDetail).getByRole("button", { name: "Volver a Entreno" }));
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    fireEvent.click(within(phone).getByRole("button", { name: /Jue 3 dic/i }));
    fireEvent.click(within(phone).getByTestId("entreno-running-today-card"));
    const intervalDetail = within(phone).getByTestId("running-pre-session-detail");
    expect(within(intervalDetail).getByText("4×6 min")).toBeDefined();
    fireEvent.click(within(intervalDetail).getByRole("button", { name: "Sumar serie" }));
    expect(within(intervalDetail).getByText("5×6 min")).toBeDefined();
    assertGuardrails(container);

    // Return to Entreno
    fireEvent.click(within(intervalDetail).getByRole("button", { name: "Volver a Entreno" }));
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();

    // Switch to fatigue_veto and verify honest Ajustado por seguridad comparison
    fireEvent.click(screen.getByRole("button", { name: /Sofía · Veto de seguridad/ }));
    const vetoTablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });
    fireEvent.click(within(vetoTablist).getByRole("tab", { name: "Entreno" }));
    fireEvent.click(within(phone).getByTestId("entreno-running-today-card"));

    const vetoDetail = within(phone).getByTestId("running-pre-session-detail");
    const vetoBanner = within(vetoDetail).getByTestId("running-veto-comparison");
    expect(within(vetoBanner).getByText("Ajustado por seguridad")).toBeDefined();
    expect(within(vetoBanner).getByText("Plan guardado sin cambios: Series 5×800 m")).toBeDefined();
    expect(within(vetoDetail).getByText("20 min · Aeróbico suave Z2")).toBeDefined();
    assertGuardrails(container);
  });

  it("renders Tab_03c Progresión 1:1 with VO2 Max, 6-week running volume, strength muscle map, and combined load", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));
    const subTabs = within(phone).getByRole("tablist", { name: "Vista de entrenamiento" });
    fireEvent.click(within(subTabs).getByRole("tab", { name: "Progresión" }));

    const prog = within(phone).getByTestId("entreno-progresion-view");
    expect(within(prog).getByText("VO2 Max")).toBeDefined();
    expect(within(prog).getByText("54")).toBeDefined();
    expect(within(prog).getByText("Volumen semanal de running")).toBeDefined();
    expect(within(prog).getByText("38,4")).toBeDefined();
    expect(within(prog).getByText("Progresión de fuerza")).toBeDefined();
    expect(
      within(prog).getByRole("img", { name: "Mapa muscular frontal y posterior" }),
    ).toBeDefined();
    expect(within(prog).getByText("Carga y fatiga combinada")).toBeDefined();
    expect(within(prog).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    assertGuardrails(container);
  });

  it("navigates Mis rutinas y catálogo -> Detail_Rutina_Gimnasio -> Detail_Ejercicio and selects routine for today", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));
    fireEvent.click(within(phone).getByRole("button", { name: /Mis rutinas y catálogo/ }));

    const catalog = within(phone).getByTestId("routines-catalog-detail");
    expect(within(phone).queryByRole("tablist", { name: "Navegación principal móvil" })).toBeNull();
    expect(within(catalog).getByText("RECOMENDADA HOY")).toBeDefined();
    expect(within(catalog).getByText("Fuerza para corredores (3d)")).toBeDefined();
    assertGuardrails(container);

    // Open Tren Inferior A routine detail
    const viewButtons = within(catalog).getAllByRole("button", { name: "Ver rutina" });
    expect(viewButtons[1]).toBeDefined();
    if (viewButtons[1]) {
      fireEvent.click(viewButtons[1]);
    }

    const routineDetail = within(phone).getByTestId("routine-detail-view");
    expect(within(routineDetail).getByText("Tren Inferior A")).toBeDefined();
    expect(within(routineDetail).getByText("Músculos de la rutina")).toBeDefined();
    assertGuardrails(container);

    // Drill down to Detail_Ejercicio (closed cues, zero free-text)
    fireEvent.click(
      within(routineDetail).getByRole("button", { name: /Sentadilla trasera controlada/ }),
    );
    const exerciseDetail = within(phone).getByTestId("exercise-detail-view");
    expect(within(exerciseDetail).getByText("Fuerza estimada (1RM)")).toBeDefined();
    expect(within(exerciseDetail).getByText("Récords personales")).toBeDefined();
    expect(within(exerciseDetail).getByText("Nota fijada")).toBeDefined();
    assertGuardrails(container);

    // Return to routine detail and select it for today
    fireEvent.click(within(exerciseDetail).getByRole("button", { name: "Volver a Volver" }));
    fireEvent.click(within(phone).getByRole("button", { name: "Seleccionar para hoy" }));

    // Back on Entreno with Tren Inferior A active (gym brief is the second pager slide)
    fireEvent.click(within(phone).getByRole("button", { name: "Ir a la sesión 2 de 2" }));
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(
      within(within(phone).getByTestId("entreno-gym-brief-card")).getByRole("button", {
        name: /Tren Inferior A/,
      }),
    ).toBeDefined();
    assertGuardrails(container);
  });

  it("navigates Ver historial -> History_Actividades_Unificado -> Detail_Sesion_Running_Rapida and PostGymSummaryDetail", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));
    fireEvent.click(within(phone).getByRole("button", { name: /Ver historial/ }));

    const history = within(phone).getByTestId("activity-history-detail");
    expect(within(phone).queryByRole("tablist", { name: "Navegación principal móvil" })).toBeNull();
    expect(within(history).getByText("Jueves, 3 dic · Ayer")).toBeDefined();
    expect(within(history).getByText("Rodaje Umbral · Retiro")).toBeDefined();
    expect(within(history).getByText("Tren Superior A")).toBeDefined();
    assertGuardrails(container);

    // Filter Running only
    fireEvent.click(within(history).getByRole("tab", { name: "Running" }));
    expect(within(history).queryByText("Tren Superior A")).toBeNull();
    expect(within(history).getByText("Rodaje Umbral · Retiro")).toBeDefined();

    // Tap completed run -> Detail_Sesion_Running_Rapida
    fireEvent.click(within(history).getByRole("button", { name: /Rodaje Umbral · Retiro/ }));
    const runDetail = within(phone).getByTestId("run-session-detail");
    expect(within(runDetail).getByText("10,42 km")).toBeDefined();
    expect(within(runDetail).getByText("Parciales")).toBeDefined();
    expect(within(runDetail).getByText("Zonas de frecuencia cardíaca")).toBeDefined();
    expect(
      within(runDetail).getByRole("img", { name: "Recorrido GPS de Rodaje Umbral · Retiro" }),
    ).toBeDefined();

    // Expand all 11 splits
    fireEvent.click(within(runDetail).getByRole("button", { name: /Ver los 11 parciales/ }));
    expect(within(runDetail).getByText("Todos (11 km)")).toBeDefined();
    assertGuardrails(container);

    // Back to History -> filter Gimnasio -> open Summary_Gimnasio_PostSesion
    fireEvent.click(within(runDetail).getByRole("button", { name: "Volver a Historial" }));
    const historyAgain = within(phone).getByTestId("activity-history-detail");
    fireEvent.click(within(historyAgain).getByRole("tab", { name: "Gimnasio" }));
    fireEvent.click(within(historyAgain).getByRole("button", { name: /Tren Superior A/ }));

    const gymSummary = within(phone).getByTestId("post-gym-summary-detail");
    expect(within(gymSummary).getByText("SESIÓN COMPLETADA · FUERZA")).toBeDefined();
    expect(within(gymSummary).getByText("6.949 kg")).toBeDefined();
    expect(within(gymSummary).getByText("Músculos trabajados")).toBeDefined();
    expect(
      within(gymSummary).getByRole("img", { name: "Mapa muscular frontal y posterior" }),
    ).toBeDefined();
    assertGuardrails(container);
  });

  it("finishing Live Gym displays Summary_Gimnasio_PostSesion before returning to Entreno", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));
    fireEvent.click(within(phone).getByRole("button", { name: "Ir a la sesión 2 de 2" }));
    fireEvent.click(within(phone).getByRole("button", { name: "Empezar entrenamiento" }));

    const live = within(phone).getByTestId("live-gym-view");
    fireEvent.click(
      within(live).getByRole("button", {
        name: "Completar serie 1 de Press de banca con barra",
      }),
    );
    fireEvent.click(within(live).getByRole("button", { name: "Finalizar" }));
    const finishDialog = within(phone).getByRole("dialog", { name: "Finalizar entrenamiento" });
    fireEvent.click(within(finishDialog).getByRole("button", { name: "9" }));
    fireEvent.click(within(finishDialog).getByRole("button", { name: "Guardar sesión" }));

    const postSummary = within(phone).getByTestId("post-gym-summary-detail");
    expect(within(postSummary).getByText("Tren Superior A")).toBeDefined();
    expect(within(postSummary).getByText(/sRPE 9/)).toBeDefined();
    expect(within(postSummary).getByText("Músculos trabajados")).toBeDefined();
    assertGuardrails(container);

    fireEvent.click(within(postSummary).getByRole("button", { name: "Volver a Entreno" }));
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(within(phone).getByText("sRPE 9")).toBeDefined();
  });
});
