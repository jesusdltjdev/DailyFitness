import { BriefingFlow } from "./briefing/BriefingFlow";
import { useMockStore } from "./MockStoreContext";
import { OnboardingFlow } from "./onboarding/OnboardingFlow";
import { ProfileHubOverlay } from "./profile/ProfileHubOverlay";
import { TrainingConfigOverlay } from "./profile/TrainingConfigOverlay";
import { ConsistencyCalendarDetail } from "./tabs/ConsistencyCalendarDetail";
import { EntrenoTab } from "./tabs/EntrenoTab";
import { FuelingDetailView } from "./tabs/FuelingDetailView";
import { HrvDetailView } from "./tabs/HrvDetailView";
import { NutricionTab } from "./tabs/NutricionTab";
import { RestingHrDetailView } from "./tabs/RestingHrDetailView";
import { ResumenTab } from "./tabs/ResumenTab";
import { SaludTab } from "./tabs/SaludTab";
import { SleepDetailView } from "./tabs/SleepDetailView";
import { WeightDetailView } from "./tabs/WeightDetailView";

export function PhoneScreenContent() {
  const { state, completeOnboarding } = useMockStore();
  const { activeTab, activeOverlay, activeDetail, profile } = state;

  if (activeOverlay === "briefing") {
    return <BriefingFlow />;
  }

  if (activeOverlay === "perfil") {
    return <ProfileHubOverlay />;
  }

  if (activeOverlay === "config_entrenamiento") {
    return <TrainingConfigOverlay />;
  }

  if (activeTab === "resumen" && profile.isColdStart && !profile.onboardingCompleted) {
    return <OnboardingFlow onComplete={completeOnboarding} />;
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
