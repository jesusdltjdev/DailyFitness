import { BriefingFlow } from "./briefing/BriefingFlow";
import { useMockStore } from "./MockStoreContext";
import { OnboardingFlow } from "./onboarding/OnboardingFlow";
import { ProfileHubOverlay } from "./profile/ProfileHubOverlay";
import { TrainingConfigOverlay } from "./profile/TrainingConfigOverlay";
import { EntrenoTab } from "./tabs/EntrenoTab";
import { NutricionTab } from "./tabs/NutricionTab";
import { ResumenTab } from "./tabs/ResumenTab";
import { SaludTab } from "./tabs/SaludTab";

export function PhoneScreenContent() {
  const { state, completeOnboarding } = useMockStore();
  const { activeTab, activeOverlay, profile } = state;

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
