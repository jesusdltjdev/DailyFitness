import { expect, type Page } from "@playwright/test";

export interface MainViewSpec {
  nav: string;
  heading: string;
}

export const MAIN_VIEWS: readonly MainViewSpec[] = [
  { nav: "Resumen", heading: "Resumen" },
  { nav: "Salud", heading: "Salud" },
  { nav: "Entreno", heading: "Entrenamiento" },
  { nav: "Calendario", heading: "Calendario del plan" },
  { nav: "Carreras", heading: "Carreras" },
  { nav: "Nutrición", heading: "Nutrición" },
  { nav: "Daily Briefing", heading: "Daily Briefing" },
  { nav: "Historial", heading: "Historial y resumen semanal" },
  { nav: "Gimnasio en vivo", heading: "Gimnasio en vivo" },
  { nav: "Coach IA", heading: "Coach IA y evidencia" },
  { nav: "Perfil y conexiones", heading: "Perfil y conexiones" },
];

// 1x1 transparent PNG used to stub OSM map tiles in automated tests so CI never hits public tile servers.
const STUB_TILE_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

/** Fulfils OSM tile requests locally during E2E runs and records requested tile URLs. */
export async function stubOsmTiles(page: Page): Promise<string[]> {
  const requested: string[] = [];
  await page.route("https://tile.openstreetmap.org/**", (route) => {
    requested.push(route.request().url());
    return route.fulfill({
      status: 200,
      contentType: "image/png",
      body: STUB_TILE_PNG,
    });
  });
  return requested;
}

export function trackErrors(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  return {
    assertNoErrors() {
      expect(pageErrors, "unexpected uncaught page errors").toEqual([]);
      expect(consoleErrors, "unexpected console.error messages").toEqual([]);
    },
  };
}

export async function ensureMenuOpen(page: Page) {
  const menuToggle = page.getByRole("button", { name: "Menú", exact: true });
  if (await menuToggle.isVisible()) {
    const expanded = await menuToggle.getAttribute("aria-expanded");
    if (expanded !== "true") {
      await menuToggle.click();
    }
  }
}

export async function selectProfile(page: Page, profileId: string) {
  await ensureMenuOpen(page);
  const selector = page.getByLabel("Perfil fisiológico");
  const label = (
    (await selector.locator(`option[value="${profileId}"]`).textContent()) ?? ""
  ).trim();
  await selector.selectOption(profileId);
  await expect(page.getByText(`Perfil activo: ${label}`)).toBeVisible();
  // Wait for dashboard data date to appear so async dashboard loading has settled.
  await expect(page.getByText(/Datos del /)).toBeVisible();
}

export async function openView(page: Page, navLabel: string, expectedHeading: string) {
  const menuToggle = page.getByRole("button", { name: "Menú", exact: true });
  const isMobileMenu = await menuToggle.isVisible();
  if (isMobileMenu && (await menuToggle.getAttribute("aria-expanded")) !== "true") {
    await menuToggle.click();
  }
  const nav = page.getByRole("navigation", { name: "Navegación principal" });
  const button = nav.getByRole("button", { name: navLabel, exact: true });
  await button.click();
  if (isMobileMenu) {
    await expect(menuToggle).toHaveAttribute("aria-expanded", "false");
  } else {
    await expect(button).toHaveAttribute("aria-current", "page");
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(expectedHeading);
}

/** Waits until any transient "Cargando…" notice inside `<main>` is gone. */
export async function waitForViewReady(page: Page) {
  await expect(page.locator("main").getByText(/^Cargando/)).toHaveCount(0);
}
