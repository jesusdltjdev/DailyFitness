import { expect, test } from "@playwright/test";
import { assertClosedInputsAndNoEmojis, openShowcase, selectTab, trackErrors } from "./helpers";

test.describe("Demo tabs live dashboard reads (CU-01, RF-01)", () => {
  test("reads real GET /api/v1/users/{id}/dashboard data across all 4 demo scenarios and tabs", async ({
    page,
  }) => {
    const errors = trackErrors(page);

    const optimoPromise = page.waitForResponse(
      (res) => res.url().endsWith("/api/v1/users/demo-optimo/dashboard") && res.status() === 200,
    );
    const phone = await openShowcase(page);
    await optimoPromise;

    // 1. demo-optimo: Resumen, Salud, Nutrición
    await expect(phone.getByTestId("fitness-score-value")).toHaveText("88");
    await expect(phone.getByText("7 h 52 m")).toBeVisible();
    await expect(phone.getByText("Eficiencia 91%")).toBeVisible();

    await selectTab(phone, "Salud");
    await expect(phone.getByText("Hoy, 5 dic")).toBeVisible();
    await expect(phone.getByText("7 h 52 m")).toBeVisible();
    await expect(phone.getByText("1,08 · Óptima")).toBeVisible();

    await selectTab(phone, "Nutrición");
    await expect(phone.getByText(/2\.?247 kcal/)).toBeVisible();
    await expect(phone.getByText(/Base 1\.?767/)).toBeVisible();
    await expect(phone.locator("[aria-current='date']")).toHaveText("S");

    // 2. demo-fatiga: VHR crítica, sueño corto, pico de carga
    const selector = page.getByLabel("Selector de escenarios demo");
    const fatigaPromise = page.waitForResponse(
      (res) => res.url().endsWith("/api/v1/users/demo-fatiga/dashboard") && res.status() === 200,
    );
    await selector.getByRole("button", { name: /Sofía · Veto de seguridad/ }).click();
    await fatigaPromise;

    await expect(phone.getByTestId("fitness-score-value")).toHaveText("45");
    await expect(phone.getByText("4 h 28 m")).toBeVisible();
    await selectTab(phone, "Salud");
    await expect(phone.getByText("1,56 · Pico de carga")).toBeVisible();
    await expect(phone.getByText("Elevada (+9 lpm)")).toBeVisible();

    // 3. demo-doble: doble sesión + combustible
    const doblePromise = page.waitForResponse(
      (res) => res.url().endsWith("/api/v1/users/demo-doble/dashboard") && res.status() === 200,
    );
    await selector.getByRole("button", { name: /Marcos · Cambio moderado/ }).click();
    await doblePromise;

    await expect(phone.getByTestId("fitness-score-value")).toHaveText("82");
    await expect(phone.getByText("7 h 11 m")).toBeVisible();
    await selectTab(phone, "Nutrición");
    await expect(phone.getByText(/2\.?847 kcal/)).toBeVisible();

    // 4. demo-inicio: principiante 5K
    const inicioPromise = page.waitForResponse(
      (res) => res.url().endsWith("/api/v1/users/demo-inicio/dashboard") && res.status() === 200,
    );
    await selector.getByRole("button", { name: /Elena · Sesión no realizada/ }).click();
    await inicioPromise;

    await expect(phone.getByText("7 h 20 m")).toBeVisible();
    await expect(phone.getByText("Eficiencia 88%")).toBeVisible();

    const storageKeys = await page.evaluate(() => ({
      local: window.localStorage.length,
      session: window.sessionStorage.length,
    }));
    expect(storageKeys).toEqual({ local: 0, session: 0 });

    await assertClosedInputsAndNoEmojis(page);
    errors.assertNoErrors();
  });

  test("shows honest Spanish error card without stale mock numbers on 503 and recovers on Reintentar", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    let shouldFail = true;
    await page.route("**/api/v1/users/demo-optimo/dashboard", async (route) => {
      if (shouldFail) {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ detail: "SERVICE_UNAVAILABLE" }),
        });
        return;
      }
      await route.continue();
    });

    const phone = await openShowcase(page);
    const alert = phone.getByTestId("dashboard-error-card");
    await expect(alert).toBeVisible();
    await expect(alert.getByText("No se pudieron cargar los datos del perfil")).toBeVisible();
    // Never renders stale mock numbers on failure
    await expect(phone.getByText("Estado físico")).toHaveCount(0);
    await expect(phone.getByText("7 h 48 m")).toHaveCount(0);

    // Salud & Nutrición also show the honest error card instead of mock numbers
    await selectTab(phone, "Salud");
    await expect(phone.getByTestId("dashboard-error-card")).toBeVisible();
    await expect(phone.getByText("Carga y ACWR")).toHaveCount(0);

    await selectTab(phone, "Nutrición");
    await expect(phone.getByTestId("dashboard-error-card")).toBeVisible();
    await expect(phone.getByText("Presupuesto de hoy")).toHaveCount(0);

    // Retry from Nutrición recovers live dashboard data
    shouldFail = false;
    const retryPromise = page.waitForResponse(
      (res) => res.url().endsWith("/api/v1/users/demo-optimo/dashboard") && res.status() === 200,
    );
    await phone.getByRole("button", { name: "Reintentar" }).click();
    await retryPromise;

    await expect(phone.getByTestId("dashboard-error-card")).toHaveCount(0);
    await expect(phone.getByText("Presupuesto de hoy")).toBeVisible();
    await expect(phone.getByText(/2\.?247 kcal/)).toBeVisible();

    await selectTab(phone, "Resumen");
    await expect(phone.getByTestId("fitness-score-value")).toHaveText("88");

    await assertClosedInputsAndNoEmojis(page);
    expect(pageErrors, "unexpected uncaught page errors").toEqual([]);
  });
});
