import { lazy, Suspense } from "react";
import { useMockStore } from "./MockStoreContext";
import { ResumenTab } from "./tabs/ResumenTab";

// Everything except the landing tab (Resumen) loads on demand to keep the first paint small.
const BriefingFlow = lazy(() =>
  import("./briefing/BriefingFlow").then((m) => ({ default: m.BriefingFlow })),
);
const OnboardingFlow = lazy(() =>
  import("./onboarding/OnboardingFlow").then((m) => ({ default: m.OnboardingFlow })),
);
const HealthConnectionsDetail = lazy(() =>
  import("./profile/HealthConnectionsDetail").then((m) => ({ default: m.HealthConnectionsDetail })),
);
const PrivacyAccountDetail = lazy(() =>
  import("./profile/PrivacyAccountDetail").then((m) => ({ default: m.PrivacyAccountDetail })),
);
const ProfileHubOverlay = lazy(() =>
  import("./profile/ProfileHubOverlay").then((m) => ({ default: m.ProfileHubOverlay })),
);
const TrainingConfigOverlay = lazy(() =>
  import("./profile/TrainingConfigOverlay").then((m) => ({ default: m.TrainingConfigOverlay })),
);
const UnitsNotificationsDetail = lazy(() =>
  import("./profile/UnitsNotificationsDetail").then((m) => ({
    default: m.UnitsNotificationsDetail,
  })),
);
const WeeklySummaryDetail = lazy(() =>
  import("./profile/WeeklySummaryDetail").then((m) => ({ default: m.WeeklySummaryDetail })),
);
const ActivityHistoryDetail = lazy(() =>
  import("./tabs/ActivityHistoryDetail").then((m) => ({ default: m.ActivityHistoryDetail })),
);
const ConsistencyCalendarDetail = lazy(() =>
  import("./tabs/ConsistencyCalendarDetail").then((m) => ({
    default: m.ConsistencyCalendarDetail,
  })),
);
const EntrenoTab = lazy(() => import("./tabs/EntrenoTab").then((m) => ({ default: m.EntrenoTab })));
const FuelingDetailView = lazy(() =>
  import("./tabs/FuelingDetailView").then((m) => ({ default: m.FuelingDetailView })),
);
const HrvDetailView = lazy(() =>
  import("./tabs/HrvDetailView").then((m) => ({ default: m.HrvDetailView })),
);
const LiveGymView = lazy(() =>
  import("./tabs/LiveGymView").then((m) => ({ default: m.LiveGymView })),
);
const NutricionTab = lazy(() =>
  import("./tabs/NutricionTab").then((m) => ({ default: m.NutricionTab })),
);
const PostGymSummaryDetail = lazy(() =>
  import("./tabs/PostGymSummaryDetail").then((m) => ({ default: m.PostGymSummaryDetail })),
);
const RestingHrDetailView = lazy(() =>
  import("./tabs/RestingHrDetailView").then((m) => ({ default: m.RestingHrDetailView })),
);
const RoutinesCatalogDetail = lazy(() =>
  import("./tabs/RoutinesCatalogDetail").then((m) => ({ default: m.RoutinesCatalogDetail })),
);
const RunningPreSessionDetail = lazy(() =>
  import("./tabs/RunningPreSessionDetail").then((m) => ({ default: m.RunningPreSessionDetail })),
);
const RunSessionDetail = lazy(() =>
  import("./tabs/RunSessionDetail").then((m) => ({ default: m.RunSessionDetail })),
);
const SaludTab = lazy(() => import("./tabs/SaludTab").then((m) => ({ default: m.SaludTab })));
const SleepDetailView = lazy(() =>
  import("./tabs/SleepDetailView").then((m) => ({ default: m.SleepDetailView })),
);
const WeightDetailView = lazy(() =>
  import("./tabs/WeightDetailView").then((m) => ({ default: m.WeightDetailView })),
);

function ScreenFallback() {
  return <div className="h-full w-full bg-surface-canvas" aria-busy="true" />;
}

export function PhoneScreenContent() {
  return (
    <Suspense fallback={<ScreenFallback />}>
      <ActiveScreen />
    </Suspense>
  );
}

function ActiveScreen() {
  const {
    state,
    completeOnboarding,
    clearOnboardingError,
    selectRoutine,
    logGymSession,
    setDetail,
  } = useMockStore();
  const { activeTab, activeOverlay, activeDetail, profile, onboardingStatus, onboardingError } =
    state;

  if (activeOverlay === "briefing") {
    // Keyed so a tour step that jumps to another profile or slide opens a fresh briefing.
    return <BriefingFlow key={`${state.activeScenarioId}:${state.briefingStartSlide ?? ""}`} />;
  }

  if (activeOverlay === "perfil") {
    return <ProfileHubOverlay />;
  }

  if (activeOverlay === "config_entrenamiento") {
    return <TrainingConfigOverlay />;
  }

  if (activeOverlay === "conexiones_salud") {
    return <HealthConnectionsDetail />;
  }

  if (activeOverlay === "resumen_semanal") {
    return <WeeklySummaryDetail />;
  }

  if (activeOverlay === "unidades_notificaciones") {
    return <UnitsNotificationsDetail />;
  }

  if (activeOverlay === "privacidad_cuenta") {
    return <PrivacyAccountDetail />;
  }

  if (activeTab === "resumen" && profile.isColdStart && !profile.onboardingCompleted) {
    return (
      <OnboardingFlow
        onComplete={(payload) => {
          void completeOnboarding(payload);
        }}
        isSubmitting={onboardingStatus === "submitting"}
        errorMessage={onboardingError}
        onClearError={clearOnboardingError}
      />
    );
  }

  if (activeDetail === "consistency_calendar") {
    return <ConsistencyCalendarDetail />;
  }

  if (activeDetail === "sleep_detail") {
    return <SleepDetailView />;
  }

  if (activeDetail === "hrv_detail") {
    return <HrvDetailView />;
  }

  if (activeDetail === "resting_hr_detail") {
    return <RestingHrDetailView />;
  }

  if (activeDetail === "weight_detail") {
    return <WeightDetailView />;
  }

  if (activeDetail === "fueling_detail") {
    return <FuelingDetailView />;
  }

  if (activeDetail === "running_pre_session") {
    return <RunningPreSessionDetail />;
  }

  if (activeDetail === "routines_catalog") {
    return <RoutinesCatalogDetail />;
  }

  if (activeDetail === "activity_history") {
    return <ActivityHistoryDetail />;
  }

  if (activeDetail === "run_session_detail") {
    return <RunSessionDetail />;
  }

  if (activeDetail === "post_gym_summary") {
    return <PostGymSummaryDetail />;
  }

  if (activeDetail === "live_gym") {
    const activeRoutine =
      profile.savedRoutines.find((r) => r.id === profile.activeRoutineId) ??
      profile.savedRoutines[0];
    if (activeRoutine) {
      return (
        <LiveGymView
          routine={activeRoutine}
          savedRoutines={profile.savedRoutines}
          onSelectRoutine={selectRoutine}
          onBack={() => setDetail(null)}
          onFinish={(payload) => {
            logGymSession(payload);
            setDetail("post_gym_summary", {
              returnTo: "entreno",
              gymHistoryId: "latest_live",
            });
          }}
        />
      );
    }
  }

  if (activeTab === "salud") {
    return <SaludTab />;
  }

  if (activeTab === "entreno") {
    return <EntrenoTab />;
  }

  if (activeTab === "nutricion") {
    return <NutricionTab />;
  }

  return <ResumenTab />;
}
