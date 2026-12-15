import { expect, test } from "@playwright/test";
import { assertClosedInputsAndNoEmojis, openShowcase, selectTab, trackErrors } from "./helpers";

// The demo showcase pins "today" to a strength day (Sáb 5 dic) with a second gym session, so the
// brief card on slide 2 is deterministic and never depends on the real weekday.

test.describe("Live Gym flow", () => {
  test("brief card -> log a set -> rest timer -> finish -> summary -> Volver", async ({ page }) => {
    const errors = trackErrors(page);
    const phone = await openShowcase(page);
    await selectTab(phone, "Entreno");

    await phone.getByRole("button", { name: "Ir a la sesión 2 de 2" }).click();
    await expect(phone.getByTestId("entreno-gym-brief-card")).toBeVisible();
    await phone.getByRole("button", { name: "Empezar entrenamiento" }).click();

    const live = phone.getByTestId("live-gym-view");
    await expect(live).toBeVisible();
    const progress = live.getByTestId("live-gym-progress");
    await expect(progress).toHaveText(/^0\/\d+ series$/);

    // Log one set: the counter moves from 0 to 1.
    await live
      .getByRole("button", { name: "Completar serie 1 de Press de banca con barra" })
      .click();
    await expect(progress).toHaveText(/^1\/\d+ series$/);

    // Rest timer: adjusting by +15 s changes the countdown; play/pause toggles its label.
    const timer = live
      .getByRole("group", { name: "Temporizador de descanso" })
      .or(live.getByLabel("Temporizador de descanso"));
    const clock = timer.getByText(/Descanso · \d+:\d{2}/);
    await expect(clock).toBeVisible();
    await timer
      .getByRole("button", { name: "Pausar descanso" })
      .or(timer.getByRole("button", { name: "Iniciar descanso" }))
      .click();
    const paused = timer.getByRole("button", { name: /Iniciar descanso|Pausar descanso/ });
    const label = await paused.getAttribute("aria-label");
    const before = await clock.textContent();
    await timer.getByRole("button", { name: "+15s" }).click();
    await expect(clock).not.toHaveText(before ?? "");
    await paused.click();
    await expect(paused).not.toHaveAttribute("aria-label", label ?? "");
    await assertClosedInputsAndNoEmojis(page);

    // Finish with a closed sRPE and land on the summary, then go back to Entreno.
    await live.getByRole("button", { name: "Finalizar" }).click();
    const finish = phone.getByRole("dialog", { name: "Finalizar entrenamiento" });
    await finish.getByRole("button", { name: "7", exact: true }).click();
    await finish.getByRole("button", { name: "Guardar sesión" }).click();

    const summary = phone.getByTestId("post-gym-summary-detail");
    await expect(summary).toBeVisible();
    await expect(summary.getByText(/sRPE 7/)).toBeVisible();
    await summary.getByRole("button", { name: "Volver a Entreno" }).click();
    await expect(phone.getByRole("heading", { name: "Entrenamiento" })).toBeVisible();

    errors.assertNoErrors();
  });

  test("Volver from Live Gym leaves without saving a session", async ({ page }) => {
    const phone = await openShowcase(page);
    await selectTab(phone, "Entreno");
    await phone.getByRole("button", { name: "Ir a la sesión 2 de 2" }).click();
    await phone.getByRole("button", { name: "Empezar entrenamiento" }).click();
    await expect(phone.getByTestId("live-gym-view")).toBeVisible();

    await phone
      .getByRole("button", { name: /Volver/ })
      .first()
      .click();
    await expect(phone.getByTestId("live-gym-view")).toHaveCount(0);
    await expect(phone.getByRole("heading", { name: "Entrenamiento" })).toBeVisible();
    await expect(phone.getByTestId("post-gym-summary-detail")).toHaveCount(0);
  });
});
