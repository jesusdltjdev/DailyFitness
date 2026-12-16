import { expect, test } from "@playwright/test";
import { openShowcase, selectTab } from "./helpers";

test("Entreno shows the running card and the gym card together, without a pager", async ({
  page,
}) => {
  const phone = await openShowcase(page);
  await selectTab(phone, "Entreno");

  await expect(phone.getByRole("button", { name: "Empezar entrenamiento" })).toBeVisible();
  await expect(phone.getByRole("button", { name: "Elegir otra rutina" })).toBeVisible();
  await expect(phone.getByRole("button", { name: /Ir a la sesión/ })).toHaveCount(0);
});
