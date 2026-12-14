import { describe, expect, it } from "vitest";
import {
  computePhoneScale,
  estimateStageSize,
  MAX_PHONE_SCALE,
  MIN_PHONE_SCALE,
  PHONE_FRAME_HEIGHT,
  PHONE_FRAME_WIDTH,
  PHONE_STAGE_MARGIN_PX,
  resolveShellLayoutMode,
} from "../shellLayout";

describe("shellLayout (responsive phone shell geometry)", () => {
  it("classifies mobile, tablet, desktop, and touch-only viewports cleanly", () => {
    expect(resolveShellLayoutMode(320, false)).toBe("mobile");
    expect(resolveShellLayoutMode(390, false)).toBe("mobile");
    expect(resolveShellLayoutMode(480, false)).toBe("mobile");

    expect(resolveShellLayoutMode(481, false)).toBe("tablet");
    expect(resolveShellLayoutMode(768, false)).toBe("tablet");
    expect(resolveShellLayoutMode(1023, false)).toBe("tablet");

    expect(resolveShellLayoutMode(1024, false)).toBe("desktop");
    expect(resolveShellLayoutMode(1280, false)).toBe("desktop");
    expect(resolveShellLayoutMode(1440, false)).toBe("desktop");

    // Touch-only devices always receive the native mobile shell regardless of width
    expect(resolveShellLayoutMode(768, true)).toBe("mobile");
    expect(resolveShellLayoutMode(1024, true)).toBe("mobile");
  });

  it("computes uniform phone scale fitting both width and height from 600px to 1200px tall", () => {
    const viewports = [
      { width: 1024, height: 600, mode: "desktop" as const },
      { width: 1280, height: 640, mode: "desktop" as const },
      { width: 1440, height: 900, mode: "desktop" as const },
      { width: 1440, height: 1200, mode: "desktop" as const },
      { width: 768, height: 1024, mode: "tablet" as const },
      { width: 520, height: 760, mode: "tablet" as const },
    ];

    for (const vp of viewports) {
      const stage = estimateStageSize(vp.width, vp.height, vp.mode);
      const scale = computePhoneScale(stage.width, stage.height);
      expect(scale).toBeGreaterThanOrEqual(MIN_PHONE_SCALE);
      expect(scale).toBeLessThanOrEqual(MAX_PHONE_SCALE);

      // Scaled device never exceeds the usable stage box in either dimension
      expect(PHONE_FRAME_WIDTH * scale).toBeLessThanOrEqual(
        stage.width - PHONE_STAGE_MARGIN_PX * 2 + 0.5,
      );
      expect(PHONE_FRAME_HEIGHT * scale).toBeLessThanOrEqual(
        stage.height - PHONE_STAGE_MARGIN_PX * 2 + 0.5,
      );
    }
  });

  it("scales up on tall monitors and clamps safely to min/max bounds", () => {
    const tallScale = computePhoneScale(800, 1140);
    expect(tallScale).toBeGreaterThan(1);
    expect(tallScale).toBeLessThanOrEqual(MAX_PHONE_SCALE);

    const tinyScale = computePhoneScale(120, 200);
    expect(tinyScale).toBe(MIN_PHONE_SCALE);

    const hugeScale = computePhoneScale(4000, 4000);
    expect(hugeScale).toBe(MAX_PHONE_SCALE);
  });
});
