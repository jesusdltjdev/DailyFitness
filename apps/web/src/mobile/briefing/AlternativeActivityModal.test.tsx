import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MOBILE_AI_NOTICE } from "../types";
import { AlternativeActivityModal } from "./AlternativeActivityModal";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

describe("AlternativeActivityModal (CU-09 closed options & RF-05)", () => {
  it("makes 130 min impossible from the UI by clamping closed 5-minute steps at 0..120 min with zero free-text inputs", () => {
    const onSave = vi.fn();
    const { container } = render(
      <AlternativeActivityModal
        safetyCapTitle="Rodaje suave Z2 · 30 min"
        hasSafetyVeto
        onSave={onSave}
        onCancel={vi.fn()}
      />,
    );

    expect(container.querySelectorAll("input, textarea").length).toBe(0);
    expect(EMOJI_PATTERN.test(container.textContent ?? "")).toBe(false);

    const dialog = screen.getByRole("dialog", { name: "Registrar otra actividad" });
    const plusBtn = within(dialog).getByRole("button", { name: "Sumar 5 minutos" });
    const minusBtn = within(dialog).getByRole("button", { name: "Restar 5 minutos" });

    // Select easy_run_z2_30 (defaults to 30 min) and click + 30 times -> must stop at 120 min, never 130
    fireEvent.click(within(dialog).getByRole("button", { name: /Rodaje suave Z2/ }));
    expect(within(dialog).getByTestId("alternative-duration-value").textContent).toBe("30 min");

    for (let i = 0; i < 30; i += 1) {
      fireEvent.click(plusBtn);
    }

    expect(within(dialog).getByTestId("alternative-duration-value").textContent).toBe("120 min");
    expect((plusBtn as HTMLButtonElement).disabled).toBe(true);

    // Extra click cannot exceed 120 min
    fireEvent.click(plusBtn);
    expect(within(dialog).getByTestId("alternative-duration-value").textContent).toBe("120 min");

    // Decrement down to 0 min and verify floor
    for (let i = 0; i < 30; i += 1) {
      fireEvent.click(minusBtn);
    }
    expect(within(dialog).getByTestId("alternative-duration-value").textContent).toBe("0 min");
    expect((minusBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it("submits closed activity, duration (step 5), and perceived effort for easy_run_z2 and full_gym", () => {
    const onSave = vi.fn();
    render(
      <AlternativeActivityModal
        safetyCapTitle="Rodaje suave Z2 · 30 min"
        hasSafetyVeto
        onSave={onSave}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "Registrar otra actividad" });
    const saveBtn = within(dialog).getByRole("button", { name: "Guardar registro" });
    expect((saveBtn as HTMLButtonElement).disabled).toBe(true);
    expect(within(dialog).getByText(MOBILE_AI_NOTICE)).toBeDefined();

    // easy_run_z2 + 40 min + medio
    fireEvent.click(within(dialog).getByRole("button", { name: /Rodaje suave Z2/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Sumar 5 minutos" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Sumar 5 minutos" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Medio" }));
    fireEvent.click(saveBtn);

    expect(onSave).toHaveBeenLastCalledWith({
      activityId: "easy_run_z2_30",
      durationMin: 40,
      effort: "medio",
    });

    // full_gym + 35 min + exigente -> shows against-recommendation warning
    fireEvent.click(within(dialog).getByRole("button", { name: /Fuerza completa de gimnasio/ }));
    expect(
      within(dialog).getByText("Se marcará como «Hecho contra la recomendación»."),
    ).toBeDefined();
    fireEvent.click(saveBtn);

    expect(onSave).toHaveBeenLastCalledWith({
      activityId: "gym_light_35",
      durationMin: 35,
      effort: "exigente",
    });
  });

  it("renders an honest Spanish error alert with Reintentar when errorMessage is present", () => {
    const onSave = vi.fn();
    render(
      <AlternativeActivityModal
        safetyCapTitle="Rodaje suave Z2 · 30 min"
        hasSafetyVeto
        errorMessage="No pudimos registrar tu decisión de hoy."
        onSave={onSave}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "Registrar otra actividad" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Rodaje suave Z2/ }));

    const alert = within(dialog).getByRole("alert");
    expect(within(alert).getByText("No se pudo guardar el registro")).toBeDefined();
    expect(within(alert).getByText("No pudimos registrar tu decisión de hoy.")).toBeDefined();

    fireEvent.click(within(alert).getByRole("button", { name: "Reintentar" }));
    expect(onSave).toHaveBeenCalledWith({
      activityId: "easy_run_z2_30",
      durationMin: 30,
      effort: "medio",
    });
  });

  it("renders the Penpot confirmation summary line for Carrera · 40 min · 7,5 km · Esfuerzo Exigente", () => {
    const onSave = vi.fn();
    render(
      <AlternativeActivityModal
        safetyCapTitle="Rodaje suave Z2 · 30 min"
        hasSafetyVeto
        onSave={onSave}
        onCancel={vi.fn()}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "Registrar otra actividad" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Rodaje suave Z2/ }));

    const addDuration = within(dialog).getByRole("button", { name: "Sumar 5 minutos" });
    fireEvent.click(addDuration);
    fireEvent.click(addDuration);

    const addDistance = within(dialog).getByRole("button", { name: "Sumar 0,5 km" });
    for (let step = 0; step < 4; step += 1) {
      fireEvent.click(addDistance);
    }
    fireEvent.click(within(dialog).getByRole("button", { name: "Exigente" }));

    expect(within(dialog).getByTestId("alternative-summary-line").textContent).toBe(
      "Resumen: Carrera · 40 min · 7,5 km · Esfuerzo Exigente",
    );
  });
});
