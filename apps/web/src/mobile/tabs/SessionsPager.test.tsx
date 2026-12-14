import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ShowcaseShell } from "../ShowcaseShell";

afterEach(() => {
  cleanup();
});

function openEntreno(): HTMLElement {
  render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
  const phone = screen.getByTestId("phone-frame");
  const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });
  fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));
  return phone;
}

function dot(phone: HTMLElement, index: number, total = 2): HTMLElement {
  return within(phone).getByRole("button", { name: `Ir a la sesión ${index} de ${total}` });
}

describe("Entreno SessionsPager", () => {
  it("running + gym today: two slides, two dots, running first and dot 1 active", () => {
    const phone = openEntreno();
    const pager = within(phone).getByRole("region", { name: "Sesiones de hoy" });
    expect(pager.getAttribute("aria-roledescription")).toBe("carrusel");
    expect(pager.querySelectorAll('[aria-roledescription="diapositiva"]').length).toBe(2);
    expect(dot(phone, 1).getAttribute("aria-current")).toBe("true");
    expect(dot(phone, 2).getAttribute("aria-current")).toBeNull();
    expect(within(phone).getByTestId("entreno-running-today-card")).toBeDefined();
    // Hidden slide content is not reachable by assistive tech or keyboard.
    expect(within(phone).queryByRole("button", { name: "Empezar entrenamiento" })).toBeNull();
  });

  it("clicking dot 2 or pressing ArrowRight shows the gym brief and moves aria-current", () => {
    const phone = openEntreno();
    fireEvent.click(dot(phone, 2));
    expect(dot(phone, 2).getAttribute("aria-current")).toBe("true");
    expect(dot(phone, 1).getAttribute("aria-current")).toBeNull();
    const brief = within(phone).getByTestId("entreno-gym-brief-card");
    expect(within(brief).getByText("Gimnasio · Rutina recomendada")).toBeDefined();
    expect(within(brief).getByRole("button", { name: "Empezar entrenamiento" })).toBeDefined();
    const runningCard = within(phone).getByTestId("entreno-running-today-card");
    expect(runningCard.closest('[aria-hidden="true"]')).not.toBeNull();

    const pager = within(phone).getByRole("region", { name: "Sesiones de hoy" });
    fireEvent.keyDown(pager, { key: "ArrowLeft" });
    expect(dot(phone, 1).getAttribute("aria-current")).toBe("true");
    fireEvent.keyDown(pager, { key: "ArrowRight" });
    expect(dot(phone, 2).getAttribute("aria-current")).toBe("true");
  });

  it("follows the native scroll position of the pager", () => {
    const phone = openEntreno();
    const scroller = within(phone).getByTestId("entreno-sessions-pager");
    Object.defineProperty(scroller, "clientWidth", { configurable: true, value: 300 });
    scroller.scrollLeft = 300;
    fireEvent.scroll(scroller);
    expect(dot(phone, 2).getAttribute("aria-current")).toBe("true");
  });

  it("brief gym card: CTA opens Live Gym and back keeps the gym slide", () => {
    const phone = openEntreno();
    fireEvent.click(dot(phone, 2));
    fireEvent.click(within(phone).getByRole("button", { name: "Empezar entrenamiento" }));
    const live = within(phone).getByTestId("live-gym-view");
    fireEvent.click(within(live).getByRole("button", { name: /Volver/ }));
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(dot(phone, 2).getAttribute("aria-current")).toBe("true");
  });

  it("brief gym card: body opens the routine detail directly and back returns to Entreno", () => {
    const phone = openEntreno();
    fireEvent.click(dot(phone, 2));
    const brief = within(phone).getByTestId("entreno-gym-brief-card");
    fireEvent.click(within(brief).getByRole("button", { name: /Tren Superior A/ }));
    const detail = within(phone).getByTestId("routine-detail-view");
    expect(within(detail).getByText("Músculos de la rutina")).toBeDefined();
    fireEvent.click(within(detail).getByRole("button", { name: /Volver/ }));
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(dot(phone, 2).getAttribute("aria-current")).toBe("true");
  });

  it("brief gym card: the menu keeps Elegir otra rutina reachable", () => {
    const phone = openEntreno();
    fireEvent.click(dot(phone, 2));
    fireEvent.click(within(phone).getByRole("button", { name: "Opciones de rutina" }));
    expect(within(phone).getByRole("dialog", { name: "Elegir otra rutina" })).toBeDefined();
  });

  it("only running: a single card and no dots", () => {
    const phone = openEntreno();
    fireEvent.click(within(phone).getByRole("button", { name: /Sáb 5 dic/i }));
    expect(within(phone).getByTestId("entreno-running-today-card")).toBeDefined();
    expect(within(phone).queryByRole("region", { name: "Sesiones de hoy" })).toBeNull();
    expect(within(phone).queryByRole("button", { name: /Ir a la sesión/ })).toBeNull();
  });

  it("only gym: the brief gym card alone and no dots", () => {
    const phone = openEntreno();
    fireEvent.click(within(phone).getByRole("button", { name: /Mar 1 dic/i }));
    expect(within(phone).getByTestId("entreno-gym-brief-card")).toBeDefined();
    expect(within(phone).queryByTestId("entreno-running-today-card")).toBeNull();
    expect(within(phone).queryByRole("button", { name: /Ir a la sesión/ })).toBeNull();
  });
});
