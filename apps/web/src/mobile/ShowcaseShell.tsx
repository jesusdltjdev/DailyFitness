import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { apiDataSource, type PhoneDataSource } from "./data";
import { MockStoreProvider, useMockStore } from "./MockStoreContext";
import { PhoneFrame } from "./PhoneFrame";
import { PhoneScreenContent } from "./PhoneScreenContent";
import { DEMO_SCENARIO_IDS, getScenarioMetadata } from "./scenarios";
import {
  computePhoneScale,
  detectTouchOnlyDevice,
  estimateStageSize,
  PHONE_FRAME_HEIGHT,
  PHONE_FRAME_WIDTH,
  resolveShellLayoutMode,
  type ShellLayoutMode,
} from "./shellLayout";
import { AboutProject } from "./tour/AboutProject";
import { TourLaptopEntry, TourMobileEntry, TourMobileSheet } from "./tour/ShowcaseTour";
import { useShowcaseTour } from "./tour/useShowcaseTour";
import { type AccentTone, MOBILE_AI_NOTICE, type ScenarioId, SESSION_ONLY_NOTICE } from "./types";

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function DailyFitnessMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <circle
        cx="14"
        cy="14"
        r="10.5"
        stroke="var(--color-domain-running)"
        strokeWidth="3"
        strokeDasharray="19 48"
        strokeLinecap="round"
      />
      <circle
        cx="14"
        cy="14"
        r="10.5"
        stroke="var(--color-domain-strength)"
        strokeWidth="3"
        strokeDasharray="19 48"
        strokeDashoffset="-22"
        strokeLinecap="round"
      />
      <circle
        cx="14"
        cy="14"
        r="10.5"
        stroke="var(--color-domain-nutrition)"
        strokeWidth="3"
        strokeDasharray="19 48"
        strokeDashoffset="-44"
        strokeLinecap="round"
      />
    </svg>
  );
}

function getToneClasses(tone: AccentTone, isSelected: boolean) {
  if (isSelected) {
    return {
      card: "border-domain-running-ink bg-domain-running/10 ring-1 ring-domain-running-ink/30",
      avatar: "bg-domain-running-ink text-surface-card",
      badge: "bg-domain-running-ink text-surface-card",
      subtitle: "text-domain-running-ink",
    };
  }

  switch (tone) {
    case "hr":
      return {
        card: "border-transparent bg-surface-subtle/80 hover:border-border-hairline hover:bg-surface-subtle",
        avatar: "bg-surface-card text-macro-protein",
        badge: "bg-surface-card text-macro-protein",
        subtitle: "text-macro-protein",
      };
    case "strength":
      return {
        card: "border-transparent bg-surface-subtle/80 hover:border-border-hairline hover:bg-surface-subtle",
        avatar: "bg-surface-card text-domain-strength-ink",
        badge: "bg-surface-card text-domain-strength-ink",
        subtitle: "text-domain-strength-ink",
      };
    case "nutrition":
      return {
        card: "border-transparent bg-surface-subtle/80 hover:border-border-hairline hover:bg-surface-subtle",
        avatar: "bg-surface-card text-domain-nutrition-ink",
        badge: "bg-surface-card text-domain-nutrition-ink",
        subtitle: "text-domain-nutrition-ink",
      };
    default:
      return {
        card: "border-transparent bg-surface-subtle/80 hover:border-border-hairline hover:bg-surface-subtle",
        avatar: "bg-surface-card text-domain-running-ink",
        badge: "bg-surface-card text-domain-running-ink",
        subtitle: "text-domain-running-ink",
      };
  }
}

function readViewportMetrics() {
  if (typeof window === "undefined") {
    return { width: 1280, height: 800, isTouchOnly: false };
  }
  return {
    width: window.innerWidth || 1280,
    height: window.innerHeight || 800,
    isTouchOnly: detectTouchOnlyDevice(),
  };
}

