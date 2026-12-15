import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OnboardingStepper } from "./OnboardingStepper";

afterEach(cleanup);

describe("OnboardingStepper", () => {
  it("exposes progressbar semantics", () => {
    render(<OnboardingStepper currentStep={3} stepTitle="Objetivo" canGoBack onBack={vi.fn()} />);
    const bar = screen.getByRole("progressbar", { name: "Paso 3 de 8: Objetivo" });
    expect(bar.getAttribute("aria-valuenow")).toBe("3");
    expect(bar.getAttribute("aria-valuemax")).toBe("8");
  });

  it("fills segments up to the current step", () => {
    const { container } = render(
      <OnboardingStepper currentStep={3} stepTitle="Objetivo" canGoBack onBack={vi.fn()} />,
    );
    const segments = container.querySelectorAll("[data-stepper-segment]");
    expect(segments).toHaveLength(8);
    expect(
      Array.from(segments).filter((s) => s.className.includes("bg-text-primary")),
    ).toHaveLength(3);
  });

  it("respects a custom total", () => {
    render(
      <OnboardingStepper
        currentStep={1}
        totalSteps={5}
        stepTitle="Inicio"
        canGoBack={false}
        onBack={vi.fn()}
      />,
    );
    expect(screen.getByText("Paso 1 de 5")).toBeTruthy();
  });

  it("shows the back button and calls onBack", () => {
    const onBack = vi.fn();
    render(<OnboardingStepper currentStep={2} stepTitle="Nivel" canGoBack onBack={onBack} />);
    fireEvent.click(screen.getByRole("button", { name: "Atrás" }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Configuración inicial")).toBeNull();
  });

  it("shows the setup label instead of back on the first step", () => {
    render(
      <OnboardingStepper currentStep={1} stepTitle="Inicio" canGoBack={false} onBack={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: "Atrás" })).toBeNull();
    expect(screen.getByText("Configuración inicial")).toBeTruthy();
  });
});
