import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { client } from "../../api/client";
import {
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  DEMO_DASHBOARD_FIXTURES,
  type DemoScenarioId,
  SCENARIO_TO_DEMO_USER_ID,
} from "../data";
import { ShowcaseShell } from "../ShowcaseShell";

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

function stubDashboardFetch(options?: {
  failFirstN?: number;
  status?: number;
  networkThrow?: boolean;
}) {
  let calls = 0;
  const requestedUrls: string[] = [];
  const byUserId = new Map(
    (Object.keys(SCENARIO_TO_DEMO_USER_ID) as DemoScenarioId[]).map((scenarioId) => [
      SCENARIO_TO_DEMO_USER_ID[scenarioId],
      DEMO_DASHBOARD_FIXTURES[scenarioId],
    ]),
  );

  vi.stubGlobal("fetch", async (request: Request) => {
    requestedUrls.push(request.url);
    const match = request.url.match(/\/api\/v1\/users\/([^/]+)\/dashboard$/);
    if (!match) {
      return jsonResponse(404, { detail: "NOT_FOUND" });
    }
    calls += 1;
    if (options?.failFirstN && calls <= options.failFirstN) {
      if (options.networkThrow) {
        throw new TypeError("Failed to fetch");
      }
      return jsonResponse(options.status ?? 503, { detail: "SERVICE_UNAVAILABLE" });
    }
    const userId = match[1] as (typeof SCENARIO_TO_DEMO_USER_ID)[DemoScenarioId];
    const fixture = byUserId.get(userId);
    return fixture ? jsonResponse(200, fixture) : jsonResponse(404, { detail: "NOT_FOUND" });
  });
  client.setConfig({ fetch: globalThis.fetch });

  return {
    getCalls: () => calls,
    requestedUrls,
  };
}