function useShellLayout(): {
  layoutMode: ShellLayoutMode;
  stageRef: RefObject<HTMLElement | null>;
  phoneScale: number;
} {
  const [viewport, setViewport] = useState(readViewportMetrics);
  const layoutMode = resolveShellLayoutMode(viewport.width, viewport.isTouchOnly);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>(() =>
    estimateStageSize(viewport.width, viewport.height, layoutMode),
  );
  const stageRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleResize = () => {
      const next = readViewportMetrics();
      setViewport(next);
      const nextMode = resolveShellLayoutMode(next.width, next.isTouchOnly);
      const stageEl = stageRef.current;
      if (stageEl && nextMode !== "mobile") {
        const rect = stageEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setStageSize({ width: rect.width, height: rect.height });
          return;
        }
      }
      setStageSize(estimateStageSize(next.width, next.height, nextMode));
    };

    window.addEventListener("resize", handleResize);

    const pointerQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(hover: none) and (pointer: coarse)")
        : null;
    pointerQuery?.addEventListener?.("change", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      pointerQuery?.removeEventListener?.("change", handleResize);
    };
  }, []);

  useEffect(() => {
    if (layoutMode === "mobile") return;
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const updateFromRect = () => {
      const rect = stageEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    updateFromRect();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        setStageSize({ width, height });
      }
    });
    observer.observe(stageEl);

    return () => {
      observer.disconnect();
    };
  }, [layoutMode]);

  const phoneScale = computePhoneScale(stageSize.width, stageSize.height);

  return { layoutMode, stageRef, phoneScale };
}

