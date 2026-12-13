import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type PlanAdvance as ApiPlanAdvance,
  client,
  type PlanAdvanceRequest,
} from "../../api/client";
import {
  buildPlanBlockSummary,
  createApiDataSource,
  mockDataSource,
  type PhoneDataSource,
  PLAN_ADVANCE_NETWORK_ERROR_MESSAGE,
} from "../data";
import { MockStoreProvider } from "../MockStoreContext";
import { createScenarioProfile } from "../scenarios";
import type { ScenarioProfile } from "../types";
import { EntrenoTab } from "./EntrenoTab";
import { MonthlyPlanSheet } from "./MonthlyPlanSheet";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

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

function renderSheetWithApiAdvance(
  profileMutator?: (base: ScenarioProfile) => ScenarioProfile,
  initialScenarioId: ScenarioProfile["id"] = "hybrid_optimal",
) {
  const apiSource = createApiDataSource();
  const dataSource: PhoneDataSource = {
    ...apiSource,
    getDashboard: mockDataSource.getDashboard,
    getScenarioProfile(scenarioId) {
      const base = apiSource.getScenarioProfile(scenarioId);
      return profileMutator ? profileMutator(base) : base;
    },
  };

  const view = render(
    <MockStoreProvider initialScenarioId={initialScenarioId} dataSource={dataSource}>
      <EntrenoTab />
    </MockStoreProvider>,
  );

  fireEvent.click(screen.getByRole("button", { name: /Ver 4 sem/i }));
  const dialog = screen.getByRole("dialog", { name: "Plan de 4 semanas" });
  return { ...view, dialog };
}