describe("Demo tabs live API reads (GET /api/v1/users/{id}/dashboard)", () => {
  it("Resumen tab: loads real API numbers for all 4 demo scenarios and never writes to storage", async () => {
    const tracker = stubDashboardFetch();
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    const { container } = render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
    const phone = screen.getByTestId("phone-frame");
    const selector = screen.getByLabelText("Selector de escenarios demo");

    // 1. demo-optimo
    expect(await within(phone).findByTestId("fitness-score-value")).toBeDefined();
    expect(within(phone).getByTestId("fitness-score-value").textContent).toBe("88");
    const optimoRing = within(phone).getByTestId("fitness-score-ring");
    expect(optimoRing.textContent?.trim()).toBe("88");
    expect(optimoRing.getAttribute("aria-label")).toBe("Estado físico: 88 sobre 100, Óptimo");
    expect(within(phone).getByTestId("fitness-status-badge").textContent).toBe("Óptimo");
    expect(within(phone).getByText("Sábado, 5 de diciembre de 2026")).toBeDefined();
    expect(within(phone).getByText("7 h 52 m")).toBeDefined();
    expect(within(phone).getByText("Eficiencia 91%")).toBeDefined();
    expect(within(phone).getByText("62")).toBeDefined();
    expect(within(phone).getByText("Banco semanal: +140 kcal")).toBeDefined();
    expect(within(phone).getByText("Carga +264")).toBeDefined();
    expect(tracker.requestedUrls.at(-1)).toMatch(/\/api\/v1\/users\/demo-optimo\/dashboard$/);

    // 2. demo-fatiga
    fireEvent.click(within(selector).getByRole("button", { name: /Sofía · Veto de seguridad/i }));
    await waitFor(() => {
      expect(within(phone).getByTestId("fitness-score-value").textContent).toBe("45");
    });
    const fatigaRing = within(phone).getByTestId("fitness-score-ring");
    expect(fatigaRing.textContent?.trim()).toBe("45");
    expect(fatigaRing.getAttribute("aria-label")).toBe(
      "Estado físico: 45 sobre 100, Fatiga crítica",
    );
    expect(within(phone).getByTestId("fitness-status-badge").textContent).toBe("Fatiga crítica");
    expect(within(phone).getByText("4 h 28 m")).toBeDefined();
    expect(within(phone).getByText("32")).toBeDefined();
    expect(within(phone).getByText("Crítica")).toBeDefined();
    expect(tracker.requestedUrls.at(-1)).toMatch(/\/api\/v1\/users\/demo-fatiga\/dashboard$/);

    // 3. demo-doble
    fireEvent.click(within(selector).getByRole("button", { name: /Marcos · Cambio moderado/i }));
    await waitFor(() => {
      expect(within(phone).getByTestId("fitness-score-value").textContent).toBe("82");
    });
    expect(within(phone).getByText("7 h 11 m")).toBeDefined();
    expect(within(phone).getByText("83")).toBeDefined();
    expect(tracker.requestedUrls.at(-1)).toMatch(/\/api\/v1\/users\/demo-doble\/dashboard$/);

    // 4. demo-inicio
    fireEvent.click(within(selector).getByRole("button", { name: /Elena · Sesión no realizada/i }));
    await waitFor(() => {
      expect(within(phone).getByText("7 h 20 m")).toBeDefined();
    });
    expect(within(phone).getByText("56")).toBeDefined();
    expect(tracker.requestedUrls.at(-1)).toMatch(/\/api\/v1\/users\/demo-inicio\/dashboard$/);

    expect(setItemSpy).not.toHaveBeenCalled();
    expect(EMOJI_PATTERN.test(container.textContent ?? "")).toBe(false);
    setItemSpy.mockRestore();
  });

  it("Resumen tab: shows honest Spanish error card without stale mock numbers on 503 and recovers on Reintentar", async () => {
    const tracker = stubDashboardFetch({ failFirstN: 1, status: 503 });
    render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
    const phone = screen.getByTestId("phone-frame");

    const errorCard = await within(phone).findByTestId("dashboard-error-card");
    expect(errorCard.getAttribute("role")).toBe("alert");
    expect(within(errorCard).getByText(DASHBOARD_NETWORK_ERROR_MESSAGE)).toBeDefined();
    // Never renders stale mock numbers when API fails
    expect(within(phone).queryByText("Estado físico")).toBeNull();
    expect(within(phone).queryByText("7 h 48 m")).toBeNull();
    expect(within(phone).queryByTestId("fitness-score-value")).toBeNull();

    fireEvent.click(within(errorCard).getByRole("button", { name: "Reintentar" }));

    expect(await within(phone).findByTestId("fitness-score-value")).toBeDefined();
    expect(within(phone).getByTestId("fitness-score-value").textContent).toBe("88");
    expect(within(phone).queryByTestId("dashboard-error-card")).toBeNull();
    expect(tracker.getCalls()).toBe(2);
  });

  it("Salud tab & detail views: load API values from fixture, show error + Reintentar on failure, and recover", async () => {
    const tracker = stubDashboardFetch({ failFirstN: 1, networkThrow: true });
    render(<ShowcaseShell initialScenarioId="fatigue_veto" />);
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    fireEvent.click(within(tablist).getByRole("tab", { name: "Salud" }));
    const errorCard = await within(phone).findByTestId("dashboard-error-card");
    expect(within(errorCard).getByText(DASHBOARD_NETWORK_ERROR_MESSAGE)).toBeDefined();
    expect(within(phone).queryByText("4 h 45 m")).toBeNull();
    expect(within(phone).queryByText("Carga y ACWR")).toBeNull();

    fireEvent.click(within(errorCard).getByRole("button", { name: "Reintentar" }));

    expect(await within(phone).findByText("4 h 28 m")).toBeDefined();
    expect(within(phone).getByText("Eficiencia 67%")).toBeDefined();
    expect(within(phone).getByText("32")).toBeDefined();
    expect(within(phone).getAllByText("Basal 46–55 ms").length).toBeGreaterThanOrEqual(1);
    expect(within(phone).getByText("1,56 · Pico de carga")).toBeDefined();
    expect(within(phone).getByText("Elevada (+9 lpm)")).toBeDefined();
    expect(tracker.getCalls()).toBe(2);

    // Detail views reflect the same real API numbers
    fireEvent.click(within(phone).getByRole("button", { name: /Variabilidad \(VHR\)/i }));
    const hrvDetail = within(phone).getByTestId("hrv-detail-view");
    expect(within(hrvDetail).getByText(/Basal personal: 46–55 ms/)).toBeDefined();
    expect(within(hrvDetail).getByText("Pico 14 días")).toBeDefined();
    fireEvent.click(within(hrvDetail).getByRole("button", { name: "Volver a Salud" }));

    fireEvent.click(within(phone).getByRole("button", { name: /FC en reposo/i }));
    const rhrDetail = within(phone).getByTestId("resting-hr-detail-view");
    expect(within(rhrDetail).getByText("Elevada (+9 lpm)")).toBeDefined();
    expect(within(rhrDetail).getByText(/Rango 14 días: 55–66 lpm/)).toBeDefined();
  });

  it("Nutrición tab & Fueling detail: load API budget, fueling ranges & week balance, show error + Reintentar on failure, and recover", async () => {
    const tracker = stubDashboardFetch({ failFirstN: 1, status: 500 });
    render(<ShowcaseShell initialScenarioId="moderate_change" />);
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    fireEvent.click(within(tablist).getByRole("tab", { name: "Nutrición" }));
    const errorCard = await within(phone).findByTestId("dashboard-error-card");
    expect(within(errorCard).getByText(DASHBOARD_NETWORK_ERROR_MESSAGE)).toBeDefined();
    expect(within(phone).queryByText("Presupuesto de hoy")).toBeNull();
    expect(within(phone).queryByText(/2\.?420 kcal/)).toBeNull();

    fireEvent.click(within(errorCard).getByRole("button", { name: "Reintentar" }));

    expect(await within(phone).findByText("Presupuesto de hoy")).toBeDefined();
    expect(within(phone).getByText(/2\.?847 kcal/)).toBeDefined();
    expect(within(phone).getByText(/Base 2\.?097/)).toBeDefined();
    expect(within(phone).getByText("68–136 g CH")).toBeDefined();
    expect(within(phone).getByText("27 g P + 68–81 g CH")).toBeDefined();
    expect(within(phone).getByText("Banco +190 kcal")).toBeDefined();
    expect(phone.querySelector("[aria-current=date]")?.textContent).toBe("S");
    expect(tracker.getCalls()).toBe(2);

    // Fueling detail reads intra-workout CHO from demo-doble API response
    fireEvent.click(within(phone).getByRole("button", { name: /Combustible de entreno/i }));
    const fueling = within(phone).getByTestId("fueling-detail-view");
    expect(within(fueling).getByText("68–136 g CH")).toBeDefined();
    expect(within(fueling).getByText("30–60 g CH/h + agua")).toBeDefined();
    expect(within(fueling).getByText("27 g")).toBeDefined();
    expect(within(fueling).getByText("68–81 g")).toBeDefined();
  });
});
