import { useCallback, useEffect, useRef, useState } from "react";
import {
  type AthleteLevels,
  type DailyPrescription,
  type Dashboard,
  getAthleteLevels,
  getDashboard,
  getPrescription,
  type LlmProviderName,
  listProfiles,
  type NutritionPlanResult,
  type ProfileSummary,
  prescribeLive,
  recalculateNutrition,
  type StrengthExercise,
} from "./api/client";
import { ByokModal } from "./components/ByokModal";
import { CoachCard, isRestDay } from "./components/CoachCard";
import { DemoNotice } from "./components/DemoNotice";
import { EvidenceDrawer } from "./components/EvidenceDrawer";
import { type AppMode, type NavView, Sidebar } from "./components/Sidebar";
import { StateNotice } from "./components/StateNotice";
import { WeightCard } from "./features/body/WeightCard";
import { BriefingView } from "./features/briefing/BriefingView";
import { CoachView } from "./features/coach/CoachView";
import { GymView } from "./features/gym/GymView";
import { HealthView } from "./features/health/HealthView";
import { HistoryView } from "./features/history/HistoryView";
import { NutritionView } from "./features/nutrition/NutritionView";
import { AutoLevelNotice } from "./features/profile/AutoLevelNotice";
import { needsFirstUseLevels } from "./features/profile/athleteLevels";
import { FirstUseLevelsCard } from "./features/profile/FirstUseLevelsCard";
import { ProfileView } from "./features/profile/ProfileView";
import { useGarminSync } from "./features/profile/useGarminSync";
import { TrainingTabs } from "./features/progression/TrainingTabs";
import { RunView } from "./features/run/RunView";
import { formatDay } from "./features/summary/format";
import { SummaryView } from "./features/summary/SummaryView";
import { PlanCalendar } from "./features/training/PlanCalendar";
import { TodaySession } from "./features/training/TodaySession";
import { ShowcaseShell } from "./mobile/ShowcaseShell";

/** The API-connected desktop app stays reachable at `/?legacy=1` or `#/legacy`. */
export function isLegacyDesktopRoute(location: Pick<Location, "search" | "hash">): boolean {
  const params = new URLSearchParams(location.search);
  if (params.get("legacy") === "1") {
    return true;
  }
  const normalizedHash = location.hash.toLowerCase();
  return (
    normalizedHash === "#/legacy" ||
    normalizedHash.startsWith("#/legacy/") ||
    normalizedHash.startsWith("#/legacy?")
  );
}

type PersonalLevelsState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: AthleteLevels }
  | { status: "error" };

const API_UNREACHABLE =
  "No se pudo conectar con la API de DailyFitness. Verifica que el backend esté activo.";

const DEFAULT_DEMO_PROFILES: ProfileSummary[] = [
  {
    user_id: "demo-optimo",
    display_label: "Atleta Óptimo",
    is_demo: true,
  },
  {
    user_id: "demo-fatiga",
    display_label: "Fatiga / VHR Crítica",
    is_demo: true,
  },
  {
    user_id: "demo-doble",
    display_label: "Día Doble Sesión",
    is_demo: true,
  },
];

export function App() {
  const [isLegacy, setIsLegacy] = useState<boolean>(() => isLegacyDesktopRoute(window.location));

  useEffect(() => {
    const syncRoute = () => setIsLegacy(isLegacyDesktopRoute(window.location));
    window.addEventListener("hashchange", syncRoute);
    window.addEventListener("popstate", syncRoute);
    return () => {
      window.removeEventListener("hashchange", syncRoute);
      window.removeEventListener("popstate", syncRoute);
    };
  }, []);

  return isLegacy ? <LegacyDesktopApp /> : <ShowcaseShell />;
}

