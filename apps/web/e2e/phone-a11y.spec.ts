import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./fixtures";
import { openShowcase, selectTab } from "./helpers";

const BLOCKING_IMPACTS = ["serious", "critical"];

/**
 * Runs axe (WCAG 2.x A/AA + best practices) on the current page and fails on serious/critical
 * violations. Set A11Y_REPORT=1 to print every violation (all impacts) without failing, for audits.
 */
async function expectNoBlockingViolations(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
    .analyze();
  if (process.env.A11Y_REPORT) {
    for (const v of violations) {
      console.log(
        `[a11y] ${screen} | ${v.impact} | ${v.id} | ${v.nodes.length} nodes | ${v.nodes
          .slice(0, 2)
          .map((n) => n.target.join(" "))
          .join(" ; ")}`,
      );
    }
  }
  if (process.env.A11Y_REPORT) {
    return;
  }
  const blocking = violations
    .filter((v) => v.impact && BLOCKING_IMPACTS.includes(v.impact))
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
  expect(blocking, `serious/critical axe violations on "${screen}"`).toEqual([]);
}

async function advanceBriefing(phone: Locator, toSlide: number) {
  await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();
  const progress = phone.getByRole("progressbar");
  for (let slide = 2; slide <= toSlide; slide += 1) {
    await phone.getByRole("button", { name: "Siguiente" }).click();
    await expect(progress).toHaveAttribute("aria-valuenow", String(slide));
  }
}

test.use({ reducedMotion: "reduce" });

test.describe("axe on the phone showcase (serious/critical must be 0)", () => {
  test("scenario selector and the four tabs", async ({ page }) => {
    const phone = await openShowcase(page);
    await expectNoBlockingViolations(page, "shell + Resumen");
    for (const tab of ["Entreno", "Nutrición", "Salud", "Resumen"]) {
      await selectTab(phone, tab);
      await expectNoBlockingViolations(page, `tab ${tab}`);
    }
  });

  test("onboarding steps and race-date modal", async ({ page }) => {
    const phone = await openShowcase(page, /Onboarding \(8 pasos\)/);
    await expectNoBlockingViolations(page, "onboarding 1");
    await phone.getByRole("button", { name: "Empezar configuración" }).click();
    await expectNoBlockingViolations(page, "onboarding 2");
    await phone.getByRole("button", { name: /Híbrido \(Running \+ Fuerza\)/ }).click();
    await phone.getByRole("button", { name: "Continuar" }).click();
    await phone.getByRole("button", { name: /10K/ }).click();
    await phone.getByRole("button", { name: /Fecha objetivo/ }).click();
    await expect(phone.getByRole("dialog", { name: "Fecha de la carrera" })).toBeVisible();
    await expectNoBlockingViolations(page, "race date modal");
  });

  test("plan sheet, Live Gym and finish dialog", async ({ page }) => {
    const phone = await openShowcase(page);
    await selectTab(phone, "Entreno");
    await phone.getByRole("button", { name: /Ver 4 sem/ }).click();
    await expect(phone.getByRole("dialog", { name: "Plan de 4 semanas" })).toBeVisible();
    await expectNoBlockingViolations(page, "4-week plan sheet");
    await page.keyboard.press("Escape");
    await expect(phone.getByRole("dialog", { name: "Plan de 4 semanas" })).toHaveCount(0);

    await phone.getByRole("button", { name: "Empezar entrenamiento" }).click();
    await expect(phone.getByTestId("live-gym-view")).toBeVisible();
    await expectNoBlockingViolations(page, "Live Gym");
    await phone.getByRole("button", { name: "Finalizar" }).click();
    await expect(phone.getByRole("dialog", { name: "Finalizar entrenamiento" })).toBeVisible();
    await expectNoBlockingViolations(page, "Live Gym finish dialog");
  });

  test("briefing slides, Evidence Drawer and alternative activity modal", async ({ page }) => {
    const phone = await openShowcase(page, /Sofía · Veto de seguridad/);
    await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();
    for (let slide = 1; slide <= 4; slide += 1) {
      await expectNoBlockingViolations(page, `briefing slide ${slide}`);
      await phone.getByRole("button", { name: "Siguiente" }).click();
    }
    await expect(phone.getByTestId("coach-recommendation-card")).toBeVisible();
    await expectNoBlockingViolations(page, "briefing decision slide");
    await phone.getByRole("button", { name: "Ver evidencia utilizada" }).click();
    await expect(phone.getByRole("dialog", { name: "Evidencia utilizada" })).toBeVisible();
    await expectNoBlockingViolations(page, "Evidence Drawer");
    await phone.getByRole("button", { name: "Cerrar", exact: true }).click();
    await phone.getByRole("button", { name: "Siguiente" }).click();
    await phone.getByRole("button", { name: "Hacer otra cosa" }).click();
    await expectNoBlockingViolations(page, "alternative activity modal");
  });

  test("missed session slide", async ({ page }) => {
    const phone = await openShowcase(page, /Elena · Sesión no realizada/);
    await advanceBriefing(phone, 6);
    await expect(phone.getByTestId("missed-session-reallocated")).toBeVisible();
    await expectNoBlockingViolations(page, "missed session slide");
  });

  test("profile hub and training config", async ({ page }) => {
    const phone = await openShowcase(page);
    await phone.getByRole("button", { name: "Perfil y ajustes" }).click();
    await expectNoBlockingViolations(page, "profile hub");
    await phone.getByRole("button", { name: /Entrenamiento y zonas FC/ }).click();
    await expect(phone.getByRole("heading", { name: "Entrenamiento" })).toBeVisible();
    await expectNoBlockingViolations(page, "training config");
  });
});

