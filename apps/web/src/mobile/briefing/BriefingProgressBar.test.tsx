import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BriefingProgressBar } from "./BriefingProgressBar";

afterEach(cleanup);

function setup(overrides: Partial<Parameters<typeof BriefingProgressBar>[0]> = {}) {
  const props = {
    currentIndex: 1,
    totalSlides: 4,
    slideTitle: "Sueño",
    slideKey: "sleep",
    isAutoAdvancing: true,
    isPaused: false,
    durationMs: 5000,
    onBack: vi.fn(),
    onNext: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<BriefingProgressBar {...props} />);
  return props;
}

describe("BriefingProgressBar", () => {
  it("exposes progressbar semantics with a Spanish label", () => {
    setup();
    const bar = screen.getByRole("progressbar", { name: "Briefing 2 de 4: Sueño" });
    expect(bar.getAttribute("aria-valuenow")).toBe("2");
    expect(bar.getAttribute("aria-valuemax")).toBe("4");
  });

  it("renders one segment per slide", () => {
    setup({ totalSlides: 6 });
    expect(screen.getAllByTestId("briefing-segment")).toHaveLength(6);
  });

  it("animates the active fill with the given duration", () => {
    setup({ durationMs: 7000 });
    const fill = screen.getByTestId("briefing-active-fill");
    expect(fill.getAttribute("data-animated")).toBe("true");
    expect(fill.style.animationDuration).toBe("7000ms");
    expect(fill.style.animationPlayState).toBe("running");
  });

  it("pauses the animation when paused", () => {
    setup({ isPaused: true });
    expect(screen.getByTestId("briefing-active-fill").style.animationPlayState).toBe("paused");
  });

  it("shows a static fill when not auto advancing", () => {
    setup({ isAutoAdvancing: false });
    expect(screen.getByTestId("briefing-active-fill").getAttribute("data-animated")).toBe("false");
  });

  it("disables Anterior on the first slide", () => {
    setup({ currentIndex: 0 });
    expect((screen.getByRole("button", { name: "Anterior" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect((screen.getByRole("button", { name: "Siguiente" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it("disables Siguiente on the last slide", () => {
    setup({ currentIndex: 3 });
    expect((screen.getByRole("button", { name: "Siguiente" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("fires back, next and close callbacks", () => {
    const props = setup();
    fireEvent.click(screen.getByRole("button", { name: "Anterior" }));
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar briefing" }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
    expect(props.onNext).toHaveBeenCalledTimes(1);
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });
});
