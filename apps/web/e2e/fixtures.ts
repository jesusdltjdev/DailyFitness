import { test as base } from "@playwright/test";

/** Frozen browser "now": Saturday 2026-12-05 10:00 Madrid, the demo API's `as_of` day. */
export const FIXED_NOW = new Date("2026-12-05T09:00:00Z");

/**
 * Playwright `test` whose pages never see the real date or weekday.
 *
 * Use it only in specs that do not send the browser's "today" to the live API: the plan
 * preview rejects a client date more than one day away from the server's, so specs that
 * onboard against FastAPI (data-views, phone-main-flow, phone-error-states,
 * training-and-gym) use the plain Playwright `test` and keep tolerant assertions.
 */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.clock.setFixedTime(FIXED_NOW);
    await use(context);
  },
});

export { expect } from "@playwright/test";
