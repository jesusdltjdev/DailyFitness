import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Dashboard as ApiDashboard, client } from "../../api/client";
import {
  createApiDataSource,
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  DEMO_DASHBOARD_FIXTURES,
} from "../data";
import { mapApiDashboardToView } from "../data/dashboardMapper";
import { ShowcaseShell } from "../ShowcaseShell";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The hybrid_optimal dashboard as a newer API could send it: three values this build lacks. */
function dashboardWithUnknownValues(): ApiDashboard {
  const fixture = structuredClone(DEMO_DASHBOARD_FIXTURES.hybrid_optimal);
  const workouts = fixture.workouts.map((workout, index, all) =>
    index === all.length - 1 ? { ...workout, discipline: "rowing" } : workout,
  );
  return {
    ...fixture,
    hrv: { ...fixture.hrv, hrv_status: "new_hrv_status" },
    load: { ...fixture.load, acwr_status: "new_acwr_status" },
    workouts,
  } as unknown as ApiDashboard;
}

describe("a value the web does not know never fails the whole dashboard", () => {
  it("maps unknown hrv_status, acwr_status and discipline to a neutral «Sin clasificar»", () => {
    const view = mapApiDashboardToView(dashboardWithUnknownValues(), "hybrid_optimal");
    expect(view.hrv.statusLabel.value).toBe("Sin clasificar");
    expect(view.hrv.tone.value).toBe("neutral");
    expect(view.load.tone.value).toBe("neutral");
    expect(view.load.acwrLabel.value).toMatch(/Sin clasificar$/);
    expect(view.consistency.latestActivity.value?.title).toBe("Sin clasificar");
  });

  it("still renders the Resumen tab from the API", async () => {
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(JSON.stringify(dashboardWithUnknownValues()), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    client.setConfig({ fetch: globalThis.fetch });

    render(<ShowcaseShell dataSource={createApiDataSource()} />);
    const phone = screen.getByTestId("phone-frame");

    expect((await within(phone).findAllByText("Sin clasificar")).length).toBeGreaterThan(0);
    expect(within(phone).queryByText(DASHBOARD_NETWORK_ERROR_MESSAGE)).toBeNull();
  });
});