describe("MonthlyPlanSheet weekly advance (CU-08 via POST /api/v1/plans/advance)", () => {
  it("normal week: details the next 7 days, slides the 4-week outline, and keeps zero jargon", async () => {
    const captured: { body: PlanAdvanceRequest | null } = { body: null };
    const normalFixture: ApiPlanAdvance = {
      next_week: {
        start: "2026-12-07",
        kind: "build",
        volume_factor: 1.05,
        keep_intensity: false,
        reasons: [],
      },
      outline: [
        { start: "2026-12-14", kind: "build", volume_factor: 1.1 },
        { start: "2026-12-21", kind: "deload", volume_factor: 0.7 },
        { start: "2026-12-28", kind: "build", volume_factor: 1.0 },
        { start: "2027-01-04", kind: "build", volume_factor: 1.05 },
      ],
      history_weeks_used: 8,
    };

    vi.stubGlobal("fetch", async (request: Request) => {
      captured.body = (await request.json()) as PlanAdvanceRequest;
      return jsonResponse(200, normalFixture);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const { container, dialog } = renderSheetWithApiAdvance();
    fireEvent.click(within(dialog).getByRole("button", { name: "Avanzar semana" }));

    await waitFor(() => {
      expect(within(dialog).getByTestId("weekly-advance-summary")).toBeDefined();
    });

    expect(captured.body?.finished.sessions_planned).toBe(5);
    expect(captured.body?.finished.sessions_done).toBe(3);
    expect(captured.body?.weekly_load_au).toHaveLength(8);

    const summary = within(dialog).getByTestId("weekly-advance-summary");
    expect(within(summary).getByText("Avance aplicado · 7 – 13 dic")).toBeDefined();
    expect(within(summary).getByText("Volumen 105 %")).toBeDefined();
    expect(within(summary).getByText("Progresión normal sin restricciones")).toBeDefined();
    expect(within(summary).getByText(/Historial usado: 8 semanas/)).toBeDefined();

    // Next week detailed + outline slid
    expect(within(dialog).getByText("Lun 7 dic")).toBeDefined();
    expect(within(dialog).getByText("Dom 13 dic")).toBeDefined();
    expect(within(dialog).getByText("Semana 2 · 14 – 20 dic")).toBeDefined();
    expect(within(dialog).getByText("Semana 3 · 21 – 27 dic")).toBeDefined();
    expect(within(dialog).getByText("Semana 4 · 28 dic – 3 ene")).toBeDefined();
    assertNoJargonOrEmojis(container);
  });

  it("deload after 3 load weeks: sets 70 % volume, keeps intensity, and renders deload reason chip", async () => {
    const deloadFixture: ApiPlanAdvance = {
      next_week: {
        start: "2026-12-21",
        kind: "deload",
        volume_factor: 0.7,
        keep_intensity: true,
        reasons: ["deload_after_load_weeks"],
      },
      outline: [
        { start: "2026-12-28", kind: "build", volume_factor: 1.0 },
        { start: "2027-01-04", kind: "build", volume_factor: 1.05 },
        { start: "2027-01-11", kind: "build", volume_factor: 1.1 },
        { start: "2027-01-18", kind: "deload", volume_factor: 0.7 },
      ],
      history_weeks_used: 8,
    };

    vi.stubGlobal("fetch", async () => jsonResponse(200, deloadFixture));
    client.setConfig({ fetch: globalThis.fetch });

    const { container, dialog } = renderSheetWithApiAdvance((base) => ({
      ...base,
      weeklyAdvanceContext: {
        ...(base.weeklyAdvanceContext ?? {
          acwrStatus: "optimal",
          currentWeekStartIso: "2026-12-14",
          currentWeekKind: "build",
          currentWeekVolumeFactor: 1.1,
          consecutiveBuildWeeks: 3,
          upcomingOutline: [],
          weeklyLoadAu: [300, 310, 320, 220, 315, 330, 345, 360],
        }),
        currentWeekStartIso: "2026-12-14",
        currentWeekVolumeFactor: 1.1,
        consecutiveBuildWeeks: 3,
        upcomingOutline: [
          { start: "2026-12-21", kind: "build", volume_factor: 1.1 },
          { start: "2026-12-28", kind: "build", volume_factor: 1.0 },
          { start: "2027-01-04", kind: "build", volume_factor: 1.05 },
          { start: "2027-01-11", kind: "build", volume_factor: 1.1 },
        ],
      },
    }));

    fireEvent.click(within(dialog).getByRole("button", { name: "Avanzar semana" }));

    await waitFor(() => {
      expect(within(dialog).getByText("Descarga tras 3 semanas de carga")).toBeDefined();
    });

    const summary = within(dialog).getByTestId("weekly-advance-summary");
    expect(within(summary).getByText("Volumen 70 %")).toBeDefined();
    expect(within(summary).getByText("Intensidad mantenida")).toBeDefined();
    expect(dialog.querySelector('[data-reason-code="deload_after_load_weeks"]')).not.toBeNull();
    assertNoJargonOrEmojis(container);
  });

  it("taper 2 weeks before race: reduces volume, keeps intensity, and shortens outline inside race horizon", async () => {
    const taperFixture: ApiPlanAdvance = {
      next_week: {
        start: "2027-04-05",
        kind: "taper",
        volume_factor: 0.6,
        keep_intensity: true,
        reasons: ["taper_keeps_intensity"],
      },
      outline: [{ start: "2027-04-12", kind: "taper", volume_factor: 0.4 }],
      history_weeks_used: 12,
    };

    vi.stubGlobal("fetch", async () => jsonResponse(200, taperFixture));
    client.setConfig({ fetch: globalThis.fetch });

    const { container, dialog } = renderSheetWithApiAdvance(
      (base) => ({
        ...base,
        weeklyAdvanceContext: {
          acwrStatus: "optimal",
          currentWeekStartIso: "2027-03-29",
          currentWeekKind: "build",
          currentWeekVolumeFactor: 1.05,
          consecutiveBuildWeeks: 2,
          upcomingOutline: [
            { start: "2027-04-05", kind: "taper", volume_factor: 0.6 },
            { start: "2027-04-12", kind: "taper", volume_factor: 0.4 },
          ],
          weeklyLoadAu: Array.from({ length: 12 }, () => 340),
        },
      }),
      "moderate_change",
    );

    fireEvent.click(within(dialog).getByRole("button", { name: "Avanzar semana" }));

    await waitFor(() => {
      expect(within(dialog).getByText("Puesta a punto · Mantiene intensidad")).toBeDefined();
    });

    const summary = within(dialog).getByTestId("weekly-advance-summary");
    expect(within(summary).getByText("Volumen 60 %")).toBeDefined();
    expect(within(summary).getByText("Intensidad mantenida")).toBeDefined();
    expect(within(dialog).getByText("Siguiente semana · Solo esquema")).toBeDefined();
    expect(within(dialog).getByText("Semana 2 · 12 – 18 abr")).toBeDefined();
    expect(
      within(dialog).getByRole("heading", { name: "Bloque 4 de 4 · Media maratón (21K)" }),
    ).toBeDefined();
    assertNoJargonOrEmojis(container);
  });

  it("ACWR spike: caps volume factor and renders acwr_spike reason chip", async () => {
    const captured: { body: PlanAdvanceRequest | null } = { body: null };
    const spikeFixture: ApiPlanAdvance = {
      next_week: {
        start: "2026-12-07",
        kind: "build",
        volume_factor: 0.8,
        keep_intensity: false,
        reasons: ["acwr_spike"],
      },
      outline: [
        { start: "2026-12-14", kind: "build", volume_factor: 1.1 },
        { start: "2026-12-21", kind: "deload", volume_factor: 0.7 },
        { start: "2026-12-28", kind: "build", volume_factor: 1.0 },
        { start: "2027-01-04", kind: "build", volume_factor: 1.05 },
      ],
      history_weeks_used: 8,
    };

    vi.stubGlobal("fetch", async (request: Request) => {
      captured.body = (await request.json()) as PlanAdvanceRequest;
      return jsonResponse(200, spikeFixture);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const { container, dialog } = renderSheetWithApiAdvance(
      (base) => ({
        ...base,
        weeklyAdvanceContext: {
          ...(base.weeklyAdvanceContext ?? {
            acwrStatus: "spike",
            currentWeekStartIso: "2026-11-30",
            currentWeekKind: "build",
            currentWeekVolumeFactor: 1.0,
            consecutiveBuildWeeks: 2,
            upcomingOutline: [
              { start: "2026-12-07", kind: "build", volume_factor: 1.05 },
              { start: "2026-12-14", kind: "build", volume_factor: 1.1 },
              { start: "2026-12-21", kind: "deload", volume_factor: 0.7 },
              { start: "2026-12-28", kind: "build", volume_factor: 1.0 },
            ],
            weeklyLoadAu: [230, 240, 250, 185, 260, 290, 330, 480],
          }),
          acwrStatus: "spike",
        },
      }),
      "fatigue_veto",
    );

    fireEvent.click(within(dialog).getByRole("button", { name: "Avanzar semana" }));

    await waitFor(() => {
      expect(within(dialog).getByText("ACWR en pico · Volumen reducido")).toBeDefined();
    });

    expect(captured.body?.acwr_status).toBe("spike");
    const summary = within(dialog).getByTestId("weekly-advance-summary");
    expect(within(summary).getByText("Volumen 80 %")).toBeDefined();
    expect(dialog.querySelector('[data-reason-code="acwr_spike"]')).not.toBeNull();
    assertNoJargonOrEmojis(container);
  });

  it("short history (3 weeks): stays at 100 % without inventing baseline and shows short_history chip", async () => {
    const captured: { body: PlanAdvanceRequest | null } = { body: null };
    const shortHistoryFixture: ApiPlanAdvance = {
      next_week: {
        start: "2026-12-07",
        kind: "build",
        volume_factor: 1.0,
        keep_intensity: false,
        reasons: ["short_history"],
      },
      outline: [
        { start: "2026-12-14", kind: "build", volume_factor: 1.1 },
        { start: "2026-12-21", kind: "deload", volume_factor: 0.7 },
        { start: "2026-12-28", kind: "build", volume_factor: 1.0 },
        { start: "2027-01-04", kind: "build", volume_factor: 1.05 },
      ],
      history_weeks_used: 3,
    };

    vi.stubGlobal("fetch", async (request: Request) => {
      captured.body = (await request.json()) as PlanAdvanceRequest;
      return jsonResponse(200, shortHistoryFixture);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const threeWeekHistory = [0, 0, 0, 0, 0, 0, 0, 0, 0, 250, 260, 270];
    const { container, dialog } = renderSheetWithApiAdvance((base) => ({
      ...base,
      weeklyAdvanceContext: {
        ...(base.weeklyAdvanceContext ?? {
          acwrStatus: "cold_start",
          currentWeekStartIso: "2026-11-30",
          currentWeekKind: "build",
          currentWeekVolumeFactor: 1.0,
          consecutiveBuildWeeks: 1,
          upcomingOutline: [
            { start: "2026-12-07", kind: "build", volume_factor: 1.05 },
            { start: "2026-12-14", kind: "build", volume_factor: 1.1 },
            { start: "2026-12-21", kind: "deload", volume_factor: 0.7 },
            { start: "2026-12-28", kind: "build", volume_factor: 1.0 },
          ],
          weeklyLoadAu: threeWeekHistory,
        }),
        acwrStatus: "cold_start",
        weeklyLoadAu: threeWeekHistory,
      },
    }));

    fireEvent.click(within(dialog).getByRole("button", { name: "Avanzar semana" }));

    await waitFor(() => {
      expect(within(dialog).getByText("Poco historial · Sin inventar línea base")).toBeDefined();
    });

    expect(captured.body?.weekly_load_au).toEqual(threeWeekHistory);
    const summary = within(dialog).getByTestId("weekly-advance-summary");
    expect(within(summary).getByText("Volumen 100 %")).toBeDefined();
    expect(within(summary).getByText(/Historial usado: 3 semanas/)).toBeDefined();
    assertNoJargonOrEmojis(container);
  });

  it("unfulfilled week (0 sessions done): does not raise load and renders unfulfilled_week chip", async () => {
    const captured: { body: PlanAdvanceRequest | null } = { body: null };
    const unfulfilledFixture: ApiPlanAdvance = {
      next_week: {
        start: "2026-12-07",
        kind: "build",
        volume_factor: 1.0,
        keep_intensity: false,
        reasons: ["unfulfilled_week"],
      },
      outline: [
        { start: "2026-12-14", kind: "build", volume_factor: 1.1 },
        { start: "2026-12-21", kind: "deload", volume_factor: 0.7 },
        { start: "2026-12-28", kind: "build", volume_factor: 1.0 },
        { start: "2027-01-04", kind: "build", volume_factor: 1.05 },
      ],
      history_weeks_used: 8,
    };

    vi.stubGlobal("fetch", async (request: Request) => {
      captured.body = (await request.json()) as PlanAdvanceRequest;
      return jsonResponse(200, unfulfilledFixture);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const { container, dialog } = renderSheetWithApiAdvance((base) => ({
      ...base,
      week1Days: base.week1Days.map((day) =>
        day.status === "completed" ? { ...day, status: "missed" } : day,
      ),
    }));

    fireEvent.click(within(dialog).getByRole("button", { name: "Avanzar semana" }));

    await waitFor(() => {
      expect(within(dialog).getByText("Semana sin cumplir · Sin subida de carga")).toBeDefined();
    });

    expect(captured.body?.finished.sessions_done).toBe(0);
    expect(captured.body?.finished.sessions_planned).toBe(5);
    const summary = within(dialog).getByTestId("weekly-advance-summary");
    expect(within(summary).getByText("Volumen 100 %")).toBeDefined();
    expect(within(summary).getByText(/Semana cerrada: 0\/5 sesiones/)).toBeDefined();
    assertNoJargonOrEmojis(container);
  });

  it("API error: shows honest Spanish error without fabricating an advance, and recovers via Reintentar", async () => {
    let attempts = 0;
    const recoveryFixture: ApiPlanAdvance = {
      next_week: {
        start: "2026-12-07",
        kind: "build",
        volume_factor: 1.05,
        keep_intensity: false,
        reasons: [],
      },
      outline: [
        { start: "2026-12-14", kind: "build", volume_factor: 1.1 },
        { start: "2026-12-21", kind: "deload", volume_factor: 0.7 },
        { start: "2026-12-28", kind: "build", volume_factor: 1.0 },
        { start: "2027-01-04", kind: "build", volume_factor: 1.05 },
      ],
      history_weeks_used: 8,
    };

    vi.stubGlobal("fetch", async () => {
      attempts += 1;
      if (attempts === 1) {
        return jsonResponse(503, { detail: "SERVICE_UNAVAILABLE" });
      }
      return jsonResponse(200, recoveryFixture);
    });
    client.setConfig({ fetch: globalThis.fetch });

    const { container, dialog } = renderSheetWithApiAdvance();
    fireEvent.click(within(dialog).getByRole("button", { name: "Avanzar semana" }));

    await waitFor(() => {
      expect(within(dialog).getByRole("alert")).toBeDefined();
    });

    const alert = within(dialog).getByRole("alert");
    expect(within(alert).getByText("No se pudo avanzar la semana")).toBeDefined();
    expect(within(alert).getByText(PLAN_ADVANCE_NETWORK_ERROR_MESSAGE)).toBeDefined();
    // Existing week remains untouched — no fabricated plan advance
    expect(within(dialog).getByText("30 nov – 6 dic")).toBeDefined();
    expect(within(dialog).queryByTestId("weekly-advance-summary")).toBeNull();

    // Retry succeeds
    fireEvent.click(within(alert).getByRole("button", { name: "Reintentar" }));
    await waitFor(() => {
      expect(within(dialog).getByTestId("weekly-advance-summary")).toBeDefined();
    });
    expect(attempts).toBe(2);
    expect(within(dialog).queryByRole("alert")).toBeNull();
    expect(within(dialog).getByText("Avance aplicado · 7 – 13 dic")).toBeDefined();
    assertNoJargonOrEmojis(container);
  });
});
