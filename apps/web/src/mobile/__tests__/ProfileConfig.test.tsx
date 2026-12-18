import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { version as APP_VERSION } from "../../../package.json";
import { mockDataSource, type PhoneDataSource } from "../data";
import {
  createInitialMockState,
  createMockStoreReducer,
  MockStoreProvider,
} from "../MockStoreContext";
import { LEGAL_NOTICE } from "../profile/PrivacyAccountDetail";
import { LOGOUT_NOTICE } from "../profile/ProfileHubOverlay";
import { TrainingConfigOverlay } from "../profile/TrainingConfigOverlay";
import { ShowcaseShell } from "../ShowcaseShell";
import { MOBILE_AI_NOTICE, type OnboardingPayload } from "../types";

// Matches Unicode emoji presentation / pictographic code points.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

const PROFILE_ROWS = [
  "Apple Salud / Dispositivos",
  "Google Calendar",
  "Entrenamiento y zonas FC",
  "Meta nutricional",
  "Resumen semanal",
  "Unidades",
  "Notificaciones",
  "Apariencia",
  "Exportar mis datos",
  "Política de privacidad y términos",
  "Eliminar cuenta",
] as const;

afterEach(() => {
  cleanup();
});

function assertNoFreeTextOrEmojis(container: HTMLElement) {
  expect(container.querySelectorAll("textarea").length).toBe(0);
  expect(container.querySelectorAll('input[type="text"], input:not([type])').length).toBe(0);
  expect(EMOJI_PATTERN.test(container.textContent ?? "")).toBe(false);
}

function openProfileHub() {
  const view = render(
    <ShowcaseShell initialScenarioId="hybrid_optimal" dataSource={mockDataSource} />,
  );
  const phone = screen.getByTestId("phone-frame");
  fireEvent.click(within(phone).getByRole("button", { name: "Perfil y ajustes" }));
  return { ...view, phone, hub: within(phone).getByTestId("profile-hub") };
}

function hubRow(phone: HTMLElement, name: RegExp) {
  return within(within(phone).getByTestId("profile-hub")).getByRole("button", { name });
}

function backToHub(phone: HTMLElement) {
  fireEvent.click(within(phone).getByRole("button", { name: "Volver a Perfil y ajustes" }));
  expect(within(phone).getByTestId("profile-hub")).toBeDefined();
}