/** Opens a dialog from the keyboard, checks the focus trap, then Escape closes and focus returns. */
async function expectKeyboardContract(page: Page, opener: Locator, dialog: Locator) {
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  const isFocusInside = () => dialog.evaluate((el) => el.contains(document.activeElement));
  expect(await isFocusInside(), "focus moves into the dialog on open").toBe(true);
  for (let i = 0; i < 14; i += 1) {
    await page.keyboard.press("Tab");
    expect(await isFocusInside(), `Tab #${i + 1} stays inside the dialog`).toBe(true);
  }
  await page.keyboard.press("Shift+Tab");
  expect(await isFocusInside(), "Shift+Tab stays inside the dialog").toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener, "focus returns to the opener").toBeFocused();
}

test.describe("keyboard contract of sheets and modals", () => {
  test("4-week plan sheet, Live Gym finish and routine picker", async ({ page }) => {
    const phone = await openShowcase(page);
    await selectTab(phone, "Entreno");
    await expectKeyboardContract(
      page,
      phone.getByRole("button", { name: /Ver 4 sem/ }),
      phone.getByRole("dialog", { name: "Plan de 4 semanas" }),
    );
    await expectKeyboardContract(
      page,
      phone.getByRole("button", { name: "Elegir otra rutina" }),
      phone.getByRole("dialog", { name: "Elegir otra rutina" }),
    );
    await phone.getByRole("button", { name: "Empezar entrenamiento" }).click();
    await expectKeyboardContract(
      page,
      phone.getByRole("button", { name: "Finalizar" }),
      phone.getByRole("dialog", { name: "Finalizar entrenamiento" }),
    );
  });

  test("nutrition goal and weight log modals", async ({ page }) => {
    const phone = await openShowcase(page);
    await selectTab(phone, "Nutrición");
    await expectKeyboardContract(
      page,
      phone.getByRole("button", { name: "Ajustar meta nutricional" }),
      phone.getByRole("dialog", { name: "Meta nutricional" }),
    );
    await expectKeyboardContract(
      page,
      phone.getByRole("button", { name: /Registrar peso/ }),
      phone.getByRole("dialog", { name: "Registrar peso" }),
    );
  });

  test("race date modal in onboarding", async ({ page }) => {
    const phone = await openShowcase(page, /Onboarding \(8 pasos\)/);
    await phone.getByRole("button", { name: "Empezar configuración" }).click();
    await phone.getByRole("button", { name: /Híbrido \(Running \+ Fuerza\)/ }).click();
    await phone.getByRole("button", { name: "Continuar" }).click();
    await phone.getByRole("button", { name: /10K/ }).click();
    await expectKeyboardContract(
      page,
      phone.getByRole("button", { name: /Fecha objetivo/ }),
      phone.getByRole("dialog", { name: "Fecha de la carrera" }),
    );
  });

  test("Evidence Drawer and alternative activity modal", async ({ page }) => {
    const phone = await openShowcase(page, /Sofía · Veto de seguridad/);
    await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();
    for (let slide = 1; slide <= 4; slide += 1) {
      await phone.getByRole("button", { name: "Siguiente" }).click();
    }
    await expectKeyboardContract(
      page,
      phone.getByRole("button", { name: "Ver evidencia utilizada" }),
      phone.getByRole("dialog", { name: "Evidencia utilizada" }),
    );
    await phone.getByRole("button", { name: "Siguiente" }).click();
    await expectKeyboardContract(
      page,
      phone.getByRole("button", { name: "Hacer otra cosa" }),
      phone.getByRole("dialog"),
    );
  });
});

