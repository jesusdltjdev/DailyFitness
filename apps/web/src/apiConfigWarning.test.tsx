import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { isLocalApiBaseUrl, LocalApiWarning } from "./apiConfigWarning";

afterEach(cleanup);

describe("production build pointing at a local API", () => {
  it.each([
    ["http://localhost:8000", true],
    ["http://127.0.0.1:8731", true],
    ["http://[::1]:8000", true],
    ["https://dailyfitness-api.example.app", false],
    ["https://localhost.example.com", false],
    ["not a url", false],
  ])("isLocalApiBaseUrl(%s) is %s", (url, expected) => {
    expect(isLocalApiBaseUrl(url)).toBe(expected);
  });

  it("shows a visible Spanish alert only in a production build with a local base URL", () => {
    const { rerender } = render(
      <LocalApiWarning isProduction={false} apiBaseUrl="http://localhost:8000" />,
    );
    expect(screen.queryByRole("alert")).toBeNull();

    rerender(<LocalApiWarning isProduction apiBaseUrl="https://dailyfitness-api.example.app" />);
    expect(screen.queryByRole("alert")).toBeNull();

    rerender(<LocalApiWarning isProduction apiBaseUrl="http://localhost:8000" />);
    expect(screen.getByRole("alert").textContent).toContain("VITE_API_BASE_URL");
    expect(screen.getByRole("alert").textContent).toContain("localhost");
  });
});
