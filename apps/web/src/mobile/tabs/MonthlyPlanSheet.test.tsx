import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildPlanBlockSummary, mockDataSource, type PhoneDataSource } from "../data";
import { MockStoreProvider } from "../MockStoreContext";
import { createScenarioProfile } from "../scenarios";
import type { ScenarioProfile } from "../types";
import { EntrenoTab } from "./EntrenoTab";
import { MonthlyPlanSheet } from "./MonthlyPlanSheet";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

function assertNoJargonOrEmojis(container: HTMLElement) {
  const text = container.textContent ?? "";
  expect(text.toLowerCase()).not.toContain("mesociclo");
  expect(EMOJI_PATTERN.test(text)).toBe(false);
}

describe("MonthlyPlanSheet and EntrenoTab block views (CU-08 / ADR-012)", () => {
  it("renders Bloque 2 de 4 · 10K with B1..B4 strip, phase badges, marked taper banner, and Art. 50 notice", () => {
    const profile = createScenarioProfile("hybrid_optimal");
    const activeRoutine = profile.savedRoutines[0] ?? null;

    const { container } = render(
      <MonthlyPlanSheet
        profile={profile}
        activeRoutine={activeRoutine}
        onClose={() => undefined}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "Plan de 4 semanas" });
    expect(within(dialog).getByRole("heading", { name: "Bloque 2 de 4 · 10K" })).toBeDefined();

    const strip = within(dialog).getByTestId("monthly-plan-block-strip");
    expect(within(strip).getByText("B1 Base")).toBeDefined();
    const currentStep = within(strip).getByText("B2 Actual");
    expect(currentStep.getAttribute("aria-current")).toBe("step");
    expect(within(strip).getByText("B3 Específ.")).toBeDefined();
    const taperStep = within(strip).getByText("B4 Taper");
    expect(taperStep.getAttribute("data-block-status")).toBe("taper");

    expect(within(dialog).getByText("Carga")).toBeDefined();
    expect(within(dialog).getByText("Carga +")).toBeDefined();
    expect(within(dialog).getByText("Descarga")).toBeDefined();

    const taperBanner = within(dialog).getByTestId("monthly-plan-taper-banner");
    expect(within(taperBanner).getByText("Taper marcado · 12–18 abr (Bloque 4)")).toBeDefined();
    expect(within(taperBanner).getByText("1 sem · 10K")).toBeDefined();

    expect(
      within(dialog).getByText("Plan generado con IA · Orientación deportiva, no consejo médico."),
    ).toBeDefined();
    assertNoJargonOrEmojis(container);
  });

  it("marks a taper week inside Block 4 distinctly from normal deload weeks", () => {
    const base = createScenarioProfile("moderate_change");
    const block4Profile: ScenarioProfile = {
      ...base,
      planBlocks: buildPlanBlockSummary({
        goal: "half",
        raceDate: base.raceDate,
        currentBlock: 4,
      }),
      fourWeekOutline: base.fourWeekOutline.map((week) => {
        if (week.weekNumber === 2) {
          return { ...week, phase: "load", phaseLabel: "Carga" };
        }
        if (week.weekNumber === 3) {
          return {
            ...week,
            phase: "taper",
            phaseLabel: "Taper",
            isTaperWeek: true,
            focusLabel: "Puesta a punto 1 · Volumen −35 % manteniendo intensidad",
          };
        }
        if (week.weekNumber === 4) {
          return {
            ...week,
            phase: "taper",
            phaseLabel: "Taper",
            isTaperWeek: true,
            focusLabel: "Semana de carrera 21K · Frescura",
          };
        }
        return week;
      }),
    };

    const { container } = render(
      <MonthlyPlanSheet
        profile={block4Profile}
        activeRoutine={block4Profile.savedRoutines[0] ?? null}
        onClose={() => undefined}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "Plan de 4 semanas" });
    expect(
      within(dialog).getByRole("heading", { name: "Bloque 4 de 4 · Media maratón (21K)" }),
    ).toBeDefined();
    expect(within(dialog).getAllByText("Taper")).toHaveLength(2);
    expect(dialog.querySelectorAll('[data-week-phase="taper"]')).toHaveLength(2);

    const taperBanner = within(dialog).getByTestId("monthly-plan-taper-banner");
    expect(within(taperBanner).getByText("2 sem · 21K")).toBeDefined();
    assertNoJargonOrEmojis(container);
  });

  it("renders rolling 3+1 cycles without taper when no race date is set", () => {
    const base = createScenarioProfile("hybrid_optimal");
    const rollingProfile: ScenarioProfile = {
      ...base,
      goal: "fitness",
      goalLabel: "Salud y fitness",
      raceDate: null,
      raceDateLabel: null,
      planBlocks: buildPlanBlockSummary({
        goal: "fitness",
        raceDate: null,
        currentBlock: 1,
      }),
    };

    const { container } = render(
      <MonthlyPlanSheet
        profile={rollingProfile}
        activeRoutine={rollingProfile.savedRoutines[0] ?? null}
        onClose={() => undefined}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "Plan de 4 semanas" });
    expect(
      within(dialog).getByRole("heading", { name: "Bloque 1 de 4 · Salud y fitness" }),
    ).toBeDefined();
    expect(within(dialog).getByText("B1 Actual")).toBeDefined();
    expect(within(dialog).getByText("B4 Descarga")).toBeDefined();
    expect(within(dialog).queryByTestId("monthly-plan-taper-banner")).toBeNull();
    expect(within(dialog).getByTestId("monthly-plan-rolling-banner")).toBeDefined();
    expect(within(dialog).getByText("Ciclos rodantes 3+1")).toBeDefined();
    assertNoJargonOrEmojis(container);
  });

  it("drives EntrenoTab week chips and cadence line from the PhoneDataSource seam", () => {
    const injectedSource: PhoneDataSource = {
      ...mockDataSource,
      getScenarioProfile(scenarioId) {
        const profile = mockDataSource.getScenarioProfile(scenarioId);
        return {
          ...profile,
          planBlocks: buildPlanBlockSummary({
            goal: "10k",
            raceDate: profile.raceDate,
            currentBlock: 4,
          }),
          fourWeekOutline: profile.fourWeekOutline.map((week) =>
            week.weekNumber === 4
              ? {
                  ...week,
                  chipTitle: "Sem 4",
                  phase: "taper",
                  phaseLabel: "Taper",
                  isTaperWeek: true,
                }
              : week,
          ),
        };
      },
    };

    const { container } = render(
      <MockStoreProvider initialScenarioId="hybrid_optimal" dataSource={injectedSource}>
        <EntrenoTab />
      </MockStoreProvider>,
    );

    expect(screen.getByRole("heading", { name: "Bloque 4 de 4 · 10K" })).toBeDefined();
    expect(screen.getByText("Sem 1 · 7 d")).toBeDefined();
    expect(screen.getByText("Detallada")).toBeDefined();
    expect(screen.getByText("Carga")).toBeDefined();
    expect(screen.getByText("Carga +")).toBeDefined();
    expect(screen.getByText("Taper")).toBeDefined();
    expect(container.querySelector('[data-week-phase="taper"]')).not.toBeNull();
    expect(
      screen.getByText("3 carga + 1 descarga · Taper marcado en Bloque 4 (1 sem)"),
    ).toBeDefined();
    assertNoJargonOrEmojis(container);
  });
});
