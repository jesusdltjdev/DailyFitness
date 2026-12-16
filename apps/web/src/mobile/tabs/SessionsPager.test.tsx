import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { type PagerSlide, SessionsPager } from "./SessionsPager";

afterEach(() => {
  cleanup();
});

const SLIDES: PagerSlide[] = [
  { key: "running", content: <button type="button">Empezar carrera</button> },
  { key: "gym", content: <button type="button">Empezar entrenamiento</button> },
];

function Harness({ slides = SLIDES }: { slides?: PagerSlide[] }) {
  const [page, setPage] = useState(0);
  return <SessionsPager slides={slides} page={page} onPageChange={setPage} />;
}

function dot(index: number, total = 2): HTMLElement {
  return screen.getByRole("button", { name: `Ir a la sesión ${index} de ${total}` });
}

describe("SessionsPager", () => {
  it("two slides: two dots, first slide and dot 1 active", () => {
    render(<Harness />);
    const pager = screen.getByRole("region", { name: "Sesiones de hoy" });
    expect(pager.getAttribute("aria-roledescription")).toBe("carrusel");
    expect(pager.querySelectorAll('[aria-roledescription="diapositiva"]').length).toBe(2);
    expect(dot(1).getAttribute("aria-current")).toBe("true");
    expect(dot(2).getAttribute("aria-current")).toBeNull();
    expect(screen.getByRole("button", { name: "Empezar carrera" })).toBeDefined();
    // Hidden slide content is not reachable by assistive tech or keyboard.
    expect(screen.queryByRole("button", { name: "Empezar entrenamiento" })).toBeNull();
  });

  it("clicking dot 2 or pressing the arrow keys moves aria-current", () => {
    render(<Harness />);
    fireEvent.click(dot(2));
    expect(dot(2).getAttribute("aria-current")).toBe("true");
    expect(dot(1).getAttribute("aria-current")).toBeNull();
    expect(screen.getByRole("button", { name: "Empezar entrenamiento" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Empezar carrera" })).toBeNull();

    const pager = screen.getByRole("region", { name: "Sesiones de hoy" });
    fireEvent.keyDown(pager, { key: "ArrowLeft" });
    expect(dot(1).getAttribute("aria-current")).toBe("true");
    fireEvent.keyDown(pager, { key: "ArrowRight" });
    expect(dot(2).getAttribute("aria-current")).toBe("true");
  });

  it("follows the native scroll position of the pager", () => {
    render(<Harness />);
    const scroller = screen.getByTestId("entreno-sessions-pager");
    Object.defineProperty(scroller, "clientWidth", { configurable: true, value: 300 });
    scroller.scrollLeft = 300;
    fireEvent.scroll(scroller);
    expect(dot(2).getAttribute("aria-current")).toBe("true");
  });

  it("a single slide renders without dots", () => {
    render(<Harness slides={SLIDES.slice(0, 1)} />);
    expect(screen.getByRole("button", { name: "Empezar carrera" })).toBeDefined();
    expect(screen.queryByRole("button", { name: /Ir a la sesión/ })).toBeNull();
  });
});
