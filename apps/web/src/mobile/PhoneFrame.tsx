import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { PHONE_FRAME_HEIGHT, PHONE_FRAME_WIDTH } from "./shellLayout";
import type { MobileTab } from "./types";

interface PhoneFrameProps {
  activeTab: MobileTab;
  onSelectTab: (tab: MobileTab) => void;
  hideTabBar?: boolean;
  scrollResetKey?: string;
  mode?: "framed" | "native";
  topBar?: ReactNode;
  drawerOverlay?: ReactNode;
  onFocusChange?: (focused: boolean) => void;
  children: ReactNode;
}

const TAB_ITEMS: ReadonlyArray<{ id: MobileTab; label: string }> = [
  { id: "resumen", label: "Resumen" },
  { id: "salud", label: "Salud" },
  { id: "entreno", label: "Entreno" },
  { id: "nutricion", label: "Nutrición" },
];

function TabIcon({ tab, active }: { tab: MobileTab; active: boolean }) {
  const strokeColor = active ? "var(--color-domain-running-ink)" : "var(--color-text-secondary)";

  switch (tab) {
    case "resumen":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M4.5 10.8L12 4.5L19.5 10.8V18.8C19.5 19.4 19 19.8 18.4 19.8H14.5V14.5H9.5V19.8H5.6C5 19.8 4.5 19.4 4.5 18.8V10.8Z"
            stroke={strokeColor}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "salud":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M12 20.5C12 20.5 4.5 15.6 4.5 9.8C4.5 7.2 6.5 5.2 9 5.2C10.5 5.2 11.4 6 12 6.9C12.6 6 13.5 5.2 15 5.2C17.5 5.2 19.5 7.2 19.5 9.8C19.5 15.6 12 20.5 12 20.5Z"
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "entreno":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <circle cx="15" cy="5.5" r="2" fill={strokeColor} />
          <path
            d="M12.5 9.5L9.5 12L12.5 14.5L11 19.5M12.5 9.5L16.5 11.5L19 9.5M12.5 9.5L9 9.5L6.5 12M12.5 14.5L16 18.5"
            stroke={strokeColor}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "nutricion":
      return (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M12 19.5C7.8 19.5 4.5 16.3 4.5 12.2C4.5 8.1 7.8 5 12 5C16.2 5 19.5 8.1 19.5 12.2C19.5 16.3 16.2 19.5 12 19.5Z"
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M12 5C12.2 3.6 13.3 2.5 14.8 2.5"
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

function StatusBar() {
  return (
    <div
      className="pointer-events-none relative z-30 flex h-12 shrink-0 items-center justify-between px-6 pt-2 text-text-primary"
      aria-hidden="true"
    >
      <span className="tabular-nums text-[13.5px] font-semibold tracking-tight">9:41</span>

      {/* Dynamic Island */}
      <div className="absolute top-2.5 left-1/2 h-[28px] w-[112px] -translate-x-1/2 rounded-full bg-text-primary" />

      {/* Signal, Wi-Fi, Battery SVG icons */}
      <div className="flex items-center gap-1.5">
        <svg width="16" height="11" viewBox="0 0 16 11" fill="none" aria-hidden="true">
          <rect x="0.5" y="7" width="2.5" height="3.5" rx="0.8" fill="currentColor" />
          <rect x="4.5" y="5" width="2.5" height="5.5" rx="0.8" fill="currentColor" />
          <rect x="8.5" y="2.8" width="2.5" height="7.7" rx="0.8" fill="currentColor" />
          <rect x="12.5" y="0.5" width="2.5" height="10" rx="0.8" fill="currentColor" />
        </svg>
        <svg width="15" height="11" viewBox="0 0 15 11" fill="none" aria-hidden="true">
          <path
            d="M1.2 3.5C4.8 0.3 10.2 0.3 13.8 3.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M3.6 6.2C5.8 4.2 9.2 4.2 11.4 6.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="7.5" cy="9.2" r="1.2" fill="currentColor" />
        </svg>
        <svg width="24" height="12" viewBox="0 0 24 12" fill="none" aria-hidden="true">
          <rect
            x="0.75"
            y="1"
            width="19.5"
            height="10"
            rx="2.6"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <rect x="2.6" y="2.8" width="14.5" height="6.4" rx="1.2" fill="currentColor" />
          <path d="M21.8 4.2V7.8" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
        </svg>
      </div>
    </div>
  );
}

function PhoneTabBar({
  activeTab,
  onSelectTab,
  hideTabBar,
  isNative,
}: {
  activeTab: MobileTab;
  onSelectTab: (tab: MobileTab) => void;
  hideTabBar: boolean;
  isNative: boolean;
}) {
  if (hideTabBar) {
    if (isNative) {
      return (
        <div className="phone-safe-bottom-only shrink-0 bg-surface-canvas" aria-hidden="true" />
      );
    }
    return (
      <div className="shrink-0 bg-surface-canvas px-4 pt-1 pb-2.5" aria-hidden="true">
        <div className="flex justify-center">
          <div className="h-[4.5px] w-[134px] rounded-full bg-text-tertiary/45" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`shrink-0 bg-gradient-to-t from-surface-canvas via-surface-canvas/95 to-transparent px-4 pt-1 ${
        isNative ? "phone-safe-bottom" : "pb-2"
      }`}
    >
      <nav aria-label="Navegación principal móvil">
        <div
          role="tablist"
          aria-label="Navegación principal móvil"
          className="grid grid-cols-4 gap-1 rounded-[28px] border border-border-hairline bg-surface-card/95 p-1.5 shadow-[0_6px_20px_rgba(28,28,30,0.06)] backdrop-blur-md"
        >
          {TAB_ITEMS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-[22px] py-1.5 text-[10.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink ${
                  isActive
                    ? "bg-domain-running/12 font-semibold text-domain-running-ink"
                    : "font-medium text-text-secondary hover:bg-surface-subtle"
                }`}
              >
                <TabIcon tab={tab.id} active={isActive} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Home indicator only inside simulated iPhone bezel */}
      {!isNative && (
        <div className="mt-2.5 flex justify-center" aria-hidden="true">
          <div className="h-[4.5px] w-[124px] rounded-full bg-text-tertiary/45" />
        </div>
      )}
    </div>
  );
}

export function PhoneFrame({
  activeTab,
  onSelectTab,
  hideTabBar = false,
  scrollResetKey,
  mode = "framed",
  topBar,
  drawerOverlay,
  onFocusChange,
  children,
}: PhoneFrameProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollResetKey === undefined) return;
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [scrollResetKey]);

  useEffect(() => {
    const frameEl = frameRef.current;
    if (!frameEl || !onFocusChange) return;

    const handleEnter = () => onFocusChange(true);
    const handleLeave = () => onFocusChange(false);
    const handleFocusIn = () => onFocusChange(true);
    const handleFocusOut = (event: FocusEvent) => {
      if (!frameEl.contains(event.relatedTarget as Node | null)) {
        onFocusChange(false);
      }
    };

    frameEl.addEventListener("pointerenter", handleEnter);
    frameEl.addEventListener("pointerleave", handleLeave);
    frameEl.addEventListener("focusin", handleFocusIn);
    frameEl.addEventListener("focusout", handleFocusOut);
    return () => {
      frameEl.removeEventListener("pointerenter", handleEnter);
      frameEl.removeEventListener("pointerleave", handleLeave);
      frameEl.removeEventListener("focusin", handleFocusIn);
      frameEl.removeEventListener("focusout", handleFocusOut);
    };
  }, [onFocusChange]);

  const isNative = mode === "native";
  const screenStyle = {
    "--phone-top-inset": isNative ? "12px" : "52px",
  } as CSSProperties;

  if (isNative) {
    return (
      <div
        ref={frameRef}
        data-testid="phone-frame"
        data-phone-mode="native"
        className="phone-screen-contain relative flex h-dvh w-full flex-col overflow-hidden bg-surface-canvas"
      >
        {topBar}

        <div
          data-testid="phone-screen"
          style={screenStyle}
          className="phone-screen-contain phone-safe-x relative flex min-h-0 flex-1 flex-col overflow-hidden bg-surface-canvas"
        >
          {/* Scrollable native mobile viewport */}
          <div
            ref={scrollContainerRef}
            data-testid="phone-scroll-container"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-4"
          >
            {children}
          </div>

          <PhoneTabBar
            activeTab={activeTab}
            onSelectTab={onSelectTab}
            hideTabBar={hideTabBar}
            isNative
          />
        </div>

        {drawerOverlay}
      </div>
    );
  }

  return (
    <div
      ref={frameRef}
      data-testid="phone-frame"
      data-phone-mode="framed"
      style={{
        width: `${PHONE_FRAME_WIDTH}px`,
        height: `${PHONE_FRAME_HEIGHT}px`,
      }}
      className="shrink-0"
    >
      {/* Hardware outer bezel preserving exact 390×844 screen aspect ratio */}
      <div className="flex h-full w-full flex-col rounded-[50px] bg-text-primary p-[10px] shadow-[0_24px_60px_rgba(28,28,30,0.18)] ring-1 ring-text-primary/80">
        <div
          data-testid="phone-screen"
          style={screenStyle}
          className="phone-screen-contain relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[40px] bg-surface-canvas"
        >
          <StatusBar />

          {/* Scrollable mobile viewport */}
          <div
            ref={scrollContainerRef}
            data-testid="phone-scroll-container"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-4"
          >
            {children}
          </div>

          <PhoneTabBar
            activeTab={activeTab}
            onSelectTab={onSelectTab}
            hideTabBar={hideTabBar}
            isNative={false}
          />
        </div>
      </div>
    </div>
  );
}