test.describe("reduced motion", () => {
  test("no CSS animation or transition runs while prefers-reduced-motion is reduce", async ({
    page,
  }) => {
    const phone = await openShowcase(page, /Sofía · Veto de seguridad/);
    await phone.getByRole("button", { name: "Briefing de hoy", exact: true }).click();
    await phone.getByRole("button", { name: "Siguiente" }).click();
    const running = await page.evaluate(() =>
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.playState === "running" &&
            Number(animation.effect?.getTiming().duration ?? 0) > 1,
        )
        .map((animation) => animation.effect?.getTiming().duration),
    );
    expect(running, "running animations under reduced motion").toEqual([]);
  });
});

/** Enabled controls whose hit area (box or ::after extension) is below 44x44 CSS px. */
async function undersizedControls(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button, a[href], select, summary, [role=tab]")]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && !(el as HTMLButtonElement).disabled;
      })
      .map((el) => {
        // Count the ::after hit-area extension (the hit-area utility and compact links use it).
        const after = getComputedStyle(el, "::after");
        const extra = after.position === "absolute" ? after : null;
        const box = el.getBoundingClientRect();
        const width = Math.max(box.width, Number.parseFloat(extra?.width ?? "0"));
        const height = Math.max(box.height, Number.parseFloat(extra?.height ?? "0"));
        const name = el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 30);
        return { name, width: Math.round(width), height: Math.round(height) };
      })
      .filter(({ width, height }) => width < 44 || height < 44)
      .map(({ name, width, height }) => `${name} ${width}x${height}`),
  );
}

test.describe("touch targets (native 390x844 layout)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("every enabled control on the four tabs is at least 44x44 CSS px", async ({ page }) => {
    await page.goto("/");
    const undersized = new Set<string>();
    for (const tab of ["Resumen", "Entreno", "Nutrición", "Salud"]) {
      await page.getByRole("tab", { name: tab, exact: true }).click();
      for (const item of await undersizedControls(page)) undersized.add(`${tab}: ${item}`);
    }
    expect([...undersized], "controls under 44x44").toEqual([]);
  });

  test("Live Gym, plan sheet, briefing, Evidence Drawer and nutrition modals reach 44x44", async ({
    page,
  }) => {
    const phone = await openShowcase(page);
    const undersized = new Set<string>();
    const check = async (screen: string) => {
      for (const item of await undersizedControls(page)) undersized.add(`${screen}: ${item}`);
    };

    await selectTab(phone, "Entreno");
    await phone.getByRole("button", { name: /Ver 4 sem/ }).click();
    await expect(phone.getByRole("dialog", { name: "Plan de 4 semanas" })).toBeVisible();
    await check("plan sheet");
    await page.keyboard.press("Escape");

    await phone.getByRole("button", { name: "Empezar entrenamiento" }).click();
    await expect(phone.getByTestId("live-gym-view")).toBeVisible();
    await check("Live Gym");
    await phone
      .getByRole("button", { name: /Volver/ })
      .first()
      .click();

    await selectTab(phone, "Nutrición");
    await phone.getByRole("button", { name: "Ajustar meta nutricional" }).click();
    await check("nutrition goal modal");
    await phone.getByRole("button", { name: "Cancelar" }).click();

    await selectTab(phone, "Resumen");
    await advanceBriefing(phone, 5);
    await phone
      .getByTestId("coach-recommendation-card")
      .getByRole("button", { name: "Ver evidencia utilizada" })
      .click();
    await expect(phone.getByRole("dialog", { name: "Evidencia utilizada" })).toBeVisible();
    await check("briefing + Evidence Drawer");

    expect([...undersized], "controls under 44x44").toEqual([]);
  });

  test("onboarding steps keep 44x44 chips and steppers", async ({ page }) => {
    const phone = await openShowcase(page);
    await page.getByRole("button", { name: "Menú" }).click();
    await page
      .getByRole("dialog", { name: "Menú de escenarios demo" })
      .getByRole("button", { name: /Onboarding \(8 pasos\)/ })
      .click();
    const undersized = new Set<string>();
    await phone.getByRole("button", { name: "Empezar configuración" }).click();
    for (let step = 2; step <= 8; step += 1) {
      for (const item of await undersizedControls(page)) undersized.add(`step ${step}: ${item}`);
      if (step < 8) await phone.getByRole("button", { name: "Continuar" }).click();
    }
    expect([...undersized], "controls under 44x44").toEqual([]);
  });
});