describe("Profile hub (Hub_Perfil_Ajustes)", () => {
  it("lists all 11 rows with live trailing values, no tab bar and no inline dropdowns", async () => {
    const { container, phone, hub } = openProfileHub();

    expect(within(hub).getByRole("heading", { name: "Perfil y ajustes" })).toBeDefined();
    expect(within(hub).getByText("Carlos")).toBeDefined();
    expect(within(hub).getByText("carlos@ejemplo.com")).toBeDefined();
    expect(within(hub).getByText("Atleta híbrido")).toBeDefined();
    for (const label of PROFILE_ROWS) {
      expect(within(hub).getByText(label)).toBeDefined();
    }
    expect(within(hub).getByText("5 días/sem")).toBeDefined();
    expect(await within(hub).findByText(/Mantenimiento · 2\.?247 kcal/)).toBeDefined();
    expect(within(hub).getByText("Métrico · km, kg, kcal")).toBeDefined();
    expect(within(hub).getByText("07:30 Briefing")).toBeDefined();
    expect(within(phone).queryByRole("tablist")).toBeNull();
    expect(hub.querySelectorAll("[aria-expanded]").length).toBe(1);

    // Apariencia is informational only.
    expect(within(hub).queryByRole("button", { name: /Apariencia/ })).toBeNull();
    expect(within(hub).getByText("Modo claro")).toBeDefined();
    assertNoFreeTextOrEmojis(container);

    // The footer shows the single release version from package.json, never a hardcoded one.
    expect(within(hub).getByText(`DailyFitness v${APP_VERSION}`)).toBeDefined();

    const logout = within(hub).getByRole("button", { name: "Cerrar sesión" });
    fireEvent.click(logout);
    expect(logout.getAttribute("aria-expanded")).toBe("true");
    expect(within(hub).getByRole("status").textContent).toBe(LOGOUT_NOTICE);

    fireEvent.click(within(hub).getByRole("button", { name: "Volver a Resumen" }));
    expect(within(phone).queryByTestId("profile-hub")).toBeNull();
    expect(await within(phone).findByText("Constancia semanal")).toBeDefined();
  });

  it("opens the Meta nutricional modal and syncs the new goal with Perfil and Nutrición", async () => {
    const { phone, hub } = openProfileHub();
    await within(hub).findByText(/Mantenimiento · 2\.?247 kcal/);
    fireEvent.click(hubRow(phone, /Meta nutricional/));

    const dialog = screen.getByRole("dialog", { name: "Meta nutricional" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Volumen/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar meta nutricional" }));
    expect(screen.queryByRole("dialog", { name: "Meta nutricional" })).toBeNull();
    expect(within(phone).getByText(/Volumen · 2\.?497 kcal/)).toBeDefined();

    fireEvent.click(within(phone).getByRole("button", { name: "Volver a Resumen" }));
    fireEvent.click(within(phone).getByRole("tab", { name: "Nutrición" }));
    expect(within(phone).getAllByText(/Volumen/).length).toBeGreaterThan(0);
  });

  it("resets the phone scroll to the top when pushing a settings detail", () => {
    const { phone } = openProfileHub();
    const scroller = within(phone).getByTestId("profile-hub").parentElement as HTMLElement;
    scroller.scrollTop = 420;
    fireEvent.click(hubRow(phone, /Resumen semanal/));
    expect(scroller.scrollTop).toBe(0);
    scroller.scrollTop = 300;
    backToHub(phone);
    expect(scroller.scrollTop).toBe(0);
  });
});

describe("Settings detail screens", () => {
  it("Detail_Resumen_Semanal shows the canonical week, metrics, rhythm and Art. 50 notice", () => {
    const { container, phone } = openProfileHub();
    fireEvent.click(hubRow(phone, /Resumen semanal/));
    const detail = within(phone).getByTestId("weekly-summary-detail");

    expect(within(detail).getByRole("heading", { name: "Resumen semanal" })).toBeDefined();
    expect(within(detail).getByText("Semana del 30 nov al 6 dic")).toBeDefined();
    expect(within(detail).getAllByText("Fitness Score medio").length).toBeGreaterThan(0);
    expect(within(detail).getByText("38,4 km")).toBeDefined();
    expect(within(detail).getByText("7h 20m sueño")).toBeDefined();
    expect(within(detail).getByText("Balance +220 kcal")).toBeDefined();
    expect(within(detail).getByText("5 sesiones")).toBeDefined();
    expect(
      within(detail).getAllByRole("listitem", { name: /: (running|gimnasio|descanso)$/ }),
    ).toHaveLength(7);
    expect(within(detail).getByText(MOBILE_AI_NOTICE)).toBeDefined();

    fireEvent.click(within(detail).getByRole("button", { name: "Compartir resumen" }));
    expect(within(detail).getByRole("status").textContent).toMatch(/no se envía nada/);
    assertNoFreeTextOrEmojis(container);
    backToHub(phone);
  });

  it("Detail_Conexiones_Salud opens from both health rows and the calendar switch updates the hub", () => {
    const { container, phone } = openProfileHub();
    fireEvent.click(hubRow(phone, /Apple Salud \/ Dispositivos/));
    let detail = within(phone).getByTestId("health-connections-detail");
    expect(within(detail).getByRole("heading", { name: "Conexiones" })).toBeDefined();
    expect(within(detail).getByText("Última lectura: hoy 07:14")).toBeDefined();
    expect(within(detail).getByText("Peso y composición")).toBeDefined();

    fireEvent.click(within(detail).getByRole("button", { name: "Conectar Garmin" }));
    expect(within(detail).getByRole("status").textContent).toMatch(/no se conecta en la demo/);
    assertNoFreeTextOrEmojis(container);
    backToHub(phone);

    fireEvent.click(hubRow(phone, /Google Calendar/));
    detail = within(phone).getByTestId("health-connections-detail");
    const calendar = within(detail).getByRole("switch", { name: "Sincronizar Google Calendar" });
    expect(calendar.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(calendar);
    expect(calendar.getAttribute("aria-checked")).toBe("false");
    backToHub(phone);
    expect(hubRow(phone, /Google Calendar/).textContent).toMatch(/Desactivado/);
  });

  it("Detail_Unidades_Notificaciones uses closed selectors and updates the hub trailing values", () => {
    const { container, phone } = openProfileHub();
    fireEvent.click(hubRow(phone, /Unidades/));
    const detail = within(phone).getByTestId("units-notifications-detail");
    expect(within(detail).getByRole("heading", { name: "Preferencias" })).toBeDefined();
    expect(within(detail).getByText("Sistema métrico")).toBeDefined();

    const distance = within(detail).getByRole("group", { name: "Distancia" });
    fireEvent.click(within(distance).getByRole("button", { name: "mi" }));
    expect(within(distance).getByRole("button", { name: "mi" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(within(detail).getByText("Personalizado")).toBeDefined();

    fireEvent.click(
      within(detail).getByRole("button", { name: /Hora del resumen matutino: 07:30/ }),
    );
    const sheet = within(phone).getByRole("dialog", { name: "Resumen matutino" });
    fireEvent.click(within(sheet).getByRole("button", { name: "08:00" }));
    expect(within(phone).queryByRole("dialog", { name: "Resumen matutino" })).toBeNull();

    const quiet = within(detail).getByRole("switch", { name: "Horas de silencio" });
    fireEvent.click(quiet);
    expect(quiet.getAttribute("aria-checked")).toBe("false");
    assertNoFreeTextOrEmojis(container);

    backToHub(phone);
    expect(within(phone).getByText("Personalizado · mi, kg, kcal")).toBeDefined();
    expect(within(phone).getByText("08:00 Briefing")).toBeDefined();

    fireEvent.click(hubRow(phone, /Notificaciones/));
    fireEvent.click(within(phone).getByRole("switch", { name: "Resumen matutino" }));
    backToHub(phone);
    expect(within(phone).getByText("Briefing desactivado")).toBeDefined();
  });

  it("Detail_Privacidad_Export_Borrar exports, shows the legal notice and guards deletion with closed confirmations", () => {
    const { container, phone } = openProfileHub();
    fireEvent.click(hubRow(phone, /Exportar mis datos/));
    const detail = within(phone).getByTestId("privacy-account-detail");
    expect(within(detail).getByRole("heading", { name: "Privacidad y datos" })).toBeDefined();
    expect(within(detail).getByText(LEGAL_NOTICE)).toBeDefined();

    const formats = within(detail).getByRole("group", { name: "Formato de exportación" });
    fireEvent.click(within(formats).getByRole("button", { name: /CSV/ }));
    fireEvent.click(within(detail).getByRole("button", { name: "Generar exportación" }));
    expect(within(detail).getByRole("status").textContent).toMatch(
      /CSV \(hoja de cálculo\) preparada/,
    );

    fireEvent.click(within(detail).getByRole("button", { name: /Política de privacidad/ }));
    expect(within(detail).getByText(/conforme al RGPD, con minimización/)).toBeDefined();

    fireEvent.click(within(detail).getByRole("button", { name: "Eliminar mi cuenta" }));
    const sheet = within(phone).getByRole("dialog", { name: "Confirmar eliminación" });
    const confirm = within(sheet).getByRole("button", { name: "Eliminar definitivamente" });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    assertNoFreeTextOrEmojis(container);
    expect(sheet.querySelectorAll("input, textarea").length).toBe(0);

    fireEvent.click(within(sheet).getByRole("button", { name: /Entiendo que se borrarán/ }));
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(sheet).getByRole("button", { name: /Face ID/ }));
    expect((confirm as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(confirm);
    expect(within(phone).queryByRole("dialog", { name: "Confirmar eliminación" })).toBeNull();
    expect(within(detail).getByText(/perfiles de demostración están protegidos/)).toBeDefined();

    backToHub(phone);
    for (const row of [/Política de privacidad y términos/, /Eliminar cuenta/]) {
      fireEvent.click(hubRow(phone, row));
      expect(within(phone).getByTestId("privacy-account-detail")).toBeDefined();
      backToHub(phone);
    }
  });
});

async function completeOnboardingToProfileHub() {
  const view = render(<ShowcaseShell initialScenarioId="onboarding" dataSource={mockDataSource} />);
  const phone = screen.getByTestId("phone-frame");
  fireEvent.click(within(phone).getByRole("button", { name: "Empezar configuración" }));
  fireEvent.click(within(phone).getByRole("button", { name: /Híbrido \(Running \+ Fuerza\)/i }));
  fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 3/8 Objetivo
  fireEvent.click(within(phone).getByRole("button", { name: /10K/i }));
  fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 4/8 Disponibilidad
  fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 5/8 Datos básicos
  fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 6/8 Nivel
  fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 7/8 Volumen
  fireEvent.click(within(phone).getByRole("button", { name: "Continuar" })); // -> 8/8 Permisos
  fireEvent.click(within(phone).getByRole("button", { name: "Crear plan inicial" }));
  await waitFor(() => {
    expect(within(phone).getByTestId("state-01-calibration")).toBeDefined();
  });
  fireEvent.click(within(phone).getByRole("button", { name: "Perfil y ajustes" }));
  return { ...view, phone, hub: within(phone).getByTestId("profile-hub") };
}

describe("Training config (Detail_Config_Entrenamiento · CU-11)", () => {
  it("renders read-only for demo profiles and blocks mutations", () => {
    const { container, phone } = openProfileHub();
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    fireEvent.click(hubRow(phone, /Entrenamiento y zonas FC/));
    const config = within(phone).getByTestId("training-config");
    expect(config.getAttribute("data-readonly")).toBe("true");
    expect(within(config).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(within(config).getByTestId("training-config-readonly-banner")).toBeDefined();
    expect(within(config).getByText("Perfil de demostración en solo lectura")).toBeDefined();
    expect(within(config).getByText("Z5")).toBeDefined();
    expect(within(config).getByText("FC máx. 190 lpm")).toBeDefined();
    expect(within(config).getByText("Modo Gimnasio en Vivo")).toBeDefined();
    expect(within(config).getByText(new RegExp(MOBILE_AI_NOTICE))).toBeDefined();

    // Guardar and all CU-11 controls are disabled for demo profiles
    expect(
      (within(config).getByRole("button", { name: "Guardar" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    const runFocus = within(config).getByRole("button", { name: "Correr" }) as HTMLButtonElement;
    expect(runFocus.disabled).toBe(true);
    fireEvent.click(runFocus);
    expect(runFocus.getAttribute("aria-pressed")).toBe("false");

    const goalRow = within(config).getByRole("button", {
      name: "Meta del plan 10K",
    }) as HTMLButtonElement;
    expect(goalRow.disabled).toBe(true);
    fireEvent.click(goalRow);
    expect(within(phone).queryByRole("dialog", { name: "Meta del plan" })).toBeNull();

    const gymSwitch = within(config).getByRole("switch", {
      name: "Acceso a gimnasio",
    }) as HTMLButtonElement;
    expect(gymSwitch.disabled).toBe(true);
    fireEvent.click(gymSwitch);
    expect(gymSwitch.getAttribute("aria-checked")).toBe("true");

    expect(within(rightGuide).queryByText(/Configuración actualizada/)).toBeNull();
    assertNoFreeTextOrEmojis(container);
    expect((container.textContent ?? "").toLowerCase()).not.toContain("mesociclo");
  });

  it("edits all CU-11 closed choices on a user-created plan and confirms back to Perfil and Entreno", async () => {
    const { container, phone } = await completeOnboardingToProfileHub();
    const rightGuide = screen.getByLabelText("Guía de prueba del escenario activo");

    fireEvent.click(hubRow(phone, /Entrenamiento y zonas FC/));
    const config = within(phone).getByTestId("training-config");
    expect(config.getAttribute("data-readonly")).toBe("false");
    expect(within(config).queryByTestId("training-config-readonly-banner")).toBeNull();

    // Closed choices only (RF-05: zero input / textarea)
    expect(config.querySelectorAll("input, textarea").length).toBe(0);

    // Focus chips
    const focus = within(config).getByRole("group", { name: "Enfoque principal" });
    fireEvent.click(within(focus).getByRole("button", { name: "Correr" }));
    expect(within(focus).getByRole("button", { name: "Correr" }).getAttribute("aria-pressed")).toBe(
      "true",
    );

    // Weekday circles (add Martes -> 5 days/sem)
    const tuesday = within(config).getByRole("button", { name: "Martes (M)" });
    expect(tuesday.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(tuesday);
    expect(tuesday.getAttribute("aria-pressed")).toBe("true");
    expect(within(config).getByText("5 días/sem")).toBeDefined();

    // Goal via closed option sheet: 10K -> Media maratón
    fireEvent.click(within(config).getByRole("button", { name: "Meta del plan 10K" }));
    const goalSheet = within(phone).getByRole("dialog", { name: "Meta del plan" });
    fireEvent.click(within(goalSheet).getByRole("button", { name: "Media maratón" }));
    expect(
      within(config).getByRole("button", { name: "Meta del plan Media maratón" }),
    ).toBeDefined();

    // Race date via the shared RaceDateModal
    fireEvent.click(within(config).getByRole("button", { name: /Fecha de carrera/ }));
    const dialog = within(phone).getByRole("dialog", { name: "Fecha de la carrera" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Domingo, 25 abr 2027" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar fecha" }));
    expect(within(phone).queryByRole("dialog", { name: "Fecha de la carrera" })).toBeNull();
    expect(within(config).getByText("25 abr 2027")).toBeDefined();

    // Gym access OFF
    const gym = within(config).getByRole("switch", { name: "Acceso a gimnasio" });
    fireEvent.click(gym);
    expect(gym.getAttribute("aria-checked")).toBe("false");
    assertNoFreeTextOrEmojis(container);

    // Confirm triggers async plan rebuild via PhoneDataSource and returns to Perfil
    fireEvent.click(within(config).getByRole("button", { name: "Guardar" }));
    await waitFor(() => {
      expect(within(phone).getByTestId("profile-hub")).toBeDefined();
    });
    expect(within(phone).getByText("5 días/sem")).toBeDefined();
    expect(within(phone).getByText("Corredor")).toBeDefined();
    expect(
      within(rightGuide).getAllByText(/Configuración actualizada: Media maratón \(21K\), 5 días/)
        .length,
    ).toBeGreaterThan(0);

    // Entreno hides the gym card and shows the new goal and date
    fireEvent.click(within(phone).getByRole("button", { name: "Volver a Resumen" }));
    fireEvent.click(within(phone).getByRole("tab", { name: "Entreno" }));
    expect(within(phone).getByRole("heading", { name: "Entrenamiento" })).toBeDefined();
    expect(within(phone).getByText(/Objetivo Media maratón \(21K\) · 25 abr 2027/)).toBeDefined();
    expect(within(phone).queryByRole("button", { name: "Empezar entrenamiento" })).toBeNull();
    assertNoFreeTextOrEmojis(container);
  });

  it("never lets the athlete deselect the last training day and keeps the long-run day valid", async () => {
    const { phone } = await completeOnboardingToProfileHub();
    fireEvent.click(hubRow(phone, /Entrenamiento y zonas FC/));
    const config = within(phone).getByTestId("training-config");

    for (const name of ["Lunes (L)", "Miércoles (X)", "Sábado (S)"]) {
      fireEvent.click(within(config).getByRole("button", { name }));
    }
    const friday = within(config).getByRole("button", { name: "Viernes (V)" });
    expect(within(config).getByText("1 día/sem")).toBeDefined();
    fireEvent.click(friday);
    expect(friday.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(within(config).getByRole("button", { name: "Día de tirada larga Viernes" }));
    const sheet = within(phone).getByRole("dialog", { name: "Día de tirada larga" });
    const options = within(sheet).getAllByRole("button", { pressed: true });
    expect(options).toHaveLength(1);
    expect(options[0]?.textContent).toBe("Viernes");
    expect(within(sheet).getAllByRole("button")).toHaveLength(2); // Cancelar + Viernes
  });

  it("confirm calls PhoneDataSource.previewColdStartPlan on the data seam and blocks demo reducer mutations", async () => {
    const previewSpy = vi.fn((payload: OnboardingPayload) =>
      mockDataSource.previewColdStartPlan(payload),
    );
    const fakeSource: PhoneDataSource = {
      ...mockDataSource,
      previewColdStartPlan: previewSpy,
    };

    // Demo reducer guard: never calls previewColdStartPlan for demo profiles
    const demoReducer = createMockStoreReducer(fakeSource);
    const demoState = createInitialMockState("hybrid_optimal", fakeSource);
    const unchanged = demoReducer(demoState, {
      type: "UPDATE_TRAINING_CONFIG",
      patch: { goal: "marathon" },
    });
    expect(unchanged).toBe(demoState);
    expect(previewSpy).not.toHaveBeenCalled();

    // Editable TrainingConfigOverlay calls previewColdStartPlan on confirm
    render(
      <MockStoreProvider initialScenarioId="onboarding" dataSource={fakeSource}>
        <TrainingConfigOverlay />
      </MockStoreProvider>,
    );

    const config = screen.getByTestId("training-config");
    fireEvent.click(within(config).getByRole("button", { name: "Correr" }));
    fireEvent.click(within(config).getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(previewSpy).toHaveBeenCalledOnce();
    });
    expect(previewSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        focus: "run",
      }),
    );
  });
});
