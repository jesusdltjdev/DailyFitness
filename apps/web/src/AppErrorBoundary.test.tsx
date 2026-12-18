import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppErrorBoundary } from "./AppErrorBoundary";

let shouldThrow = true;

function Bomb() {
  if (shouldThrow) {
    throw new Error("boom");
  }
  return <p>contenido</p>;
}

beforeEach(() => {
  shouldThrow = true;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("AppErrorBoundary", () => {
  it("renders its children when nothing throws", () => {
    shouldThrow = false;
    render(
      <AppErrorBoundary>
        <Bomb />
      </AppErrorBoundary>,
    );

    expect(screen.getByText("contenido")).toBeDefined();
    expect(screen.queryByTestId("app-error-fallback")).toBeNull();
  });

  it("shows an honest Spanish fallback instead of a blank page on a render error", () => {
    render(
      <AppErrorBoundary>
        <Bomb />
      </AppErrorBoundary>,
    );

    const fallback = screen.getByRole("alert");
    expect(fallback.textContent).toContain("No se pudo mostrar la demo");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeDefined();
    expect(screen.queryByText("contenido")).toBeNull();
  });

  it("recovers when Reintentar re-renders children that no longer throw", () => {
    render(
      <AppErrorBoundary>
        <Bomb />
      </AppErrorBoundary>,
    );

    shouldThrow = false;
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(screen.getByText("contenido")).toBeDefined();
    expect(screen.queryByTestId("app-error-fallback")).toBeNull();
  });
});
