export type ShellLayoutMode = "mobile" | "tablet" | "desktop";

/** Canonical iPhone screen dimensions (390×844, aspect ratio ~0.4621). */
export const PHONE_SCREEN_WIDTH = 390;
export const PHONE_SCREEN_HEIGHT = 844;

/** Hardware bezel thickness around the framed screen on tablet & desktop. */
export const PHONE_BEZEL_PX = 10;
export const PHONE_FRAME_WIDTH = PHONE_SCREEN_WIDTH + PHONE_BEZEL_PX * 2;
export const PHONE_FRAME_HEIGHT = PHONE_SCREEN_HEIGHT + PHONE_BEZEL_PX * 2;

export const MOBILE_MAX_WIDTH = 480;
export const DESKTOP_MIN_WIDTH = 1024;
export const PHONE_STAGE_MARGIN_PX = 12;
export const MIN_PHONE_SCALE = 0.35;
export const MAX_PHONE_SCALE = 1.3;

/**
 * Classifies the viewport into:
 * - "mobile": native fullscreen app without bezel (width <= 480px or touch-only device)
 * - "tablet": framed scaled phone alongside a single combined side panel (481..1023px)
 * - "desktop": framed scaled phone centered between scenario selector & active guide (>= 1024px)
 */
export function resolveShellLayoutMode(
  viewportWidth: number,
  isTouchOnlyDevice: boolean,
): ShellLayoutMode {
  if (viewportWidth <= MOBILE_MAX_WIDTH || isTouchOnlyDevice) {
    return "mobile";
  }
  if (viewportWidth < DESKTOP_MIN_WIDTH) {
    return "tablet";
  }
  return "desktop";
}

/**
 * Computes a uniform scale factor so the framed 390×844 iPhone keeps its exact
 * aspect ratio and fits completely inside the available stage width AND height
 * with sensible breathing room.
 */
export function computePhoneScale(availWidth: number, availHeight: number): number {
  const usableWidth = Math.max(1, availWidth - PHONE_STAGE_MARGIN_PX * 2);
  const usableHeight = Math.max(1, availHeight - PHONE_STAGE_MARGIN_PX * 2);
  const rawScale = Math.min(usableWidth / PHONE_FRAME_WIDTH, usableHeight / PHONE_FRAME_HEIGHT);
  if (!Number.isFinite(rawScale) || rawScale <= 0) {
    return 1;
  }
  return Math.min(MAX_PHONE_SCALE, Math.max(MIN_PHONE_SCALE, rawScale));
}

/**
 * Estimates initial phone stage dimensions before ResizeObserver fires so
 * first paint and JSDOM tests have accurate layout geometry immediately.
 */
export function estimateStageSize(
  viewportWidth: number,
  viewportHeight: number,
  mode: ShellLayoutMode,
): { width: number; height: number } {
  const headerAndPaddingH = 80;
  const height = Math.max(240, viewportHeight - headerAndPaddingH);

  if (mode === "desktop") {
    const sidePanelWidth = viewportWidth >= 1400 ? 336 : viewportWidth >= 1200 ? 304 : 272;
    const horizontalChrome = sidePanelWidth * 2 + 96;
    return {
      width: Math.max(200, viewportWidth - horizontalChrome),
      height,
    };
  }

  if (mode === "tablet") {
    const sidePanelWidth = Math.min(296, Math.max(216, Math.round(viewportWidth * 0.36)));
    const horizontalChrome = sidePanelWidth + 56;
    return {
      width: Math.max(200, viewportWidth - horizontalChrome),
      height,
    };
  }

  return { width: viewportWidth, height: viewportHeight };
}

/**
 * Detects touch-only mobile devices (no hover capability + coarse primary pointer)
 * without misclassifying desktop/laptop computers that happen to have touchscreens.
 */
export function detectTouchOnlyDevice(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
}
