import { apiDataSource, type PhoneDataSource } from "./data";
import { MockStoreProvider, useMockStore } from "./MockStoreContext";
import { PhoneFrame } from "./PhoneFrame";
import { PhoneScreenContent } from "./PhoneScreenContent";
import { DEMO_SCENARIO_IDS, getScenarioMetadata } from "./scenarios";
import { type AccentTone, MOBILE_AI_NOTICE, type ScenarioId, SESSION_ONLY_NOTICE } from "./types";

function DailyFitnessMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <circle
        cx="14"
        cy="14"
        r="10.5"
        stroke="#007AFF"
        strokeWidth="3"
        strokeDasharray="19 48"
        strokeLinecap="round"
      />
      <circle
        cx="14"
        cy="14"
        r="10.5"
        stroke="#E06500"
        strokeWidth="3"
        strokeDasharray="19 48"
        strokeDashoffset="-22"
        strokeLinecap="round"
      />
      <circle
        cx="14"
        cy="14"
        r="10.5"
        stroke="#24A148"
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
      card: "border-domain-running-ink bg-[#EAF3FF]/65 ring-1 ring-domain-running-ink/30",
      avatar: "bg-domain-running-ink text-white",
      badge: "bg-domain-running-ink text-white",
      subtitle: "text-domain-running-ink",
    };
  }

  switch (tone) {
    case "hr":
      return {
        card: "border-transparent bg-surface-subtle/80 hover:border-border-hairline hover:bg-surface-subtle",
        avatar: "bg-[#FDECEC] text-[#C41E16]",
        badge: "bg-[#FDECEC] text-[#C41E16]",
        subtitle: "text-[#C41E16]",
      };
    case "strength":
      return {
        card: "border-transparent bg-surface-subtle/80 hover:border-border-hairline hover:bg-surface-subtle",
        avatar: "bg-[#FFF2E6] text-domain-strength-ink",
        badge: "bg-[#FFF2E6] text-domain-strength-ink",
        subtitle: "text-domain-strength-ink",
      };
    case "nutrition":
      return {
        card: "border-transparent bg-surface-subtle/80 hover:border-border-hairline hover:bg-surface-subtle",
        avatar: "bg-[#E9F8EE] text-domain-nutrition-ink",
        badge: "bg-[#E9F8EE] text-domain-nutrition-ink",
        subtitle: "text-domain-nutrition-ink",
      };
    default:
      return {
        card: "border-transparent bg-surface-subtle/80 hover:border-border-hairline hover:bg-surface-subtle",
        avatar: "bg-[#EAF3FF] text-domain-running-ink",
        badge: "bg-[#EAF3FF] text-domain-running-ink",
        subtitle: "text-domain-running-ink",
      };
  }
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
  const onboardingMeta = getScenarioMetadata("onboarding");
  const isOnboardingSelected = activeScenarioId === "onboarding";
  const hideTabBar =
    activeOverlay !== null ||
    activeDetail !== null ||
    (activeScenarioId === "onboarding" && !profile.onboardingCompleted);

  return (
    <div
      className="min-h-screen bg-surface-canvas text-text-primary"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 65% 42% at 50% 12%, rgba(220, 235, 255, 0.72), rgba(242, 242, 247, 0.1) 68%, transparent 100%)",
      }}
    >
      {/* Top showcase header */}
      <header className="sticky top-0 z-20 border-b border-border-hairline bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 lg:px-8">
          <div className="flex items-center gap-2.5">
            <DailyFitnessMark />
            <span className="text-[17px] font-bold tracking-tight text-text-primary">
              DailyFitness
            </span>
            <span className="rounded-full bg-[#EAF3FF] px-3 py-0.5 text-[11.5px] font-semibold text-domain-running-ink">
              Demo móvil · iPhone
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-[12px] font-medium text-text-muted md:inline">
              Cambios guardados solo en esta sesión
            </span>
            <button
              type="button"
              onClick={resetScenario}
              className="rounded-full border border-border-hairline bg-surface-card px-3.5 py-1.5 text-[12px] font-semibold text-text-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
            >
              Reiniciar sesión
            </button>
          </div>
        </div>
      </header>

      {/* Responsive 3-column desktop showcase / stacked mobile view */}
      <div className="mx-auto grid max-w-[1380px] grid-cols-1 gap-5 px-4 py-5 lg:grid-cols-[340px_390px_340px] lg:items-start lg:justify-center lg:gap-7 lg:px-6 lg:py-6 xl:grid-cols-[360px_390px_360px]">
        {/* Left panel on desktop / compact top pill bar on mobile */}
        <aside
          aria-label="Selector de escenarios demo"
          className="rounded-[24px] border border-border-hairline bg-surface-card p-3.5 shadow-[0_8px_24px_rgba(28,28,30,0.04)] lg:p-5"
        >
          <div className="hidden lg:block">
            <h2 className="text-[17px] font-bold text-text-primary">Escenarios demo</h2>
            <p className="mt-0.5 text-[12.5px] text-text-secondary">
              Cambia de perfil o prueba el flujo de alta inicial.
            </p>
            <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-text-muted">
              Perfiles de ejemplo
            </p>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 lg:mt-2.5 lg:flex-col lg:gap-2.5 lg:overflow-visible lg:pb-0">
            {DEMO_SCENARIO_IDS.map((scenarioId) => {
              const meta = getScenarioMetadata(scenarioId);
              const isSelected = activeScenarioId === scenarioId;
              const tone = getToneClasses(meta.accentTone, isSelected);

              return (
                <button
                  key={scenarioId}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => switchScenario(scenarioId)}
                  className={`shrink-0 rounded-full border px-3.5 py-2 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink lg:w-full lg:rounded-[18px] lg:p-3.5 ${tone.card}`}
                >
                  <div className="flex items-center gap-2.5 lg:items-start">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold lg:h-9 lg:w-9 lg:text-[12px] ${tone.avatar}`}
                    >
                      {meta.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12.5px] font-bold text-text-primary lg:text-[14px]">
                          {meta.displayName}
                        </span>
                        <span
                          className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold lg:inline-block ${tone.badge}`}
                        >
                          {meta.badgeLabel}
                        </span>
                      </div>
                      <p
                        className={`hidden text-[12px] font-medium lg:mt-0.5 lg:block ${tone.subtitle}`}
                      >
                        {meta.cardSubtitle}
                      </p>
                    </div>
                  </div>
                  <p className="hidden text-[11.5px] leading-snug text-text-secondary lg:mt-2 lg:block">
                    {meta.cardDescription}
                  </p>
                </button>
              );
            })}

            <div className="hidden h-px bg-border-hairline lg:my-1 lg:block" />

            <p className="hidden text-[11px] font-bold uppercase tracking-wider text-text-muted lg:block">
              Flujo de alta inicial
            </p>

            <button
              type="button"
              aria-pressed={isOnboardingSelected}
              onClick={() => switchScenario("onboarding")}
              className={`shrink-0 rounded-full border border-dashed px-3.5 py-2 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink lg:w-full lg:rounded-[18px] lg:p-3.5 ${
                isOnboardingSelected
                  ? "border-domain-running-ink bg-[#EAF3FF]/70 ring-1 ring-domain-running-ink/30"
                  : "border-domain-running-ink/70 bg-surface-card hover:bg-[#EAF3FF]/40"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[9px] bg-[#EAF3FF] text-domain-running-ink lg:h-9 lg:w-9 lg:rounded-[11px]">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path d="M4.5 2.8L10.8 7L4.5 11.2V2.8Z" fill="currentColor" />
                  </svg>
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-bold text-domain-running-ink lg:text-[14.5px]">
                    {onboardingMeta.displayName}
                  </span>
                  <span className="hidden text-[11.5px] font-medium text-text-secondary lg:block">
                    {onboardingMeta.cardSubtitle}
                  </span>
                </div>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  fill="none"
                  aria-hidden="true"
                  className="hidden shrink-0 text-domain-running-ink lg:block"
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
              <p className="hidden text-[11px] leading-snug text-text-muted lg:mt-2 lg:block">
                Enfoque · Objetivo · Disponibilidad · Datos · Nivel · Volumen · Permisos
              </p>
            </button>
          </div>

          <div className="mt-4 hidden border-t border-border-hairline pt-3 lg:block">
            <p className="text-[11px] leading-relaxed text-text-muted">{SESSION_ONLY_NOTICE}</p>
          </div>
        </aside>

        {/* Center column: 390x844 iPhone Frame */}
        <main aria-label="Vista previa móvil de DailyFitness" className="flex justify-center">
          <PhoneFrame
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            hideTabBar={hideTabBar}
            scrollResetKey={`${activeScenarioId}:${activeTab}:${activeOverlay ?? ""}:${activeDetail ?? ""}:${selectedRunHistoryId ?? ""}:${selectedGymHistoryId ?? ""}:${selectedRunningPreviewId ?? ""}`}
          >
            <PhoneScreenContent />
          </PhoneFrame>
        </main>

        {/* Right panel: Active scenario test checklist + Art. 50 EU AI Act notice */}
        <aside
          aria-label="Guía de prueba del escenario activo"
          className="space-y-4 rounded-[24px] border border-border-hairline bg-surface-card p-5 shadow-[0_8px_24px_rgba(28,28,30,0.04)]"
        >
          <div>
            <span className="inline-block rounded-full bg-[#EAF3FF] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-domain-running-ink">
              Perfil activo
            </span>
            <h2 className="mt-2.5 text-[19px] font-bold leading-snug text-text-primary">
              {profile.displayName}
            </h2>
            <p className="mt-1 text-[12.5px] text-text-secondary">{profile.profileSummary}</p>
          </div>

          <div className="h-px bg-border-hairline" />

          <div>
            <h3 className="text-[11.5px] font-bold uppercase tracking-wider text-text-muted">
              Qué probar en este escenario
            </h3>
            <ul className="mt-2.5 space-y-2.5">
              {profile.checklist.map((item) => (
                <li key={item.title} className="rounded-[14px] bg-surface-subtle/80 px-3.5 py-2.5">
                  <p className="text-[13px] font-semibold text-text-primary">{item.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-text-secondary">
                    {item.detail}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          {sessionLogs.length > 0 && (
            <div className="rounded-[16px] border border-domain-running/20 bg-[#EAF3FF]/50 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-domain-running-ink">
                Cambios en esta sesión ({sessionLogs.length})
              </p>
              <p className="mt-1 text-[11.5px] text-text-primary">{sessionLogs[0]?.summary}</p>
            </div>
          )}

          <div className="rounded-[16px] border border-border-hairline bg-surface-subtle/60 p-3.5 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-text-primary">
              Aviso de IA · Art. 50 UE
            </p>
            <p className="text-[11.5px] leading-relaxed text-text-secondary">{MOBILE_AI_NOTICE}</p>
            <p className="text-[11px] leading-relaxed text-text-muted lg:hidden">
              {SESSION_ONLY_NOTICE}
            </p>
          </div>

          <p className="text-[11px] font-medium text-text-muted">
            Vista móvil simulada (390×844) · Sin cuentas ni escritura en base de datos
          </p>
        </aside>
      </div>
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
