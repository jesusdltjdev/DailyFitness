import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Dashboard as ApiDashboard, client } from "../../api/client";
import {
  DEMO_DASHBOARD_FIXTURES,
  type DemoScenarioId,
  mapApiDashboardToView,
  SCENARIO_TO_DEMO_USER_ID,
} from "../data";
import { ShowcaseShell } from "../ShowcaseShell";
import { createScenarioProfile } from "../scenarios";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const DEMO_PROFILES = [
  ["Carlos", "hybrid_optimal"],
  ["Sofía", "fatigue_veto"],
  ["Marcos", "moderate_change"],
  ["Elena", "missed_session"],
] as const satisfies ReadonlyArray<readonly [string, DemoScenarioId]>;

function stubDashboards(overrides: Partial<Record<DemoScenarioId, ApiDashboard>> = {}) {
  const byUserId = new Map(
    (Object.keys(SCENARIO_TO_DEMO_USER_ID) as DemoScenarioId[]).map((scenarioId) => [
      SCENARIO_TO_DEMO_USER_ID[scenarioId] as string,
      overrides[scenarioId] ?? DEMO_DASHBOARD_FIXTURES[scenarioId],
    ]),
  );
  vi.stubGlobal("fetch", async (request: Request) => {
    const match = request.url.match(/\/api\/v1\/users\/([^/]+)\/dashboard$/);
    const fixture = match ? byUserId.get(match[1] ?? "") : undefined;
    return new Response(JSON.stringify(fixture ?? { detail: "NOT_FOUND" }), {
      status: fixture ? 200 : 404,
      headers: { "content-type": "application/json" },
    });
  });
  client.setConfig({ fetch: globalThis.fetch });
}

async function readResumenChips(phone: HTMLElement) {
  const sleepCard = await within(phone).findByRole("button", { name: /^Sueño\s*\d+ h/ });
  const hrvCard = within(phone).getByRole("button", { name: /^VHR\s*\d+/ });
  const [sleepLabel, efficiencyLabel] = [...sleepCard.querySelectorAll("p, span")]
    .map((node) => node.textContent?.trim() ?? "")
    .filter((text) => /\d+ h \d+ m|Eficiencia \d+ %/.test(text));
  const hrvMs = hrvCard.querySelector("p")?.firstChild?.textContent?.trim();
  return { sleepLabel, efficiencyLabel, hrvMs };
}

function goToSlide(phone: HTMLElement, slideNumber: number) {
  const progress = within(phone).getByRole("progressbar");
  while (Number(progress.getAttribute("aria-valuenow")) < slideNumber) {
    fireEvent.click(within(phone).getByRole("button", { name: "Siguiente" }));
  }
}

async function expectBriefingMatchesResumen(scenarioId: DemoScenarioId) {
  render(<ShowcaseShell initialScenarioId={scenarioId} />);
  const phone = screen.getByTestId("phone-frame");
  const chips = await readResumenChips(phone);
  expect(chips.sleepLabel).toMatch(/^\d+ h \d+ m$/);
  expect(chips.efficiencyLabel).toMatch(/^Eficiencia \d+ %$/);
  expect(chips.hrvMs).toMatch(/^\d+$/);

  fireEvent.click(within(phone).getByRole("button", { name: "Briefing de hoy" }));
  goToSlide(phone, 2);
  expect(within(phone).getByRole("heading", { name: "Sueño de anoche" })).toBeDefined();
  expect(within(phone).getByText(`Registrado: ${chips.sleepLabel}`)).toBeDefined();
  expect(within(phone).getByText(new RegExp(`· ${chips.efficiencyLabel}$`))).toBeDefined();

  goToSlide(phone, 3);
  expect(within(phone).getByRole("heading", { name: "Variabilidad cardíaca (VHR)" })).toBeDefined();
  expect(within(phone).getByText(chips.hrvMs ?? "")).toBeDefined();
  return chips;
}

describe("Briefing and Resumen show the same figures for the day (single source of truth)", () => {
  it.each(DEMO_PROFILES)(
    "%s: the briefing sleep, efficiency and HRV equal the Resumen chips",
    async (_name, scenarioId) => {
      stubDashboards();
      const chips = await expectBriefingMatchesResumen(scenarioId);
      const vm = mapApiDashboardToView(DEMO_DASHBOARD_FIXTURES[scenarioId], scenarioId);
      expect(chips.sleepLabel).toBe(vm.sleep.durationLabel.value);
      expect(chips.efficiencyLabel).toBe(vm.sleep.efficiencyLabel.value);
      expect(chips.hrvMs).toBe(String(vm.hrv.todayMs.value));
    },
  );

  it("follows the connected API values even when they differ from the bundled snapshot", async () => {
    const snapshot = structuredClone(DEMO_DASHBOARD_FIXTURES.hybrid_optimal);
    const today = snapshot.days.find((day) => day.date === snapshot.as_of);
    if (!today) throw new Error("snapshot has no as_of day");
    today.sleep_hours = 6.5;
    today.sleep_efficiency_pct = 83;
    today.hrv_ms = 57;
    stubDashboards({ hybrid_optimal: snapshot });

    const chips = await expectBriefingMatchesResumen("hybrid_optimal");
    expect(chips).toEqual({
      sleepLabel: "6 h 30 m",
      efficiencyLabel: "Eficiencia 83 %",
      hrvMs: "57",
    });
  });

  it.each(DEMO_PROFILES)(
    "%s: the offline scenario snapshot equals the API snapshot (sleep, HRV, RHR, ACWR, kcal, Estado físico)",
    (_name, scenarioId) => {
      const profile = createScenarioProfile(scenarioId);
      const vm = mapApiDashboardToView(DEMO_DASHBOARD_FIXTURES[scenarioId], scenarioId);
      const basal = vm.hrv.basalRangeMs.value;

      expect(profile.health.sleepDurationLabel).toBe(vm.sleep.durationLabel.value);
      expect(profile.health.sleepEfficiencyPct).toBe(vm.sleep.efficiencyPct.value);
      expect(profile.health.hrvMs).toBe(vm.hrv.todayMs.value);
      expect(profile.health.hrvStatusLabel).toBe(vm.hrv.statusLabel.value);
      expect(profile.health.hrvRangeLabel).toBe(`Rango ${basal?.[0]}–${basal?.[1]} ms`);
      expect(profile.health.restingHrBpm).toBe(vm.restingHr.todayBpm.value);
      expect(profile.health.acwrLabel).toBe(vm.load.acwrLabel.value);
      expect(profile.fitness.total).toBe(vm.fitness.total.value);
      expect(profile.fitness.statusLabel).toBe(vm.fitness.statusLabel.value);
      expect(profile.fitness.rest).toBe(vm.fitness.rest.value);
      expect(profile.fitness.activity).toBe(vm.fitness.activity.value);
      expect(profile.fitness.nutrition).toBe(vm.fitness.nutrition.value);
      expect(profile.nutrition.kcalTarget).toBe(vm.nutrition.plannedKcal.value);
      expect(profile.nutrition.kcalRest).toBe(vm.nutrition.restKcal.value);
      expect(profile.nutrition.proteinG).toBe(vm.nutrition.targetProteinG.value);
      expect(profile.nutrition.carbsG).toBe(vm.nutrition.targetCarbsG.value);
      expect(profile.nutrition.fatG).toBe(vm.nutrition.targetFatG.value);
    },
  );
});
