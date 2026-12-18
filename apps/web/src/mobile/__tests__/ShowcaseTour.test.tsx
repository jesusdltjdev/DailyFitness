import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { version as APP_VERSION } from "../../../package.json";
import { mockDataSource } from "../data";
import { ShowcaseShell } from "../ShowcaseShell";
import { TOUR_STEPS } from "../tour/tourSteps";

function setViewport(width: number, height: number, isTouchOnly = false) {
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    writable: true,
    value: height,
  });
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("pointer: coarse") ? isTouchOnly : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  setViewport(1440, 900);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("showcase-body-lock");
  document.body.classList.remove("showcase-body-lock");
});

describe("Showcase tour: laptop", () => {
  it("shows the entry without opening anything and the About block with repo link and version", () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    expect(screen.getByTestId("tour-entry").textContent).toBe("Recorrido de 60 s");
    expect(screen.queryByTestId("tour-popover")).toBeNull();

    const about = screen.getByLabelText("Acerca del proyecto");
    const repo = within(about).getByRole("link", { name: "Código en GitHub" });
    expect(repo.getAttribute("href")).toBe("https://github.com/jesusdltjdev/DailyFitness");
    expect(repo.getAttribute("rel")).toContain("noopener");
    expect(within(about).getByRole("link", { name: "README" })).toBeDefined();
    expect(within(about).getByRole("link", { name: "jesusdltjdev" })).toBeDefined();
    expect(about.textContent).toContain(`v${APP_VERSION}`);
  });

  it("opens on step 1 (Coach slide) and each Siguiente switches profile and view", async () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    fireEvent.click(screen.getByTestId("tour-entry"));
    const popover = screen.getByTestId("tour-popover");
    expect(within(popover).getByText(`Paso 1 de ${TOUR_STEPS.length}`)).toBeDefined();
    expect(await screen.findByTestId("briefing-coach-slide")).toBeDefined();

    fireEvent.click(within(popover).getByRole("button", { name: "Siguiente" }));
    expect(within(popover).getByText(`Paso 2 de ${TOUR_STEPS.length}`)).toBeDefined();
    await waitFor(() =>
      expect(
        screen
          .getByRole("button", { name: /Sofía · Veto de seguridad/ })
          .getAttribute("aria-pressed"),
      ).toBe("true"),
    );

    fireEvent.click(within(popover).getByRole("button", { name: "Siguiente" }));
    await waitFor(() =>
      expect(
        screen
          .getByRole("button", { name: /Elena · Sesión no realizada/ })
          .getAttribute("aria-pressed"),
      ).toBe("true"),
    );

    fireEvent.click(within(popover).getByRole("button", { name: "Siguiente" }));
    expect(within(popover).getByRole("button", { name: "Terminar" })).toBeDefined();
    await waitFor(() =>
      expect(
        screen
          .getByRole("button", { name: /Carlos · Atleta híbrido/ })
          .getAttribute("aria-pressed"),
      ).toBe("true"),
    );
    expect(
      within(screen.getByTestId("phone-frame"))
        .getByRole("tab", { name: "Entreno" })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("highlights the evidence button only on step 1", async () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    fireEvent.click(screen.getByTestId("tour-entry"));
    expect(screen.getByTestId("showcase-shell").getAttribute("data-tour-highlight")).toBe(
      "evidence",
    );

    fireEvent.click(
      within(screen.getByTestId("tour-popover")).getByRole("button", { name: "Siguiente" }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("showcase-shell").getAttribute("data-tour-highlight")).toBeNull(),
    );
  });

  it("closes on Escape, remembers it in sessionStorage only and keeps the entry in place", () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    fireEvent.click(screen.getByTestId("tour-entry"));
    const popover = screen.getByTestId("tour-popover");
    expect(document.activeElement && popover.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

    expect(screen.queryByTestId("tour-popover")).toBeNull();
    expect(screen.getByTestId("tour-entry")).toBeDefined();
    expect(window.sessionStorage.getItem("dailyfitness.tour.dismissed")).toBe("1");
    expect(window.localStorage.length).toBe(0);
    expect(screen.getByTestId("showcase-shell").getAttribute("data-tour-highlight")).toBeNull();
  });

  it("closes with the close button as well", () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    fireEvent.click(screen.getByTestId("tour-entry"));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar recorrido" }));

    expect(screen.queryByTestId("tour-popover")).toBeNull();
    expect(window.sessionStorage.getItem("dailyfitness.tour.dismissed")).toBe("1");
  });
});

describe("Showcase tour: phone", () => {
  beforeEach(() => setViewport(390, 844, true));

  it("opens «¿Qué mirar?» as a sheet with the same steps and applies the chosen one", async () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    expect(screen.queryByTestId("tour-sheet")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "¿Qué mirar?" }));

    const sheet = screen.getByTestId("tour-sheet");
    expect(within(sheet).getAllByRole("button", { name: "Ver este paso" })).toHaveLength(
      TOUR_STEPS.length,
    );
    for (const step of TOUR_STEPS) {
      expect(within(sheet).getByText(new RegExp(step.title))).toBeDefined();
    }

    const buttons = within(sheet).getAllByRole("button", { name: "Ver este paso" });
    fireEvent.click(buttons[buttons.length - 1] as HTMLElement);

    expect(screen.queryByTestId("tour-sheet")).toBeNull();
    expect(
      within(screen.getByTestId("phone-frame"))
        .getByRole("tab", { name: "Entreno" })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("closes the sheet with Escape", () => {
    render(<ShowcaseShell dataSource={mockDataSource} />);

    fireEvent.click(screen.getByRole("button", { name: "¿Qué mirar?" }));
    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByTestId("tour-sheet")).toBeNull();
  });
});