export function LegacyDesktopApp() {
  // Off in the public demo: no mode toggle, no key modal, precalculated prescriptions only.
  const liveEnabled = import.meta.env.VITE_ENABLE_LIVE_COACH === "true";
  const [activeView, setActiveView] = useState<NavView>("resumen");
  const [profiles, setProfiles] = useState<ProfileSummary[]>(DEFAULT_DEMO_PROFILES);
  const [activeProfileId, setActiveProfileId] = useState<string>("demo-optimo");
  // The run picked in the history, opened by the run screen.
  const [openRunId, setOpenRunId] = useState<string | undefined>();
  const [mode, setMode] = useState<AppMode>("demo");
  const [gymPlan, setGymPlan] = useState<StrengthExercise[] | null>(null);
  const clearGymPlan = useCallback(() => setGymPlan(null), []);

  // RAM-only BYOK state (RNF-03: never persisted to storage or cookies)
  const [byokProvider, setByokProvider] = useState<LlmProviderName>("local_openai_compatible");
  const [byokKey, setByokKey] = useState<string>("");
  const [isByokModalOpen, setIsByokModalOpen] = useState<boolean>(false);
  const [isByokSubmitting, setIsByokSubmitting] = useState<boolean>(false);
  const [byokError, setByokError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [prescription, setPrescription] = useState<DailyPrescription | null>(null);
  const [overridePlan, setOverridePlan] = useState<NutritionPlanResult | null>(null);
  const [isRestMode, setIsRestMode] = useState<boolean>(false);
  const [isAccepted, setIsAccepted] = useState<boolean>(false);
  const [isRecalculating, setIsRecalculating] = useState<boolean>(false);
  const [isEvidenceOpen, setIsEvidenceOpen] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isLoadingPrescription, setIsLoadingPrescription] = useState<boolean>(true);
  const [hasNoData, setHasNoData] = useState<boolean>(false);
  const [personalLevels, setPersonalLevels] = useState<PersonalLevelsState>({ status: "idle" });
  // Responses that arrive after a profile switch belong to another athlete: drop them.
  const activeProfileRef = useRef(activeProfileId);

  useEffect(() => {
    let cancelled = false;
    listProfiles()
      .then((res) => {
        if (cancelled || !res.data?.profiles?.length) return;
        const enablePersonal = import.meta.env.VITE_ENABLE_PERSONAL_PROFILE === "true";
        const visible = res.data.profiles.filter((p) => p.is_demo || enablePersonal);
        if (visible.length > 0) {
          setProfiles(visible);
        }
      })
      .catch(() => {
        // Keep default demo profiles if API is unreachable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadProfileData = useCallback(
    async (userId: string, isDemo: boolean, preserveLevels = false) => {
      activeProfileRef.current = userId;
      setDashboard(null);
      setPrescription(null);
      setIsLoadingPrescription(true);
      setLoadError(null);
      setHasNoData(false);
      setIsRestMode(false);
      setIsAccepted(false);
      setOverridePlan(null);
      if (isDemo) {
        setPersonalLevels({ status: "idle" });
      } else if (!preserveLevels) {
        setPersonalLevels({ status: "loading" });
      }

      try {
        const [dashRes, prescRes, levelsRes] = await Promise.all([
          getDashboard({ path: { user_id: userId } }),
          getPrescription({ path: { user_id: userId } }),
          isDemo ? Promise.resolve(null) : getAthleteLevels({ path: { user_id: userId } }),
        ]);
        if (activeProfileRef.current !== userId) return;
        // The generated client resolves with `error` instead of throwing.
        if (dashRes.data) {
          setDashboard(dashRes.data);
        } else if (dashRes.response?.status === 404) {
          setHasNoData(true);
        } else {
          setLoadError(API_UNREACHABLE);
        }
        setPrescription(prescRes.data ?? null);
        if (!isDemo) {
          setPersonalLevels(
            levelsRes?.data ? { status: "ready", data: levelsRes.data } : { status: "error" },
          );
        }
      } catch {
        if (activeProfileRef.current === userId) {
          setLoadError(API_UNREACHABLE);
          if (!isDemo) setPersonalLevels({ status: "error" });
        }
      } finally {
        if (activeProfileRef.current === userId) setIsLoadingPrescription(false);
      }
    },
    [],
  );

  const activeProfile = profiles.find((p) => p.user_id === activeProfileId);
  const isDemoProfile = activeProfile?.is_demo ?? true;
  const activeProfileLabel = activeProfile?.display_label ?? dashboard?.profile.display_label;

  useEffect(() => {
    void loadProfileData(activeProfileId, isDemoProfile);
  }, [activeProfileId, isDemoProfile, loadProfileData]);

  const garminSync = useGarminSync(() => {
    // Only the personal profile changes; never reload over another selection.
    if (activeProfileRef.current === "personal-garmin") {
      void loadProfileData("personal-garmin", false, true);
    }
  });

  const handlePersonalLevelsUpdated = (next: AthleteLevels) => {
    setPersonalLevels({ status: "ready", data: next });
    void loadProfileData(activeProfileId, false, true);
  };

  const isLoadingPersonalLevels = !isDemoProfile && personalLevels.status === "loading";
  const isBlockedByFirstUse =
    !isDemoProfile && personalLevels.status === "ready" && needsFirstUseLevels(personalLevels.data);

  const handleSelectMode = (nextMode: AppMode) => {
    setMode(nextMode);
    if (nextMode === "live") {
      setByokError(null);
      setIsByokModalOpen(true);
    }
  };

  const handlePostponeOrRestore = async (targetVariant: "total_rest" | "planned_workout") => {
    setIsRecalculating(true);
    try {
      const res = await recalculateNutrition({
        body: { user_id: activeProfileId, plan_variant: targetVariant },
      });
      if (res.data && activeProfileRef.current === activeProfileId) {
        setOverridePlan(res.data.nutrition);
        setIsRestMode(targetVariant === "total_rest");
        if (targetVariant === "total_rest") {
          setIsAccepted(false);
        }
      }
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleRunLiveByok = async () => {
    setIsByokSubmitting(true);
    setByokError(null);
    try {
      const res = await prescribeLive({
        headers: {
          "x-llm-provider": byokProvider,
          // A key typed for a cloud provider is never sent to the local model.
          "x-llm-api-key": byokProvider === "local_openai_compatible" ? "" : byokKey.trim(),
        },
        body: { user_id: activeProfileId },
      });
      if (activeProfileRef.current !== activeProfileId) return;
      if (res.data) {
        setPrescription(res.data);
        setIsRestMode(false);
        setOverridePlan(null);
        setIsByokModalOpen(false);
      } else {
        setByokError("No se pudo generar la prescripción en vivo.");
      }
    } catch {
      setByokError("Error al ejecutar LangGraph en modo Live. Revisa tu clave o proveedor.");
    } finally {
      setIsByokSubmitting(false);
    }
  };

  const activePlan: NutritionPlanResult | null =
    overridePlan ??
    (dashboard ? (isRestMode ? dashboard.nutrition.rest : dashboard.nutrition.planned) : null);

  const coachCard = (
    <CoachCard
      prescription={prescription}
      isLoading={isLoadingPrescription}
      isRestMode={isRestMode}
      isAccepted={isAccepted}
      isRecalculating={isRecalculating}
      onAccept={() => setIsAccepted(true)}
      onPostpone={() => void handlePostponeOrRestore("total_rest")}
      onRestore={() => void handlePostponeOrRestore("planned_workout")}
      onOpenEvidence={() => setIsEvidenceOpen(true)}
    />
  );

  return (
    <div className="min-h-screen bg-surface-canvas text-text-primary lg:flex">
      <a
        href="#contenido"
        className="sr-only rounded-xl bg-domain-running-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-40"
      >
        Saltar al contenido
      </a>

      <Sidebar
        activeView={activeView}
        onSelectView={(view) => {
          setOpenRunId(undefined);
          setActiveView(view);
        }}
        profiles={profiles}
        activeProfileId={activeProfileId}
        onSelectProfile={(id) => {
          setActiveProfileId(id);
          setOpenRunId(undefined);
          setMode("demo");
        }}
        live={
          liveEnabled
            ? { mode, onSelectMode: handleSelectMode, hasByokKey: byokKey.trim().length > 0 }
            : undefined
        }
      />

      <main id="contenido" tabIndex={-1} className="flex-1 p-5 sm:p-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
              {activeView === "resumen" && "Resumen"}
              {activeView === "briefing" && "Daily Briefing"}
              {activeView === "coach" && "Coach IA y evidencia"}
              {activeView === "salud" && "Salud"}
              {activeView === "entreno" && "Entrenamiento"}
              {activeView === "carreras" && "Carreras"}
              {activeView === "calendario" && "Calendario del plan"}
              {activeView === "gimnasio" && "Gimnasio"}
              {activeView === "historial" && "Historial y resumen semanal"}
              {activeView === "nutricion" && "Nutrición"}
              {activeView === "perfil" && "Perfil y conexiones"}
            </h1>
            <p className="text-sm text-text-secondary">
              {activeProfileLabel && (
                <>
                  Perfil activo:{" "}
                  <span className="font-semibold text-text-primary">{activeProfileLabel}</span>
                </>
              )}
              {dashboard &&
                `${activeProfileLabel ? " · " : ""}Datos del ${formatDay(dashboard.as_of)}`}
            </p>
          </div>
        </header>

        {isDemoProfile && <DemoNotice />}

        {isLoadingPersonalLevels ? (
          <StateNotice kind="loading" message="Cargando tus niveles…" />
        ) : isBlockedByFirstUse ? (
          <FirstUseLevelsCard
            userId={activeProfileId}
            levels={personalLevels.data}
            onCompleted={handlePersonalLevelsUpdated}
          />
        ) : (
          <>
            {!isDemoProfile && personalLevels.status === "ready" && activeView !== "perfil" && (
              <AutoLevelNotice
                userId={activeProfileId}
                levels={personalLevels.data}
                onUpdated={handlePersonalLevelsUpdated}
                className="mb-6"
              />
            )}

            {loadError && (
              <div className="mb-6">
                <StateNotice
                  kind="error"
                  message={loadError}
                  onRetry={() => void loadProfileData(activeProfileId, isDemoProfile)}
                />
              </div>
            )}

            {["resumen", "briefing", "coach", "entreno", "nutricion"].includes(activeView) &&
              !dashboard &&
              !loadError && (
                <div className="mb-6">
                  {hasNoData ? (
                    <StateNotice kind="empty" message="Todavía no hay datos para este perfil.">
                      {!isDemoProfile && (
                        <button
                          type="button"
                          onClick={() => setActiveView("perfil")}
                          className="mt-3 rounded-xl bg-domain-running-ink px-4 py-2 text-xs font-semibold text-white"
                        >
                          Conectar Garmin
                        </button>
                      )}
                    </StateNotice>
                  ) : (
                    <StateNotice kind="loading" message="Cargando tus métricas…" />
                  )}
                </div>
              )}

            {activeView === "perfil" && (
              <ProfileView
                key={activeProfileId}
                userId={activeProfileId}
                sync={garminSync}
                onProfileSaved={() => void loadProfileData(activeProfileId, isDemoProfile, true)}
                onLevelsUpdated={isDemoProfile ? undefined : handlePersonalLevelsUpdated}
              />
            )}

            {/* Stays mounted so changing view does not lose the session in progress. */}
            <div hidden={activeView !== "gimnasio"}>
              <GymView
                key={activeProfileId}
                userId={activeProfileId}
                isDemo={isDemoProfile}
                isVisible={activeView === "gimnasio"}
                plan={gymPlan}
                onPlanHandled={clearGymPlan}
                onSaved={() => void loadProfileData(activeProfileId, isDemoProfile, true)}
              />
            </div>

            {activeView === "carreras" && (
              <RunView
                key={activeProfileId}
                userId={activeProfileId}
                isDemo={activeProfile?.is_demo === true}
                initialRunId={openRunId}
              />
            )}

            {activeView === "historial" && (
              <HistoryView
                key={activeProfileId}
                userId={activeProfileId}
                isDemo={isDemoProfile}
                onRated={() => void loadProfileData(activeProfileId, isDemoProfile, true)}
                onOpenRun={(runId) => {
                  setOpenRunId(runId);
                  setActiveView("carreras");
                }}
              />
            )}

            {activeView === "calendario" && (
              <PlanCalendar
                key={activeProfileId}
                userId={activeProfileId}
                today={dashboard?.as_of}
              />
            )}

            {activeView === "salud" && (
              <HealthView
                key={activeProfileId}
                userId={activeProfileId}
                fitness={dashboard?.fitness}
              />
            )}

            {activeView === "resumen" && (
              <SummaryView
                dashboard={dashboard}
                activePlan={activePlan}
                prescription={prescription}
                isRestMode={isRestMode}
                coach={coachCard}
              />
            )}

            {activeView === "briefing" && dashboard && activePlan && (
              <BriefingView
                key={activeProfileId}
                dashboard={dashboard}
                activePlan={activePlan}
                prescription={prescription}
                isRestMode={isRestMode}
                coach={coachCard}
                onClose={() => setActiveView("resumen")}
              />
            )}

            {activeView === "coach" && dashboard && (
              <CoachView
                dashboard={dashboard}
                citations={prescription?.citations ?? []}
                coach={coachCard}
                isRestDay={isRestDay(prescription)}
              />
            )}

            {activeView === "nutricion" && dashboard && activePlan && (
              <NutritionView
                dashboard={dashboard}
                activePlan={activePlan}
                sessionTitle={prescription?.session_title ?? null}
                isRestMode={isRestMode}
                isRestDay={isRestDay(prescription)}
                isRecalculating={isRecalculating}
                onPostpone={() => void handlePostponeOrRestore("total_rest")}
                onRestore={() => void handlePostponeOrRestore("planned_workout")}
              />
            )}

            {/* Outside the dashboard condition: usable before any data, and kept while it reloads. */}
            {activeView === "nutricion" && (
              <WeightCard
                key={activeProfileId}
                userId={activeProfileId}
                isDemo={isDemoProfile}
                onSaved={() => void loadProfileData(activeProfileId, isDemoProfile, true)}
              />
            )}

            {activeView === "entreno" && dashboard && (
              <TrainingTabs userId={activeProfileId} load={dashboard.load}>
                {prescription?.training_session && !isRestMode ? (
                  <TodaySession
                    session={prescription.training_session}
                    onStartStrength={(exercises) => {
                      setGymPlan(exercises);
                      setActiveView("gimnasio");
                    }}
                  />
                ) : (
                  <StateNotice
                    kind="empty"
                    message={
                      isRestMode ? "Hoy toca descanso." : "No hay una sesión estructurada para hoy."
                    }
                  />
                )}
              </TrainingTabs>
            )}
          </>
        )}
      </main>

      <EvidenceDrawer
        isOpen={isEvidenceOpen}
        onClose={() => setIsEvidenceOpen(false)}
        citations={prescription?.citations ?? []}
      />

      {liveEnabled && (
        <ByokModal
          isOpen={isByokModalOpen}
          provider={byokProvider}
          apiKey={byokKey}
          isSubmitting={isByokSubmitting}
          errorMessage={byokError}
          onChangeProvider={setByokProvider}
          onChangeApiKey={setByokKey}
          onClearKey={() => {
            setByokKey("");
            setMode("demo");
          }}
          onSubmit={() => void handleRunLiveByok()}
          onClose={() => setIsByokModalOpen(false)}
        />
      )}
    </div>
  );
}
