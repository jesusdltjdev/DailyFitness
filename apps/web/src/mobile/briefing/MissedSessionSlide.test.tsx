import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { type MissedSessionAdjustment, mockDataSource, type PhoneDataSource } from "../data";
import { MockStoreProvider } from "../MockStoreContext";
import { createScenarioProfile, DISCARDED_MISSED_SESSION_DETAIL } from "../scenarios";
import { MissedSessionSlide } from "./BriefingDecisionSlides";
import { BriefingFlow } from "./BriefingFlow";
import { BRIEFING_AI_NOTICE } from "./briefingModel";

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

function assertGuardrails(container: HTMLElement) {
  const text = container.textContent ?? "";
  expect(text.toLowerCase()).not.toContain("mesociclo");
  expect(EMOJI_PATTERN.test(text)).toBe(false);
  // Decision B6: manual move comes later, never tell the user to move sessions manually now.
  expect(text.toLowerCase()).not.toContain("mueve cualquier sesión manualmente");
}

describe("MissedSessionSlide variants (CU-10 / DB_05f & DB_05f_Descartada)", () => {
  it("renders the Recolocada variant from the discriminated union with B6 copy", () => {
    const profile = createScenarioProfile("missed_session");
    expect(profile.briefing.missedSessionAdjustment?.outcome).toBe("reallocated");

    const { container } = render(<MissedSessionSlide profile={profile} />);

    const root = screen.getByTestId("missed-session-reallocated");
    expect(within(root).getByText("Ajuste semanal · Sesión pendiente")).toBeDefined();
    expect(within(root).getByRole("heading", { name: "Semana reorganizada" })).toBeDefined();
    expect(within(root).getByText("Recolocada · Jueves → Viernes")).toBeDefined();
    expect(within(root).getByText(/Rodaje progresivo Z2–Z3 · 38 min pasa a hoy/)).toBeDefined();
    expect(within(root).getByText("Descartada · No se acumula")).toBeDefined();
    expect(within(root).getByText("Solo en tu disponibilidad elegida (L, J, V, S)")).toBeDefined();
    expect(within(root).getByText(/El volumen perdido no se recupera/)).toBeDefined();
    expect(within(root).getByText("Tu rutina de gimnasio no cambia.")).toBeDefined();
    expect(within(root).getByText(/Más adelante podrás mover sesiones a mano/)).toBeDefined();
    assertGuardrails(container);
  });

  it("renders the Descartada, no se acumula variant (not crammed, gym untouched, no payback)", () => {
    const base = createScenarioProfile("missed_session");
    const discardedProfile = {
      ...base,
      briefing: {
        ...base.briefing,
        missedSessionAdjustment: structuredClone(DISCARDED_MISSED_SESSION_DETAIL),
      },
    };

    const { container } = render(<MissedSessionSlide profile={discardedProfile} />);

    const root = screen.getByTestId("missed-session-discarded");
    expect(within(root).getByText("Ajuste semanal · Sesión descartada")).toBeDefined();
    expect(within(root).getByRole("heading", { name: "Descartada, no se acumula" })).toBeDefined();
    expect(within(root).getByText("Sesión del jueves omitida · El plan sigue igual")).toBeDefined();
    expect(within(root).getByText("Sesión descartada")).toBeDefined();
    expect(within(root).getByText("Descartada · No se acumula")).toBeDefined();
    expect(within(root).getByText("Rodaje suave Z2 · 30 min (Jueves)")).toBeDefined();
    expect(within(root).getByText("Sin compensación")).toBeDefined();
    expect(
      within(root).getByText("Sin margen sin doblar días; hoy viernes sigues tu plan."),
    ).toBeDefined();
    expect(within(root).getByText("Sin apretar la semana")).toBeDefined();
    expect(within(root).getByText("No comprimimos sesiones en los días restantes")).toBeDefined();
    expect(within(root).getByText("Sin pagar volumen atrasado")).toBeDefined();
    expect(
      within(root).getByText(
        "Nunca juntamos dos sesiones para compensar. El volumen perdido no se recupera.",
      ),
    ).toBeDefined();
    expect(within(root).getByText("Gimnasio sin cambios")).toBeDefined();
    expect(within(root).getByText("Tren Superior A sigue igual en tu bloque")).toBeDefined();
    expect(within(root).getByText(/Más adelante podrás reorganizar sesiones a mano/)).toBeDefined();
    assertGuardrails(container);
  });

  it("switches BriefingFlow DB_05f to Descartada when PhoneDataSource returns outcome='discarded' and keeps Art. 50 notice", () => {
    const injectedSource: PhoneDataSource = {
      ...mockDataSource,
      getMissedSessionAdjustment(input): MissedSessionAdjustment | null {
        if (input.scenarioId !== "missed_session") return null;
        const detail = structuredClone(DISCARDED_MISSED_SESSION_DETAIL);
        return {
          week1Days: structuredClone([...input.week1Days]),
          briefing: {
            ...structuredClone(input.briefing),
            missedSessionAdjustment: detail,
          },
          detail,
        };
      },
    };

    const { container } = render(
      <MockStoreProvider initialScenarioId="missed_session" dataSource={injectedSource}>
        <BriefingFlow />
      </MockStoreProvider>,
    );

    const progress = screen.getByRole("progressbar");
    while (Number(progress.getAttribute("aria-valuenow")) < 5) {
      fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    }

    expect(screen.getByTestId("missed-session-discarded")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Descartada, no se acumula" })).toBeDefined();
    expect(screen.getByText(BRIEFING_AI_NOTICE)).toBeDefined();
    expect(screen.getByRole("button", { name: "Ver plan" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Entendido" })).toBeDefined();
    assertGuardrails(container);
  });
});
