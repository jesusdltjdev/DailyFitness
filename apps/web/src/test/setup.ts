import { type ComponentType, createElement, type LazyExoticComponent } from "react";
import { beforeAll, vi } from "vitest";

/**
 * Screens are code-split with React.lazy in production. In unit tests we resolve them eagerly so
 * existing synchronous assertions keep working: the loader starts at creation and `beforeAll`
 * waits for every loader started while the test file's imports were evaluated.
 */
const pendingLoads: Promise<unknown>[] = [];

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  function eagerLazy<P extends object>(
    load: () => Promise<{ default: ComponentType<P> }>,
  ): LazyExoticComponent<ComponentType<P>> {
    let resolved: ComponentType<P> | null = null;
    pendingLoads.push(
      load().then((module) => {
        resolved = module.default;
      }),
    );
    const Eager = (props: P) => {
      if (!resolved) throw new Error("lazy screen used before its module finished loading");
      return createElement(resolved, props);
    };
    return Eager as unknown as LazyExoticComponent<ComponentType<P>>;
  }
  return { ...actual, default: { ...actual, lazy: eagerLazy }, lazy: eagerLazy };
});

beforeAll(async () => {
  await Promise.all(pendingLoads);
});

// Date-independence proof: `VITEST_FAKE_NOW=2026-12-07T10:00:00 pnpm vitest run` freezes only `Date`
// (timers stay real) so the whole suite can be replayed on any weekday.
const fakeNow = process.env.VITEST_FAKE_NOW;
if (fakeNow) {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(fakeNow) });
}