function ScenarioSelectorSection({
  activeScenarioId,
  onSelectScenario,
  compact = false,
}: {
  activeScenarioId: ScenarioId;
  onSelectScenario: (scenarioId: ScenarioId) => void;
  compact?: boolean;
}) {
  const onboardingMeta = getScenarioMetadata("onboarding");
  const isOnboardingSelected = activeScenarioId === "onboarding";

  return (
    <section aria-label="Selector de escenarios demo">
      <div>
        <h2 className="text-[16px] font-bold text-text-primary">Escenarios demo</h2>
        <p className="mt-0.5 text-[12px] text-text-secondary">
          Cambia de perfil o prueba el flujo de alta inicial.
        </p>
        <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-text-muted">
          Perfiles de ejemplo
        </p>
      </div>

      <div className={`mt-2 flex flex-col ${compact ? "gap-2" : "gap-2.5"}`}>
        {DEMO_SCENARIO_IDS.map((scenarioId) => {
          const meta = getScenarioMetadata(scenarioId);
          const isSelected = activeScenarioId === scenarioId;
          const tone = getToneClasses(meta.accentTone, isSelected);

          return (
            <button
              key={scenarioId}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectScenario(scenarioId)}
              className={`w-full rounded-[16px] border text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink ${
                compact ? "p-2.5" : "p-3"
              } ${tone.card}`}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${tone.avatar}`}
                >
                  {meta.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="min-w-0 text-[13px] font-bold leading-snug text-text-primary">
                      {meta.displayName}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone.badge}`}
                    >
                      {meta.badgeLabel}
                    </span>
                  </div>
                  <p className={`mt-0.5 text-[11.5px] font-medium ${tone.subtitle}`}>
                    {meta.cardSubtitle}
                  </p>
                </div>
              </div>
              {!compact && (
                <p className="mt-1.5 text-[11px] leading-snug text-text-secondary">
                  {meta.cardDescription}
                </p>
              )}
            </button>
          );
        })}

        <div className="my-1 h-px bg-border-hairline" />

        <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
          Flujo de alta inicial
        </p>

        <button
          type="button"
          aria-pressed={isOnboardingSelected}
          onClick={() => onSelectScenario("onboarding")}
          className={`w-full rounded-[16px] border border-dashed text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink ${
            compact ? "p-2.5" : "p-3"
          } ${
            isOnboardingSelected
              ? "border-domain-running-ink bg-domain-running/8 ring-1 ring-domain-running-ink/30"
              : "border-domain-running-ink/70 bg-surface-card hover:bg-domain-running/8"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-domain-running/8 text-domain-running-ink">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path d="M4.5 2.8L10.8 7L4.5 11.2V2.8Z" fill="currentColor" />
              </svg>
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-bold text-domain-running-ink">
                {onboardingMeta.displayName}
              </span>
              <span className="block text-[11px] font-medium text-text-secondary">
                {onboardingMeta.cardSubtitle}
              </span>
            </div>
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-domain-running-ink"
            >
              <path
                d="M5 3L9 7L5 11"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          {!compact && (
            <p className="mt-1.5 text-[10.5px] leading-snug text-text-secondary">
              Enfoque · Objetivo · Disponibilidad · Datos · Nivel · Volumen · Permisos
            </p>
          )}
        </button>
      </div>

      <div className="mt-3 border-t border-border-hairline pt-2.5">
        <p className="text-[11px] leading-relaxed text-text-muted">{SESSION_ONLY_NOTICE}</p>
      </div>
    </section>
  );
}

function ActiveProfileGuideSection({
  displayName,
  profileSummary,
  checklist,
  sessionLogs,
  showSimulatedCaption,
}: {
  displayName: string;
  profileSummary: string;
  checklist: ReadonlyArray<{ title: string; detail: string }>;
  sessionLogs: ReadonlyArray<{ summary: string }>;
  showSimulatedCaption: boolean;
}) {
  return (
    <section aria-label="Guía de prueba del escenario activo" className="space-y-3.5">
      <div>
        <span className="inline-block rounded-full bg-domain-running/8 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-domain-running-ink">
          Perfil activo
        </span>
        <h2 className="mt-2 text-[17px] font-bold leading-snug text-text-primary">{displayName}</h2>
        <p className="mt-1 text-[12px] text-text-secondary">{profileSummary}</p>
      </div>

      <div className="h-px bg-border-hairline" />

      <div>
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
          Qué probar en este escenario
        </h3>
        <ul className="mt-2 space-y-2">
          {checklist.map((item) => (
            <li key={item.title} className="rounded-[14px] bg-surface-subtle/80 px-3 py-2">
              <p className="text-[12.5px] font-semibold text-text-primary">{item.title}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-text-secondary">{item.detail}</p>
            </li>
          ))}
        </ul>
      </div>

      {sessionLogs.length > 0 && (
        <div className="rounded-[16px] border border-domain-running/20 bg-domain-running/10 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-domain-running-ink">
            Cambios en esta sesión ({sessionLogs.length})
          </p>
          <p className="mt-1 text-[11.5px] text-text-primary">{sessionLogs[0]?.summary}</p>
        </div>
      )}

      <div className="space-y-1.5 rounded-[16px] border border-border-hairline bg-surface-subtle/60 p-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-text-primary">
          Aviso de IA · Art. 50 UE
        </p>
        <p className="text-[11px] leading-relaxed text-text-secondary">{MOBILE_AI_NOTICE}</p>
      </div>

      <AboutProject />

      {showSimulatedCaption && (
        <p className="text-[11px] font-medium text-text-muted">
          Vista móvil simulada (390×844) · Sin cuentas ni escritura en base de datos
        </p>
      )}
    </section>
  );
}

function MobileMenuDrawer({
  isOpen,
  onClose,
  returnFocusRef,
  activeScenarioId,
  onSelectScenario,
  onResetScenario,
  displayName,
  profileSummary,
  checklist,
  sessionLogs,
}: {
  isOpen: boolean;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
  activeScenarioId: ScenarioId;
  onSelectScenario: (scenarioId: ScenarioId) => void;
  onResetScenario: () => void;
  displayName: string;
  profileSummary: string;
  checklist: ReadonlyArray<{ title: string; detail: string }>;
  sessionLogs: ReadonlyArray<{ summary: string }>;
}) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const closeAndRestoreFocus = useCallback(() => {
    onClose();
    queueMicrotask(() => {
      returnFocusRef.current?.focus();
    });
  }, [onClose, returnFocusRef]);

  useEffect(() => {
    if (!isOpen) return;

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeAndRestoreFocus();
        return;
      }

      if (event.key !== "Tab") return;
      const drawerEl = drawerRef.current;
      if (!drawerEl) return;

      const focusables = Array.from(
        drawerEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => !el.hasAttribute("disabled") && el.tabIndex !== -1);

      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (!active || active === first || !drawerEl.contains(active)) {
          event.preventDefault();
          last?.focus();
        }
      } else if (!active || active === last || !drawerEl.contains(active)) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, closeAndRestoreFocus]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="mobile-menu-drawer-backdrop"
      className="absolute inset-0 z-50 flex bg-text-primary/40"
      role="presentation"
    >
      <div
        ref={drawerRef}
        id="mobile-demo-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Menú de escenarios demo"
        data-testid="mobile-menu-drawer"
        className="phone-safe-top phone-safe-bottom flex h-full w-[min(320px,88%)] flex-col border-r border-border-hairline bg-surface-card shadow-[8px_0_32px_rgba(28,28,30,0.22)]"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border-hairline px-4 py-3">
          <div className="flex items-center gap-2">
            <DailyFitnessMark />
            <span className="text-[15.5px] font-bold text-text-primary">DailyFitness</span>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Cerrar menú"
            onClick={closeAndRestoreFocus}
            className="hit-area relative flex h-9 w-9 items-center justify-center rounded-full bg-surface-subtle text-text-primary transition-colors hover:bg-border-hairline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M4 4L12 12M12 4L4 12"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4">
          <div className="flex items-center justify-between gap-2 rounded-[14px] bg-surface-subtle/80 px-3 py-2">
            <span className="text-[11.5px] font-medium text-text-secondary">
              Cambios solo en esta sesión
            </span>
            <button
              type="button"
              onClick={() => {
                onResetScenario();
                closeAndRestoreFocus();
              }}
              className="hit-area relative shrink-0 rounded-full border border-border-hairline bg-surface-card px-3 py-1 text-[11.5px] font-semibold text-text-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
            >
              Reiniciar sesión
            </button>
          </div>

          <ScenarioSelectorSection
            activeScenarioId={activeScenarioId}
            compact
            onSelectScenario={(scenarioId) => {
              onSelectScenario(scenarioId);
              closeAndRestoreFocus();
            }}
          />

          <div className="h-px bg-border-hairline" />

          <ActiveProfileGuideSection
            displayName={displayName}
            profileSummary={profileSummary}
            checklist={checklist}
            sessionLogs={sessionLogs}
            showSimulatedCaption={false}
          />
        </div>
      </div>

      {/* Dismissible backdrop button */}
      <button
        type="button"
        aria-label="Cerrar menú"
        tabIndex={-1}
        onClick={closeAndRestoreFocus}
        className="h-full flex-1 bg-transparent"
      />
    </div>
  );
}

function ShowcaseShellInner() {
  const { state, switchScenario, resetScenario, setActiveTab } = useMockStore();
  const {
    activeScenarioId,
    activeTab,
    activeOverlay,
    activeDetail,
    selectedRunHistoryId,
    selectedGymHistoryId,
    selectedRunningPreviewId,
    profile,
    sessionLogs,
  } = state;

  const { layoutMode, stageRef, phoneScale } = useShellLayout();
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isPhoneFocused, setIsPhoneFocused] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const tour = useShowcaseTour();
  const closeTour = tour.close;

  const hideTabBar =
    activeOverlay !== null ||
    activeDetail !== null ||
    (activeScenarioId === "onboarding" && !profile.onboardingCompleted);

  const scrollResetKey = `${activeScenarioId}:${activeTab}:${activeOverlay ?? ""}:${activeDetail ?? ""}:${selectedRunHistoryId ?? ""}:${selectedGymHistoryId ?? ""}:${selectedRunningPreviewId ?? ""}`;

  // Lock outer document scroll while the showcase shell is mounted so inner phone scroll never chains to body.
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.add("showcase-body-lock");
    document.body.classList.add("showcase-body-lock");
    return () => {
      document.documentElement.classList.remove("showcase-body-lock");
      document.body.classList.remove("showcase-body-lock");
    };
  }, []);

  // Close mobile drawer automatically if viewport widens out of mobile mode.
  useEffect(() => {
    if (layoutMode !== "mobile" && isMobileDrawerOpen) {
      setIsMobileDrawerOpen(false);
    }
  }, [layoutMode, isMobileDrawerOpen]);

  // The popover (laptop) and the sheet (phone) are different surfaces: never carry one across.
  // biome-ignore lint/correctness/useExhaustiveDependencies: layoutMode is the trigger, not a value read inside
  useEffect(() => {
    closeTour();
  }, [layoutMode, closeTour]);

  if (layoutMode === "mobile") {
    const mobileTopBar = (
      <header className="phone-safe-top phone-safe-x z-30 shrink-0 border-b border-border-hairline bg-surface-card/95 backdrop-blur-md">
        <div className="grid h-12 grid-cols-[1fr_auto_1fr] items-center px-2">
          <button
            ref={menuButtonRef}
            type="button"
            aria-label="Menú"
            aria-expanded={isMobileDrawerOpen}
            aria-controls="mobile-demo-drawer"
            onClick={() => setIsMobileDrawerOpen(true)}
            className="flex h-11 w-11 items-center justify-center justify-self-start rounded-full text-text-primary transition-colors hover:bg-surface-subtle active:bg-border-hairline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 7H20M4 12H20M4 17H20"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <div className="flex items-center gap-2">
            <DailyFitnessMark />
            <span className="text-[15.5px] font-bold tracking-tight text-text-primary">
              DailyFitness
            </span>
          </div>

          <div className="flex justify-end pr-1">
            <TourMobileEntry tour={tour} />
          </div>
        </div>
      </header>
    );

    const mobileDrawer = (
      <>
        <MobileMenuDrawer
          isOpen={isMobileDrawerOpen}
          onClose={() => setIsMobileDrawerOpen(false)}
          returnFocusRef={menuButtonRef}
          activeScenarioId={activeScenarioId}
          onSelectScenario={switchScenario}
          onResetScenario={resetScenario}
          displayName={profile.displayName}
          profileSummary={profile.profileSummary}
          checklist={profile.checklist}
          sessionLogs={sessionLogs}
        />
        <TourMobileSheet tour={tour} />
      </>
    );

    return (
      <main
        data-testid="showcase-shell"
        data-shell-mode="mobile"
        data-tour-highlight={tour.highlightsEvidence ? "evidence" : undefined}
        data-phone-focused={isPhoneFocused ? "true" : "false"}
        className="h-dvh w-full overflow-hidden bg-surface-canvas text-text-primary"
      >
        <PhoneFrame
          mode="native"
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          hideTabBar={hideTabBar}
          scrollResetKey={scrollResetKey}
          topBar={mobileTopBar}
          drawerOverlay={mobileDrawer}
          onFocusChange={setIsPhoneFocused}
        >
          <PhoneScreenContent />
        </PhoneFrame>
      </main>
    );
  }

  const scaledWidth = Math.round(PHONE_FRAME_WIDTH * phoneScale);
  const scaledHeight = Math.round(PHONE_FRAME_HEIGHT * phoneScale);

  return (
    <div
      data-testid="showcase-shell"
      data-shell-mode={layoutMode}
      data-tour-highlight={tour.highlightsEvidence ? "evidence" : undefined}
      data-phone-focused={isPhoneFocused ? "true" : "false"}
      className="flex h-dvh w-full flex-col overflow-hidden bg-surface-canvas text-text-primary"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 65% 42% at 50% 12%, color-mix(in srgb, var(--color-domain-running) 12%, transparent), transparent 72%)",
      }}
    >
      {/* Compact top showcase header */}
      <header className="z-20 h-12 shrink-0 border-b border-border-hairline bg-surface-card/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex items-center gap-2.5">
            <DailyFitnessMark />
            <span className="text-[16px] font-bold tracking-tight text-text-primary">
              DailyFitness
            </span>
            <span className="rounded-full bg-domain-running/8 px-2.5 py-0.5 text-[11px] font-semibold text-domain-running-ink">
              Demo móvil · iPhone
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-[12px] font-medium text-text-muted md:inline">
              Cambios guardados solo en esta sesión
            </span>
            <TourLaptopEntry tour={tour} />
            <button
              type="button"
              onClick={resetScenario}
              className="rounded-full border border-border-hairline bg-surface-card px-3.5 py-1 text-[12px] font-semibold text-text-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
            >
              Reiniciar sesión
            </button>
          </div>
        </div>
      </header>

      {/* Desktop 3-column / Tablet 2-column viewport-locked showcase */}
      {layoutMode === "desktop" ? (
        <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 items-stretch gap-5 px-5 py-4 xl:gap-7 xl:px-6">
          {/* Left panel: Demo scenario selector */}
          <aside
            aria-label="Panel de escenarios"
            className="flex min-h-0 w-[272px] shrink-0 flex-col xl:w-[308px] 2xl:w-[336px]"
          >
            <div
              // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users must be able to scroll this overflow region (axe scrollable-region-focusable)
              tabIndex={0}
              className="shell-panel-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-[22px] border border-border-hairline p-4 shadow-[0_8px_24px_rgba(28,28,30,0.04)]"
            >
              <ScenarioSelectorSection
                activeScenarioId={activeScenarioId}
                onSelectScenario={switchScenario}
              />
            </div>
          </aside>

          {/* Center stage: Uniformly scaled 390×844 iPhone Frame */}
          <main
            ref={stageRef}
            aria-label="Vista previa móvil de DailyFitness"
            className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-visible"
          >
            <div
              data-testid="phone-scale-box"
              data-phone-scale={phoneScale.toFixed(4)}
              style={{ width: `${scaledWidth}px`, height: `${scaledHeight}px` }}
              className="relative shrink-0"
            >
              <div
                style={{
                  width: `${PHONE_FRAME_WIDTH}px`,
                  height: `${PHONE_FRAME_HEIGHT}px`,
                  transform: `scale(${phoneScale})`,
                  transformOrigin: "top left",
                }}
              >
                <PhoneFrame
                  mode="framed"
                  activeTab={activeTab}
                  onSelectTab={setActiveTab}
                  hideTabBar={hideTabBar}
                  scrollResetKey={scrollResetKey}
                  onFocusChange={setIsPhoneFocused}
                >
                  <PhoneScreenContent />
                </PhoneFrame>
              </div>
            </div>
          </main>

          {/* Right panel: Active scenario test checklist + Art. 50 EU AI Act notice */}
          <aside
            aria-label="Panel de pruebas"
            className="flex min-h-0 w-[272px] shrink-0 flex-col xl:w-[308px] 2xl:w-[336px]"
          >
            <div
              // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users must be able to scroll this overflow region (axe scrollable-region-focusable)
              tabIndex={0}
              className="shell-panel-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-[22px] border border-border-hairline p-4 shadow-[0_8px_24px_rgba(28,28,30,0.04)]"
            >
              <ActiveProfileGuideSection
                displayName={profile.displayName}
                profileSummary={profile.profileSummary}
                checklist={profile.checklist}
                sessionLogs={sessionLogs}
                showSimulatedCaption
              />
            </div>
          </aside>
        </div>
      ) : (
        /* Tablet 2-column layout: Combined scrollable side panel + uniformly scaled centered phone */
        <div className="mx-auto flex min-h-0 w-full flex-1 items-stretch gap-4 px-4 py-4">
          <aside
            aria-label="Panel lateral de demo"
            className="flex min-h-0 w-[clamp(216px,35vw,296px)] shrink-0 flex-col"
          >
            <div
              // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users must be able to scroll this overflow region (axe scrollable-region-focusable)
              tabIndex={0}
              className="shell-panel-scroll min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain rounded-[22px] border border-border-hairline p-3.5 shadow-[0_8px_24px_rgba(28,28,30,0.04)]"
            >
              <ScenarioSelectorSection
                activeScenarioId={activeScenarioId}
                compact
                onSelectScenario={switchScenario}
              />
              <div className="h-px bg-border-hairline" />
              <ActiveProfileGuideSection
                displayName={profile.displayName}
                profileSummary={profile.profileSummary}
                checklist={profile.checklist}
                sessionLogs={sessionLogs}
                showSimulatedCaption
              />
            </div>
          </aside>

          <main
            ref={stageRef}
            aria-label="Vista previa móvil de DailyFitness"
            className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-visible"
          >
            <div
              data-testid="phone-scale-box"
              data-phone-scale={phoneScale.toFixed(4)}
              style={{ width: `${scaledWidth}px`, height: `${scaledHeight}px` }}
              className="relative shrink-0"
            >
              <div
                style={{
                  width: `${PHONE_FRAME_WIDTH}px`,
                  height: `${PHONE_FRAME_HEIGHT}px`,
                  transform: `scale(${phoneScale})`,
                  transformOrigin: "top left",
                }}
              >
                <PhoneFrame
                  mode="framed"
                  activeTab={activeTab}
                  onSelectTab={setActiveTab}
                  hideTabBar={hideTabBar}
                  scrollResetKey={scrollResetKey}
                  onFocusChange={setIsPhoneFocused}
                >
                  <PhoneScreenContent />
                </PhoneFrame>
              </div>
            </div>
          </main>
        </div>
      )}
    </div>
  );
}

interface ShowcaseShellProps {
  initialScenarioId?: ScenarioId;
  dataSource?: PhoneDataSource;
}

export function ShowcaseShell({
  initialScenarioId = "hybrid_optimal",
  dataSource = apiDataSource,
}: ShowcaseShellProps) {
  return (
    <MockStoreProvider initialScenarioId={initialScenarioId} dataSource={dataSource}>
      <ShowcaseShellInner />
    </MockStoreProvider>
  );
}
