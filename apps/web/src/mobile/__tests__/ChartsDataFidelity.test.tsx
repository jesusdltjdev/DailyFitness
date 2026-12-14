import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Dashboard as ApiDashboard } from "../../api/client";
import {
  DEMO_DASHBOARD_FIXTURES,
  type DemoScenarioId,
  lastNDays,
  mapApiDashboardToView,
  mockDataSource,
  type PhoneDataSource,
} from "../data";
import { ShowcaseShell } from "../ShowcaseShell";

afterEach(() => {
  cleanup();
});

const TWO_PROFILES: readonly DemoScenarioId[] = ["hybrid_optimal", "fatigue_veto"];
const ALL_FOUR_PROFILES: readonly DemoScenarioId[] = [
  "hybrid_optimal",
  "fatigue_veto",
  "moderate_change",
  "missed_session",
];

function createCustomDashboardSource(
  scenarioId: DemoScenarioId,
  payload: ApiDashboard,
): PhoneDataSource {
  return {
    ...mockDataSource,
    async getDashboard(reqScenarioId) {
      if (reqScenarioId === scenarioId) {
        return mapApiDashboardToView(payload, reqScenarioId);
      }
      return mockDataSource.getDashboard(reqScenarioId);
    },
  };
}

function mustGetElement(elements: readonly HTMLElement[], idx: number): HTMLElement {
  const el = elements[idx];
  if (!el) {
    throw new Error(`Expected element at index ${idx}, found length ${elements.length}`);
  }
  return el;
}

