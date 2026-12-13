import { BriefingFlow } from "./briefing/BriefingFlow";
import { useMockStore } from "./MockStoreContext";
import { OnboardingFlow } from "./onboarding/OnboardingFlow";
import { HealthConnectionsDetail } from "./profile/HealthConnectionsDetail";
import { PrivacyAccountDetail } from "./profile/PrivacyAccountDetail";
import { ProfileHubOverlay } from "./profile/ProfileHubOverlay";
import { TrainingConfigOverlay } from "./profile/TrainingConfigOverlay";
import { UnitsNotificationsDetail } from "./profile/UnitsNotificationsDetail";
import { WeeklySummaryDetail } from "./profile/WeeklySummaryDetail";
import { ActivityHistoryDetail } from "./tabs/ActivityHistoryDetail";
import { ConsistencyCalendarDetail } from "./tabs/ConsistencyCalendarDetail";
import { EntrenoTab } from "./tabs/EntrenoTab";
import { FuelingDetailView } from "./tabs/FuelingDetailView";
import { HrvDetailView } from "./tabs/HrvDetailView";
import { LiveGymView } from "./tabs/LiveGymView";
import { NutricionTab } from "./tabs/NutricionTab";
import { PostGymSummaryDetail } from "./tabs/PostGymSummaryDetail";
import { RestingHrDetailView } from "./tabs/RestingHrDetailView";
import { ResumenTab } from "./tabs/ResumenTab";
import { RoutinesCatalogDetail } from "./tabs/RoutinesCatalogDetail";
import { RunningPreSessionDetail } from "./tabs/RunningPreSessionDetail";
import { RunSessionDetail } from "./tabs/RunSessionDetail";
import { SaludTab } from "./tabs/SaludTab";
import { SleepDetailView } from "./tabs/SleepDetailView";
import { WeightDetailView } from "./tabs/WeightDetailView";

export function PhoneScreenContent() {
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
    return <BriefingFlow />;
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
