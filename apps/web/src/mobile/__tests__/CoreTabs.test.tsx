import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { mockDataSource } from "../data";
import { ShowcaseShell } from "../ShowcaseShell";
import { MOBILE_AI_NOTICE } from "../types";

// Matches Unicode emoji presentation / pictographic code points.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

afterEach(() => {
  cleanup();
});

function assertNoFreeTextOrEmojis(container: HTMLElement) {
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
  expect(EMOJI_PATTERN.test(container.textContent ?? "")).toBe(false);
}

describe("CoreTabs (Mobile Mock Slice 4)", () => {
  it("renders all 4 core tabs with dashboard fixture data and zero emojis/free-text", async () => {
    const { container } = render(
      <ShowcaseShell initialScenarioId="hybrid_optimal" dataSource={mockDataSource} />,
    );
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    // 1. Resumen (loaded from GET /api/v1/users/demo-optimo/dashboard fixture)
    expect(within(phone).getByRole("heading", { name: "Resumen" })).toBeDefined();
    expect(await within(phone).findByText("Estado físico")).toBeDefined();
    expect(within(phone).getByText(/Sábado, 5 de diciembre/i)).toBeDefined();
    expect(within(phone).getByText("Constancia semanal")).toBeDefined();
    expect(within(phone).getByTestId("briefing-decision-status").textContent).toBe(
      "Briefing de hoy · Pendiente",
    );
    expect(within(phone).getByRole("button", { name: "Perfil y ajustes" })).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    // 2. Salud
    fireEvent.click(within(tablist).getByRole("tab", { name: "Salud" }));
    expect(within(phone).getByRole("heading", { name: "Salud" })).toBeDefined();
    expect(within(phone).getByText("Hoy, 5 dic")).toBeDefined();
    expect(within(phone).getByText("Sueño · 7 días")).toBeDefined();
    expect(within(phone).getByText("7 h 52 m")).toBeDefined();
    expect(
      within(phone).getByRole("img", { name: "Historial de sueño de los últimos 7 días" }),
    ).toBeDefined();
    expect(within(phone).getByText("Variabilidad (VHR)")).toBeDefined();
    expect(within(phone).getByText("62")).toBeDefined();
    expect(within(phone).getByText("FC en reposo")).toBeDefined();
    expect(within(phone).getByText("Peso y composición")).toBeDefined();
    expect(within(phone).getByText("Carga y ACWR")).toBeDefined();
    expect(within(phone).getByText("1,08 · Óptima")).toBeDefined();
    expect(
      within(phone).getByRole("img", { name: "Tendencia de carga y ACWR de los últimos 7 días" }),
    ).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    // 3. Entreno
    fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(within(phone).getByText(/30 nov – 6 dic/i)).toBeDefined();
    expect(within(phone).getByText("Bloque 2 de 4 · 10K")).toBeDefined();
    expect(within(phone).getByText("Sem 1 · 7 d")).toBeDefined();
    expect(within(phone).getByText("Detallada")).toBeDefined();
    expect(within(phone).getByText("Carga")).toBeDefined();
    expect(within(phone).getByText("Carga +")).toBeDefined();
    expect(within(phone).getByText("Descarga")).toBeDefined();
    expect(
      within(phone).getByText("3 carga + 1 descarga · Taper marcado en Bloque 4 (1 sem)"),
    ).toBeDefined();
    expect(within(phone).getByText("Mar, 1 dic · 18:15 · 2 PRs")).toBeDefined();
    expect(within(phone).getByText("6.949 kg · 48 min · 16 series")).toBeDefined();
    expect(within(phone).getByText("sRPE 7")).toBeDefined();
    expect(phone.textContent?.toLowerCase()).not.toContain("mesociclo");
    assertNoFreeTextOrEmojis(container);

    // 4. Nutrición
    fireEvent.click(within(tablist).getByRole("tab", { name: "Nutrición" }));
    expect(within(phone).getByRole("heading", { name: "Nutrición" })).toBeDefined();
    expect(within(phone).getByText("Sábado, 5 dic")).toBeDefined();
    expect(within(phone).getByText("Presupuesto de hoy")).toBeDefined();
    expect(within(phone).getByText(/2\.?247 kcal/)).toBeDefined();
    expect(within(phone).getByText(/Base 1\.?767/)).toBeDefined();
    expect(within(phone).getByText("Proteína")).toBeDefined();
    expect(within(phone).getByText("Carbos")).toBeDefined();
    expect(within(phone).getByText("Grasas")).toBeDefined();
    expect(within(phone).getByText("Combustible de entreno")).toBeDefined();
    expect(within(phone).getByText("Balance calórico · 7 días")).toBeDefined();
    expect(phone.querySelector("[aria-current=date]")?.textContent).toBe("S");
    expect(within(phone).getByText("Peso y etapa")).toBeDefined();
    expect(within(phone).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    assertNoFreeTextOrEmojis(container);
  });

  it("Entreno: opens Tab_03d 4-week plan modal with zero mesociclo jargon, switches weekday & Progresión, and switches gym routine", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="hybrid_optimal" />);
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));

    // Open Tab_03d MonthlyPlanSheet via Ver 4 sem
    fireEvent.click(within(phone).getByRole("button", { name: /Ver 4 sem/i }));
    const planDialog = within(phone).getByRole("dialog", { name: "Plan de 4 semanas" });
    expect(within(planDialog).getByText("Bloque 2 de 4 · 10K")).toBeDefined();
    expect(within(planDialog).getByText("B1 Base")).toBeDefined();
    expect(within(planDialog).getByText("B2 Actual")).toBeDefined();
    expect(within(planDialog).getByText("B3 Específ.")).toBeDefined();
    expect(within(planDialog).getByText("B4 Taper")).toBeDefined();
    expect(within(planDialog).getByText(/Semana 1 · Próximos 7 días/i)).toBeDefined();
    expect(within(planDialog).getByText("Base aeróbica · 3 running + 2 fuerza")).toBeDefined();
    expect(within(planDialog).getByText("Carga")).toBeDefined();
    expect(within(planDialog).getByText("Carga +")).toBeDefined();
    expect(within(planDialog).getByText("Descarga")).toBeDefined();
    expect(within(planDialog).getByText(/Revisión del bloque/i)).toBeDefined();
    expect(within(planDialog).getByText("Taper marcado · 12–18 abr (Bloque 4)")).toBeDefined();
    expect(within(planDialog).getByText("1 sem · 10K")).toBeDefined();
    expect(within(planDialog).getByText(MOBILE_AI_NOTICE)).toBeDefined();
    expect(planDialog.textContent?.toLowerCase()).not.toContain("mesociclo");
    assertNoFreeTextOrEmojis(container);

    // Close modal
    fireEvent.click(within(planDialog).getByRole("button", { name: /Volver/i }));
    expect(within(phone).queryByRole("dialog", { name: "Plan de 4 semanas" })).toBeNull();

    // Tap Saturday 5 on the 7-day week strip to preview Tirada larga
    fireEvent.click(within(phone).getByRole("button", { name: /Sáb 5 dic/i }));
    expect(within(phone).getByText("Tirada larga Z2 · 70 min")).toBeDefined();
    fireEvent.click(within(phone).getByRole("button", { name: "Volver a hoy" }));
    expect(within(phone).getByText("Rodaje aeróbico Z2 · 40 min")).toBeDefined();

    // Switch routine via the gym brief card menu (second pager slide)
    fireEvent.click(within(phone).getByRole("button", { name: "Ir a la sesión 2 de 2" }));
    fireEvent.click(within(phone).getByRole("button", { name: "Opciones de rutina" }));
    const picker = within(phone).getByRole("dialog", { name: "Elegir otra rutina" });
    fireEvent.click(within(picker).getByRole("button", { name: /Tren Inferior A/i }));
    expect(within(phone).queryByRole("dialog", { name: "Elegir otra rutina" })).toBeNull();
    expect(
      within(within(phone).getByTestId("entreno-gym-brief-card")).getByRole("button", {
        name: /Tren Inferior A/,
      }),
    ).toBeDefined();

    // Toggle to Progresión sub-view
    const subTabs = within(phone).getByRole("tablist", { name: "Vista de entrenamiento" });
    fireEvent.click(within(subTabs).getByRole("tab", { name: "Progresión" }));
    expect(within(phone).getByText("VO2 Max")).toBeDefined();
    expect(within(phone).getByText("Volumen semanal de running")).toBeDefined();
    expect(within(phone).getByText("Progresión de fuerza")).toBeDefined();
    expect(within(phone).getByText("Carga y fatiga combinada")).toBeDefined();
    assertNoFreeTextOrEmojis(container);
  });

  it("LiveGymView (Tab_03b): adjusts sets with closed steppers, checks sets, switches routine inside live gym, and logs sRPE session", async () => {
    const { container } = render(
      <ShowcaseShell initialScenarioId="hybrid_optimal" dataSource={mockDataSource} />,
    );
    const phone = screen.getByTestId("phone-frame");
    await within(phone).findByText("Estado físico");
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));
    fireEvent.click(within(phone).getByRole("button", { name: "Ir a la sesión 2 de 2" }));
    fireEvent.click(within(phone).getByRole("button", { name: "Empezar entrenamiento" }));

    const liveView = within(phone).getByTestId("live-gym-view");
    expect(within(liveView).getByRole("heading", { name: "Tren Superior A" })).toBeDefined();
    expect(within(liveView).getByText("FUERZA")).toBeDefined();
    expect(within(liveView).getByText("Rutina de tu plan")).toBeDefined();
    expect(within(liveView).getByText("Descanso · 01:28")).toBeDefined();
    expect(within(liveView).getByTestId("live-gym-progress").textContent).toBe("0/16 series");

    // Rest timer controls
    fireEvent.click(within(liveView).getByRole("button", { name: "-15s" }));
    expect(within(liveView).getByText("Descanso · 01:13")).toBeDefined();
    fireEvent.click(within(liveView).getByRole("button", { name: "Saltar" }));
    expect(within(liveView).getByText("Descanso · 00:00")).toBeDefined();

    // Closed stepper adjustments + toggle set checkmark + add set
    fireEvent.click(
      within(liveView).getByRole("button", {
        name: "Sumar peso serie 1 de Press de banca con barra",
      }),
    );
    expect(within(liveView).getByText("82,5")).toBeDefined();

    const set1Toggle = within(liveView).getByRole("button", {
      name: "Completar serie 1 de Press de banca con barra",
    });
    expect(set1Toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(set1Toggle);
    expect(set1Toggle.getAttribute("aria-pressed")).toBe("true");
    expect(within(liveView).getByTestId("live-gym-progress").textContent).toBe("1/16 series");

    // Completing a set restarts the rest at the exercise's full recovery time (120 s) and runs it
    expect(within(liveView).getByText("Descanso · 02:00")).toBeDefined();
    expect(within(liveView).getByRole("button", { name: "Pausar descanso" })).toBeDefined();

    // Un-checking the set does not touch the running rest
    fireEvent.click(within(liveView).getByRole("button", { name: "-15s" }));
    expect(within(liveView).getByText("Descanso · 01:45")).toBeDefined();
    fireEvent.click(set1Toggle);
    expect(set1Toggle.getAttribute("aria-pressed")).toBe("false");
    expect(within(liveView).getByText("Descanso · 01:45")).toBeDefined();
    fireEvent.click(set1Toggle);
    expect(within(liveView).getByText("Descanso · 02:00")).toBeDefined();
    expect(within(liveView).getByTestId("live-gym-progress").textContent).toBe("1/16 series");

    // Add a set to the first exercise
    const [firstAddSetButton] = within(liveView).getAllByRole("button", {
      name: "+ Añadir serie",
    });
    expect(firstAddSetButton).toBeDefined();
    if (firstAddSetButton) {
      fireEvent.click(firstAddSetButton);
    }
    expect(within(liveView).getByTestId("live-gym-progress").textContent).toBe("1/17 series");

    // Switch routine directly inside Live Gym
    fireEvent.click(within(liveView).getByRole("button", { name: /Elegir otra rutina/i }));
    const picker = within(phone).getByRole("dialog", { name: "Elegir otra rutina" });
    fireEvent.click(within(picker).getByRole("button", { name: /Fuerza Funcional Propia/i }));
    expect(
      within(liveView).getByRole("heading", { name: "Fuerza Funcional Propia" }),
    ).toBeDefined();
    expect(within(liveView).getByTestId("live-gym-progress").textContent).toBe("0/14 series");

    // Check 1 set in the new routine and finish with closed sRPE 8
    fireEvent.click(
      within(liveView).getByRole("button", {
        name: "Completar serie 1 de Swing con pesa rusa",
      }),
    );
    expect(within(liveView).getByTestId("live-gym-progress").textContent).toBe("1/14 series");

    assertNoFreeTextOrEmojis(container);

    fireEvent.click(within(liveView).getByRole("button", { name: "Finalizar" }));
    const finishDialog = within(phone).getByRole("dialog", { name: "Finalizar entrenamiento" });
    fireEvent.click(within(finishDialog).getByRole("button", { name: "8" }));
    fireEvent.click(within(finishDialog).getByRole("button", { name: "Guardar sesión" }));

    // Displays Summary_Gimnasio_PostSesion before returning to Entreno
    expect(within(phone).queryByTestId("live-gym-view")).toBeNull();
    const postSummary = within(phone).getByTestId("post-gym-summary-detail");
    expect(within(postSummary).getByText("Fuerza Funcional Propia")).toBeDefined();
    expect(within(postSummary).getByText(/sRPE 8/)).toBeDefined();
    fireEvent.click(within(postSummary).getByRole("button", { name: "Volver a Entreno" }));

    // Returns to Entreno and logs completed gym session in MockStoreContext
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(within(phone).getByText("sRPE 8")).toBeDefined();
    expect(
      within(rightGuide).getByText(/Gimnasio completado: Fuerza Funcional Propia/i),
    ).toBeDefined();

    // Collapsible recent session activity pill appears on Resumen
    const navTablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });
    fireEvent.click(within(navTablist).getByRole("tab", { name: "Resumen" }));
    const activityToggle = within(phone).getByRole("button", {
      name: /Actividad reciente de esta sesión/i,
    });
    expect(activityToggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(activityToggle);
    expect(activityToggle.getAttribute("aria-expanded")).toBe("true");
    expect(within(phone).getByText(/Gimnasio completado: Fuerza Funcional Propia/i)).toBeDefined();
    assertNoFreeTextOrEmojis(container);
  });

  it("fatigue_veto on Entreno and Tab_03d: shows Ajustado por seguridad and unchanged stored plan label", () => {
    const { container } = render(<ShowcaseShell initialScenarioId="fatigue_veto" />);
    const phone = screen.getByTestId("phone-frame");
    const tablist = within(phone).getByRole("tablist", { name: "Navegación principal móvil" });

    fireEvent.click(within(tablist).getByRole("tab", { name: "Entreno" }));
    expect(within(phone).getByText("Ajustado por seguridad")).toBeDefined();
    expect(within(phone).getByText("Plan guardado sin cambios: Series 5×800 m")).toBeDefined();
    expect(within(phone).getByText("Rodaje suave Z2 · 30 min")).toBeDefined();
    expect(phone.textContent?.toLowerCase()).not.toContain("mesociclo");

    // Open Tab_03d and verify honest veto representation
    fireEvent.click(within(phone).getByRole("button", { name: /Ver 4 sem/i }));
    const planDialog = within(phone).getByRole("dialog", { name: "Plan de 4 semanas" });
    expect(within(planDialog).getAllByText("Ajustado por seguridad").length).toBeGreaterThanOrEqual(
      1,
    );
    expect(
      within(planDialog).getByText("Plan guardado: Series 5×800 m (sin cambios)"),
    ).toBeDefined();
    expect(planDialog.textContent?.toLowerCase()).not.toContain("mesociclo");
    assertNoFreeTextOrEmojis(container);
  });
});