describe("Charts data fidelity & rolling last-7-days axis (G9c)", () => {
  it.each(TWO_PROFILES)(
    "WeeklyConsistencyCard (%s): matches payload workouts day-by-day on lastNDays(as_of, 7) with today rightmost",
    async (scenarioId) => {
      const payload = DEMO_DASHBOARD_FIXTURES[scenarioId];
      const expectedSlots = lastNDays(payload.as_of, 7);
      const workoutDates = new Set(payload.workouts.map((w) => w.date));

      render(<ShowcaseShell initialScenarioId={scenarioId} dataSource={mockDataSource} />);
      const phone = screen.getByTestId("phone-frame");
      const card = await within(phone).findByTestId("weekly-consistency-card");
      const dayCells = within(card).getAllByTestId("consistency-day");

      expect(dayCells).toHaveLength(7);
      expectedSlots.forEach((slot, idx) => {
        const cell = mustGetElement(dayCells, idx);
        expect(cell.dataset.isoDate).toBe(slot.isoDate);
        const expectedStatus = workoutDates.has(slot.isoDate)
          ? "completed"
          : slot.isToday
            ? "today"
            : "rest";
        expect(cell.dataset.status).toBe(expectedStatus);
        if (slot.isToday) {
          expect(cell.dataset.today).toBe("true");
          expect(cell.querySelector("[aria-current='date']")?.textContent).toBe(slot.weekdayKey);
          expect(cell.textContent).toContain("Hoy");
        } else {
          expect(cell.dataset.today).toBeUndefined();
          expect(cell.textContent).toBe(slot.weekdayKey);
        }
      });
    },
  );

  it.each(TWO_PROFILES)(
    "SleepSevenDayChart (%s): rendered bars match dashboard.days sleep_hours day-by-day on SaludTab and SleepDetailView",
    async (scenarioId) => {
      const payload = DEMO_DASHBOARD_FIXTURES[scenarioId];
      const expectedSlots = lastNDays(payload.as_of, 7);
      const byDate = new Map(payload.days.map((d) => [d.date, d]));

      render(<ShowcaseShell initialScenarioId={scenarioId} dataSource={mockDataSource} />);
      const phone = screen.getByTestId("phone-frame");
      await within(phone).findByTestId("fitness-score-value");
      fireEvent.click(within(phone).getByRole("tab", { name: "Salud" }));

      const sleepChart = await within(phone).findByTestId("sleep-seven-day-chart");
      const bars = within(sleepChart).getAllByTestId("sleep-bar");
      const axisDays = within(sleepChart).getAllByTestId("sleep-axis-day");

      expect(bars).toHaveLength(7);
      expect(axisDays).toHaveLength(7);

      expectedSlots.forEach((slot, idx) => {
        const bar = mustGetElement(bars, idx);
        const axis = mustGetElement(axisDays, idx);
        const apiHours = byDate.get(slot.isoDate)?.sleep_hours ?? null;

        expect(bar.dataset.isoDate).toBe(slot.isoDate);
        expect(axis.dataset.isoDate).toBe(slot.isoDate);
        expect(bar.dataset.hours).toBe(apiHours != null ? String(apiHours) : "");
        if (slot.isToday) {
          expect(bar.dataset.today).toBe("true");
          expect(axis.querySelector("[aria-current='date']")?.textContent).toBe(slot.weekdayKey);
          expect(axis.textContent).toContain("Hoy");
        }
      });

      // Open SleepDetailView and confirm explicit illustrative labels for non-API cards
      fireEvent.click(within(phone).getByRole("button", { name: /Sueño · 7 días/i }));
      const detail = within(phone).getByTestId("sleep-detail-view");
      expect(within(detail).getAllByText(/ilustrativo|ilustr\./i).length).toBeGreaterThanOrEqual(4);
      const detailBars = within(detail).getAllByTestId("sleep-bar");
      expect(detailBars.map((b) => b.dataset.hours)).toEqual(bars.map((b) => b.dataset.hours));
    },
  );

  it.each(ALL_FOUR_PROFILES)(
    "HRV alignment regression (%s): points, today marker, and weekday columns align 1:1 with dashboard.days (including Sofía)",
    async (scenarioId) => {
      const payload = DEMO_DASHBOARD_FIXTURES[scenarioId];
      const expected7 = lastNDays(payload.as_of, 7);
      const expected30 = lastNDays(payload.as_of, 30);
      const byDate = new Map(payload.days.map((d) => [d.date, d]));

      render(<ShowcaseShell initialScenarioId={scenarioId} dataSource={mockDataSource} />);
      const phone = screen.getByTestId("phone-frame");
      await within(phone).findByTestId("fitness-score-value");
      fireEvent.click(within(phone).getByRole("tab", { name: "Salud" }));

      // 7D chart on SaludTab
      const chart = await within(phone).findByTestId("hrv-range-chart");
      const points = within(chart).getAllByTestId("hrv-point");
      const axisDays = within(chart).getAllByTestId("hrv-axis-day");

      expect(points).toHaveLength(7);
      expect(axisDays).toHaveLength(7);

      expected7.forEach((slot, idx) => {
        const pt = mustGetElement(points, idx);
        const axis = mustGetElement(axisDays, idx);
        const apiHrv = byDate.get(slot.isoDate)?.hrv_ms ?? null;
        const expectedValue = apiHrv != null ? String(Math.round(apiHrv)) : "";

        expect(pt.dataset.isoDate).toBe(slot.isoDate);
        expect(axis.dataset.isoDate).toBe(slot.isoDate);
        expect(pt.dataset.valueMs).toBe(expectedValue);

        if (slot.isToday) {
          expect(idx).toBe(6);
          expect(pt.dataset.today).toBe("true");
          expect(within(pt).getByTestId("hrv-today-marker")).toBeDefined();
          expect(axis.querySelector("[aria-current='date']")?.textContent).toBe(slot.weekdayKey);
          expect(axis.textContent).toContain("Hoy");
        } else {
          expect(pt.dataset.today).toBeUndefined();
          expect(within(pt).queryByTestId("hrv-today-marker")).toBeNull();
          expect(axis.textContent).toBe(slot.weekdayKey);
        }
      });

      // Sofía-specific verification: suppressed out-of-range days and today = 32 ms
      if (scenarioId === "fatigue_veto") {
        expect(points.map((p) => p.dataset.valueMs)).toEqual([
          "48",
          "50",
          "45",
          "38",
          "40",
          "35",
          "32",
        ]);
        expect(points.map((p) => p.dataset.outOfRange)).toEqual([
          "false",
          "false",
          "false",
          "true",
          "true",
          "true",
          "true",
        ]);
      }

      // Open HrvDetailView and verify 30D uses real lastNDays(as_of, 30) with exact API values on exact dates
      fireEvent.click(within(phone).getByRole("button", { name: /Variabilidad \(VHR\)/i }));
      const hrvDetail = within(phone).getByTestId("hrv-detail-view");
      fireEvent.click(within(hrvDetail).getByRole("tab", { name: "30D" }));

      const detailChart = within(hrvDetail).getByTestId("hrv-range-chart");
      const points30 = within(detailChart).getAllByTestId("hrv-point");
      expect(points30).toHaveLength(30);
      expect(within(detailChart).getByTestId("hrv-axis-start").dataset.isoDate).toBe(
        expected30[0]?.isoDate,
      );
      expect(within(detailChart).getByTestId("hrv-axis-end").dataset.isoDate).toBe(payload.as_of);

      expected30.forEach((slot, idx) => {
        const pt = mustGetElement(points30, idx);
        const apiHrv = byDate.get(slot.isoDate)?.hrv_ms ?? null;
        expect(pt.dataset.isoDate).toBe(slot.isoDate);
        expect(pt.dataset.valueMs).toBe(apiHrv != null ? String(Math.round(apiHrv)) : "");
      });
    },
  );

  it("HRV alignment regression: keeps all 7 columns aligned even when a mid-week HRV night is null", async () => {
    const sofiaWithGap = structuredClone(DEMO_DASHBOARD_FIXTURES.fatigue_veto);
    const gapDay = sofiaWithGap.days.find((d) => d.date === "2026-12-02");
    if (gapDay) gapDay.hrv_ms = null;

    render(
      <ShowcaseShell
        initialScenarioId="fatigue_veto"
        dataSource={createCustomDashboardSource("fatigue_veto", sofiaWithGap)}
      />,
    );
    const phone = screen.getByTestId("phone-frame");
    await within(phone).findByTestId("fitness-score-value");
    fireEvent.click(within(phone).getByRole("tab", { name: "Salud" }));

    const chart = await within(phone).findByTestId("hrv-range-chart");
    const points = within(chart).getAllByTestId("hrv-point");
    const axisDays = within(chart).getAllByTestId("hrv-axis-day");

    expect(points).toHaveLength(7);
    expect(axisDays).toHaveLength(7);
    expect(points[3]?.dataset.isoDate).toBe("2026-12-02");
    expect(points[3]?.dataset.valueMs).toBe("");
    expect(points[6]?.dataset.isoDate).toBe("2026-12-05");
    expect(points[6]?.dataset.valueMs).toBe("32");
    expect(points[6]?.dataset.today).toBe("true");
    expect(axisDays[6]?.dataset.isoDate).toBe("2026-12-05");
  });

  it.each(TWO_PROFILES)(
    "DailyLoadSparkline (%s): rendered points match dashboard.days training_load_au day-by-day",
    async (scenarioId) => {
      const payload = DEMO_DASHBOARD_FIXTURES[scenarioId];
      const expected7 = lastNDays(payload.as_of, 7);
      const byDate = new Map(payload.days.map((d) => [d.date, d]));

      render(<ShowcaseShell initialScenarioId={scenarioId} dataSource={mockDataSource} />);
      const phone = screen.getByTestId("phone-frame");
      await within(phone).findByTestId("fitness-score-value");
      fireEvent.click(within(phone).getByRole("tab", { name: "Salud" }));

      const loadChart = await within(phone).findByTestId("daily-load-chart");
      const points = within(loadChart).getAllByTestId("daily-load-point");
      const axisDays = within(loadChart).getAllByTestId("daily-load-axis-day");

      expect(points).toHaveLength(7);
      expected7.forEach((slot, idx) => {
        const pt = mustGetElement(points, idx);
        const axis = mustGetElement(axisDays, idx);
        const apiLoad = byDate.get(slot.isoDate)?.training_load_au;
        expect(pt.dataset.isoDate).toBe(slot.isoDate);
        expect(axis.dataset.isoDate).toBe(slot.isoDate);
        expect(pt.dataset.valueAu).toBe(apiLoad != null ? String(Math.round(apiLoad)) : "");
        if (slot.isToday) {
          expect(pt.dataset.today).toBe("true");
          expect(axis.querySelector("[aria-current='date']")?.textContent).toBe(slot.weekdayKey);
        }
      });
    },
  );

  it.each(TWO_PROFILES)(
    "RestingHrDetailView (%s): rendered 7D and 30D points match dashboard.days hr_rest_bpm day-by-day",
    async (scenarioId) => {
      const payload = DEMO_DASHBOARD_FIXTURES[scenarioId];
      const expected7 = lastNDays(payload.as_of, 7);
      const expected30 = lastNDays(payload.as_of, 30);
      const byDate = new Map(payload.days.map((d) => [d.date, d]));

      render(<ShowcaseShell initialScenarioId={scenarioId} dataSource={mockDataSource} />);
      const phone = screen.getByTestId("phone-frame");
      await within(phone).findByTestId("fitness-score-value");
      fireEvent.click(within(phone).getByRole("tab", { name: "Salud" }));
      fireEvent.click(within(phone).getByRole("button", { name: /FC en reposo/i }));

      const detail = within(phone).getByTestId("resting-hr-detail-view");
      const points7 = within(detail).getAllByTestId("rhr-point");
      expect(points7).toHaveLength(7);
      expected7.forEach((slot, idx) => {
        const pt = mustGetElement(points7, idx);
        const apiBpm = byDate.get(slot.isoDate)?.hr_rest_bpm ?? null;
        expect(pt.dataset.isoDate).toBe(slot.isoDate);
        expect(pt.dataset.valueBpm).toBe(apiBpm != null ? String(Math.round(apiBpm)) : "");
      });

      fireEvent.click(within(detail).getByRole("tab", { name: "30D" }));
      const points30 = within(detail).getAllByTestId("rhr-point");
      expect(points30).toHaveLength(30);
      expected30.forEach((slot, idx) => {
        const pt = mustGetElement(points30, idx);
        const apiBpm = byDate.get(slot.isoDate)?.hr_rest_bpm ?? null;
        expect(pt.dataset.isoDate).toBe(slot.isoDate);
        expect(pt.dataset.valueBpm).toBe(apiBpm != null ? String(Math.round(apiBpm)) : "");
      });
    },
  );

  it.each(["hybrid_optimal", "moderate_change"] as const)(
    "NutricionTab Balance calórico (%s): matches nutrition.week_balance day-by-day on lastNDays(as_of, 7) with today rightmost",
    async (scenarioId) => {
      const payload = DEMO_DASHBOARD_FIXTURES[scenarioId];
      const expected7 = lastNDays(payload.as_of, 7);
      const balanceByDate = new Map(
        payload.nutrition.week_balance.map((b) => [b.date, Math.round(b.balance_kcal)]),
      );

      render(<ShowcaseShell initialScenarioId={scenarioId} dataSource={mockDataSource} />);
      const phone = screen.getByTestId("phone-frame");
      await within(phone).findByTestId("fitness-score-value");
      fireEvent.click(within(phone).getByRole("tab", { name: "Nutrición" }));

      const balanceChart = await within(phone).findByTestId("nutrition-balance-chart");
      const bars = within(balanceChart).getAllByTestId("balance-bar");
      const axisDays = within(balanceChart).getAllByTestId("balance-axis-day");

      expect(bars).toHaveLength(7);
      expect(axisDays).toHaveLength(7);

      expected7.forEach((slot, idx) => {
        const bar = mustGetElement(bars, idx);
        const axis = mustGetElement(axisDays, idx);
        const expectedBalance = balanceByDate.get(slot.isoDate);

        expect(bar.dataset.isoDate).toBe(slot.isoDate);
        expect(axis.dataset.isoDate).toBe(slot.isoDate);
        expect(bar.dataset.balanceKcal).toBe(
          expectedBalance != null ? String(expectedBalance) : "",
        );
        if (slot.isToday) {
          expect(idx).toBe(6);
          expect(bar.dataset.today).toBe("true");
          expect(axis.querySelector("[aria-current='date']")?.textContent).toBe(slot.weekdayKey);
          expect(axis.textContent).toContain("Hoy");
        }
      });

      // Illustrative weight card is explicitly labeled and uses real lastNDays ending today
      const weightCard = within(phone).getByTestId("nutrition-weight-card");
      expect(within(weightCard).getByText("Ilustrativo")).toBeDefined();
      const weightAxis = within(weightCard).getAllByTestId("nutrition-weight-axis-day");
      expect(weightAxis.map((el) => el.dataset.isoDate)).toEqual(expected7.map((s) => s.isoDate));
    },
  );

  it("WeightDetailView: explicitly marks illustrative series and derives 30D/90D/Etapa axes from lastNDays(as_of, n)", async () => {
    const payload = DEMO_DASHBOARD_FIXTURES.hybrid_optimal;
    render(<ShowcaseShell initialScenarioId="hybrid_optimal" dataSource={mockDataSource} />);
    const phone = screen.getByTestId("phone-frame");
    await within(phone).findByTestId("fitness-score-value");
    fireEvent.click(within(phone).getByRole("tab", { name: "Salud" }));
    fireEvent.click(within(phone).getByRole("button", { name: /Peso y composición/i }));

    const detail = within(phone).getByTestId("weight-detail-view");
    expect(within(detail).getByTestId("weight-illustrative-notice")).toBeDefined();
    expect(within(detail).getByTestId("weight-axis-start").dataset.isoDate).toBe(
      lastNDays(payload.as_of, 30)[0]?.isoDate,
    );
    expect(within(detail).getByTestId("weight-axis-end").dataset.isoDate).toBe(payload.as_of);

    fireEvent.click(within(detail).getByRole("tab", { name: "90D" }));
    expect(within(detail).getByTestId("weight-axis-start").dataset.isoDate).toBe(
      lastNDays(payload.as_of, 90)[0]?.isoDate,
    );
    expect(within(detail).getByTestId("weight-axis-end").dataset.isoDate).toBe(payload.as_of);
  });
});
