import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShowcaseShell } from "../ShowcaseShell";
import { MOBILE_AI_NOTICE } from "../types";
import { AlternativeActivityModal } from "./AlternativeActivityModal";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

function assertGuardrails(container: HTMLElement) {
  const text = container.textContent ?? "";
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
  expect(container.querySelectorAll("input").length).toBe(0);
  expect(EMOJI_PATTERN.test(text)).toBe(false);
  expect(text.toLowerCase()).not.toContain("mesociclo");
}

describe("AlternativeActivityModal (Modal_Registrar_Alternativa · CU-09)", () => {
  it("captures duration (0-120 min, steps of 5), distance and 4 effort levels and shows the exact summary line", () => {
    const onSave = vi.fn();
    const { container } = render(
      <AlternativeActivityModal
        safetyCapTitle="Rodaje suave Z2 · 30 min"
        hasSafetyVeto
        onSave={onSave}
        onCancel={() => {}}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "Registrar otra actividad" });
    expect(within(dialog).getByText(MOBILE_AI_NOTICE)).toBeDefined();

    // Closed choices only: select running option ("Rodaje suave Z2" -> summary "Carrera")
    fireEvent.click(within(dialog).getByRole("button", { name: /Rodaje suave Z2/ }));

    // Step duration from 30 min -> 40 min (2 steps of +5)
    const addDuration = within(dialog).getByRole("button", { name: "Sumar 5 minutos" });
    fireEvent.click(addDuration);
    fireEvent.click(addDuration);
    expect(within(dialog).getByTestId("alternative-duration-value").textContent).toBe("40 min");

    // Step distance from 5,5 km -> 7,5 km (4 steps of +0,5 km)
    const addDistance = within(dialog).getByRole("button", { name: "Sumar 0,5 km" });
    for (let step = 0; step < 4; step += 1) {
      fireEvent.click(addDistance);
    }
    expect(within(dialog).getByTestId("alternative-distance-value").textContent).toBe("7,5 km");

    // Verify all 4 closed effort levels exist and pick "Exigente"
    for (const label of ["Suave", "Medio", "Exigente", "Máximo"]) {
      expect(within(dialog).getByRole("button", { name: label })).toBeDefined();
    }
    fireEvent.click(within(dialog).getByRole("button", { name: "Exigente" }));

    // Confirmation card shows both against-recommendation warning and the Penpot summary line
    expect(
      within(dialog).getByText("Se marcará como «Hecho contra la recomendación»."),
    ).toBeDefined();
    expect(within(dialog).getByTestId("alternative-summary-line").textContent).toBe(
      "Resumen: Carrera · 40 min · 7,5 km · Esfuerzo Exigente",
    );
    assertGuardrails(container);

    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar registro" }));
    expect(onSave).toHaveBeenCalledOnce();
    expect(onSave).toHaveBeenCalledWith({
      activityId: "easy_run_z2_30",
      durationMin: 40,
      distanceKm: 7.5,
      effort: "exigente",
    });
  });

  it("clamps duration to 0-120 min in steps of 5 and keeps within-limit options unmarked", () => {
    const onSave = vi.fn();
    const { container } = render(
      <AlternativeActivityModal
        safetyCapTitle="Rodaje suave Z2 · 30 min"
        hasSafetyVeto
        onSave={onSave}
        onCancel={() => {}}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "Registrar otra actividad" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Descanso completo/ }));
    expect(within(dialog).getByTestId("alternative-duration-value").textContent).toBe("0 min");

    const minusBtn = within(dialog).getByRole("button", { name: "Restar 5 minutos" });
    const plusBtn = within(dialog).getByRole("button", { name: "Sumar 5 minutos" });
    expect((minusBtn as HTMLButtonElement).disabled).toBe(true);

    // Step all the way to 120 min (24 steps of 5 min)
    for (let step = 0; step < 24; step += 1) {
      fireEvent.click(plusBtn);
    }
    expect(within(dialog).getByTestId("alternative-duration-value").textContent).toBe("120 min");
    expect((plusBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(within(dialog).getByRole("button", { name: /Movilidad y estiramientos/ }));
    expect(within(dialog).getByText("Dentro del límite de seguridad de hoy.")).toBeDefined();
    expect(within(dialog).getByTestId("alternative-summary-line").textContent).toBe(
      "Resumen: Movilidad · 20 min · Esfuerzo Suave",
    );
    assertGuardrails(container);

    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar" }));
    expect(onSave).toHaveBeenCalledWith({
      activityId: "mobility_20",
      durationMin: 20,
      distanceKm: null,
      effort: "suave",
    });
  });

  it("keeps the confirmed summary line and against-recommendation label in browser memory only during BriefingFlow", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="fatigue_veto" />);
    const phone = screen.getByTestId("phone-frame");

    fireEvent.click(within(phone).getByRole("button", { name: "Briefing de hoy" }));
    for (let step = 0; step < 4; step += 1) {
      fireEvent.click(within(phone).getByRole("button", { name: "Siguiente" }));
    }

    fireEvent.click(within(phone).getByRole("button", { name: "Hacer otra cosa" }));
    const dialog = within(phone).getByRole("dialog", { name: "Registrar otra actividad" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Rodaje suave Z2/ }));

    const addDuration = within(dialog).getByRole("button", { name: "Sumar 5 minutos" });
    fireEvent.click(addDuration);
    fireEvent.click(addDuration);
    const addDistance = within(dialog).getByRole("button", { name: "Sumar 0,5 km" });
    for (let step = 0; step < 4; step += 1) {
      fireEvent.click(addDistance);
    }
    fireEvent.click(within(dialog).getByRole("button", { name: "Exigente" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar registro" }));

    // Confirmation strip on DB_06a displays the exact summary line and against-recommendation badge
    expect(within(phone).getByTestId("confirmed-alternative-summary").textContent).toBe(
      "Carrera · 40 min · 7,5 km · Esfuerzo Exigente",
    );
    expect(within(phone).getByText("Hecho contra la recomendación")).toBeDefined();
    assertGuardrails(container);

    // Demo rule: resetting the session wipes browser-memory record cleanly
    fireEvent.click(screen.getByRole("button", { name: "Reiniciar sesión" }));
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      "Briefing de hoy · Pendiente",
    );
  });
});
