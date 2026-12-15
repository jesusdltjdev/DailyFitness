import { test as base } from "@playwright/test";

/** Frozen browser "now": Saturday 2026-12-05 10:00 Madrid, the demo API's `as_of` day. */
export const FIXED_NOW = new Date("2026-12-05T09:00:00Z");

/** Playwright `test` whose pages never see the real date or weekday. */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.clock.setFixedTime(FIXED_NOW);
    await use(context);
  },
});

export { expect } from "@playwright/test";
