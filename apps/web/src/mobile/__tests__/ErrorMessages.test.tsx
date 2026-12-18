import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { client } from "../../api/client";
import {
  createApiDataSource,
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  DashboardApiError,
  DEMO_DASHBOARD_FIXTURES,
  mockDataSource,
  type PhoneDataSource,
} from "../data";
import { ShowcaseShell } from "../ShowcaseShell";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const JS_INTERNALS = /Cannot read properties|undefined|RangeError|TypeError|Invalid ISO/;

describe("error copy shown to the user is always the Spanish product copy", () => {
  it("does not show a JavaScript error raised while mapping a dashboard the web does not know", async () => {
    // A newer API breaks the shape the deployed web maps (an unknown enum value alone no longer fails:
    // UnknownEnumValues.test.tsx).
    const fixture = structuredClone(DEMO_DASHBOARD_FIXTURES.hybrid_optimal);
    const body = { ...fixture, hrv: null };
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    client.setConfig({ fetch: globalThis.fetch });

    render(<ShowcaseShell dataSource={createApiDataSource()} />);
    const phone = screen.getByTestId("phone-frame");

    expect(await within(phone).findByText(DASHBOARD_NETWORK_ERROR_MESSAGE)).toBeDefined();
    expect(phone.textContent ?? "").not.toMatch(JS_INTERNALS);
  });

  it("keeps the message of a data-source error, which is already user copy", async () => {
    const source: PhoneDataSource = {
      ...mockDataSource,
      getDashboard: async () => {
        throw new DashboardApiError("No encontramos datos de dashboard para este perfil.", 404);
      },
    };
    render(<ShowcaseShell dataSource={source} />);
    const phone = screen.getByTestId("phone-frame");

    expect(
      await within(phone).findByText("No encontramos datos de dashboard para este perfil."),
    ).toBeDefined();
  });

  it("replaces any other thrown error with the Spanish fallback", async () => {
    const source: PhoneDataSource = {
      ...mockDataSource,
      getDashboard: async () => {
        throw new TypeError("Cannot read properties of undefined (reading 'label')");
      },
    };
    render(<ShowcaseShell dataSource={source} />);
    const phone = screen.getByTestId("phone-frame");

    expect(await within(phone).findByText(DASHBOARD_NETWORK_ERROR_MESSAGE)).toBeDefined();
    expect(phone.textContent ?? "").not.toMatch(JS_INTERNALS);
  });
});
