import { useState } from "react";
import { useMockStore } from "../MockStoreContext";
import type { AlternativeActivityId } from "../types";
import { AlternativeActivityModal } from "./AlternativeActivityModal";
import {
  DayOverviewSlide,
  GeneralStatusSlide,
  RecoverySlide,
  SleepSlide,
} from "./BriefingDataSlides";
import {
  DecisionConfirmation,
  type DecisionHandlers,
  DecisionSlide,
  GymSessionSlide,
} from "./BriefingDecisionSlides";
import { BriefingProgressBar } from "./BriefingProgressBar";
import {
  type BriefingSlideId,
  getBriefingSlides,
  getDualGymRoutine,
  getLatestAlternativeLog,
  SLIDE_TITLES,
} from "./briefingModel";

export function BriefingFlow() {
  const { state, setOverlay, setActiveTab, decideBriefing, logAlternativeActivity } =
    useMockStore();
  const { profile, sessionLogs } = state;
  const slides = getBriefingSlides(profile);
  const gymRoutine = getDualGymRoutine(profile);
  const [slideIndex, setSlideIndex] = useState(0);
  const [isAlternativeOpen, setIsAlternativeOpen] = useState(false);

  const currentIndex = Math.min(slideIndex, slides.length - 1);
  const currentSlide: BriefingSlideId = slides[currentIndex] ?? "db01";
  const isDecided = profile.briefing.decision !== "pending";
  const isDecisionSlide = currentSlide === "db05" || currentSlide === "db05b";

  const goTo = (index: number) => {
    setSlideIndex(Math.max(0, Math.min(slides.length - 1, index)));
  };

  const handleSaveAlternative = (activityId: AlternativeActivityId) => {
    logAlternativeActivity(activityId);
    setIsAlternativeOpen(false);
  };

  const handlers: DecisionHandlers = {
    onAccept: () => decideBriefing("accepted_change"),
    onKeepPlan: () => decideBriefing("kept_plan"),
    onDoSomethingElse: () => setIsAlternativeOpen(true),
    onPostpone: () => setOverlay(null),
    onViewWeek: () => setActiveTab("entreno"),
    onNextSlide: () => goTo(currentIndex + 1),
  };

  const renderSlide = () => {
    if (isDecisionSlide && isDecided) {
      return (
        <DecisionConfirmation
          profile={profile}
          alternativeLog={getLatestAlternativeLog(sessionLogs)}
          onBackToSummary={() => setActiveTab("resumen")}
        />
      );
    }
    switch (currentSlide) {
      case "db01":
        return <DayOverviewSlide profile={profile} />;
      case "db02":
        return <SleepSlide profile={profile} />;
      case "db03":
        return <RecoverySlide profile={profile} />;
      case "db04":
        return <GeneralStatusSlide profile={profile} />;
      case "db05":
        return (
          <DecisionSlide profile={profile} hasGymSlide={gymRoutine !== null} handlers={handlers} />
        );
      case "db05b":
        return gymRoutine ? <GymSessionSlide routine={gymRoutine} handlers={handlers} /> : null;
    }
  };

  return (
    <div className="space-y-4" data-testid="briefing-flow" data-slide={currentSlide}>
      <BriefingProgressBar
        currentIndex={currentIndex}
        totalSlides={slides.length}
        slideTitle={SLIDE_TITLES[currentSlide]}
        onBack={() => goTo(currentIndex - 1)}
        onNext={() => goTo(currentIndex + 1)}
        onClose={() => setOverlay(null)}
      />
      {renderSlide()}
      {isAlternativeOpen && (
        <AlternativeActivityModal
          safetyCapTitle={profile.briefing.proposedTitle}
          hasSafetyVeto={profile.briefing.hasSafetyVeto}
          onSave={handleSaveAlternative}
          onCancel={() => setIsAlternativeOpen(false)}
        />
      )}
    </div>
  );
}
