import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";
import type { PlanVariant } from "../../api/client";
import { useMockStore } from "../MockStoreContext";
import { type AlternativeActivitySubmission, isDemoScenario } from "../types";
import { AlternativeActivityModal } from "./AlternativeActivityModal";
import {
  DayOverviewSlide,
  GeneralStatusSlide,
  RecoverySlide,
  SleepSlide,
} from "./BriefingDataSlides";
import { DecisionSlide, GymSessionSlide } from "./BriefingDecisionSlides";
import { BriefingNutritionSlide } from "./BriefingNutritionSlide";
import { BriefingProgressBar } from "./BriefingProgressBar";
import {
  BRIEFING_AI_NOTICE,
  type BriefingSlideId,
  getAuroraStyle,
  getBriefingSlides,
  getDualGymRoutine,
  getLatestAlternativeLog,
  getTodayPlanItem,
  SLIDE_TITLES,
} from "./briefingModel";
import { CoachRecommendationCard } from "./CoachRecommendationCard";
import { EvidenceSheet } from "./EvidenceSheet";
import { ReactiveRestSlide } from "./ReactiveRestSlide";

export const STORY_SLIDE_DURATION_MS = 6000;
const SWIPE_THRESHOLD_PX = 45;

const PRIMARY_BTN =
  "h-[50px] rounded-full bg-[#0066DB] px-4 text-[16px] font-semibold text-white transition-opacity hover:opacity-92 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink";
const SECONDARY_BTN =
  "h-[50px] rounded-full bg-[#E5E5EA] px-4 text-[15.5px] font-semibold text-[#1C1C1E] transition-colors hover:bg-[#D1D1D6] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink";

function getPrefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function BriefingFlow() {
  const {
    state,
    setOverlay,
    setActiveTab,
    loadMissedSessionAdjustment,
    loadPrescription,
    decideBriefing,
    logAlternativeActivity,
    clearDailyDecisionError,
    recalculateDayNutrition,
    clearNutritionRecalculateError,
  } = useMockStore();
  const {
    activeScenarioId,
    profile,
    sessionLogs,
    missedSessionStatus,
    missedSessionError,
    dailyDecisionStatus,
    dailyDecisionError,
    prescription,
    prescriptionStatus,
    prescriptionError,
    isRestMode,
    nutritionRecalculateStatus,
    nutritionRecalculateError,
    nutritionRecalculateLastVariant,
  } = state;
  const slides = getBriefingSlides(profile);
  const gymRoutine = getDualGymRoutine(profile);
  const today = getTodayPlanItem(profile.week1Days);

  const [slideIndex, setSlideIndex] = useState(0);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [isAlternativeOpen, setIsAlternativeOpen] = useState(false);
  const [isEvidenceOpen, setIsEvidenceOpen] = useState(false);
  const [isPointerHeld, setIsPointerHeld] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(getPrefersReducedMotion);
  const [pendingRetryDecision, setPendingRetryDecision] = useState<
    "accepted_change" | "kept_plan" | null
  >(null);

  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const remainingMsRef = useRef<number>(STORY_SLIDE_DURATION_MS);
  const timerStartRef = useRef<number | null>(null);
  const lastSlideRef = useRef<number>(0);

  const currentIndex = Math.min(slideIndex, slides.length - 1);
  const currentSlide: BriefingSlideId = slides[currentIndex] ?? "db01";
  const aurora = getAuroraStyle(currentSlide, profile);
  const isRestDay = today?.sessionType === "rest" && profile.briefing.kind !== "missed_session";
  const isDecisionSubmitting = dailyDecisionStatus === "submitting";
  const isNutritionRecalculating = nutritionRecalculateStatus === "submitting";
  const isBusy = isDecisionSubmitting || isNutritionRecalculating;
  const isDataSlide =
    currentSlide === "db01" ||
    currentSlide === "db02" ||
    currentSlide === "db03" ||
    currentSlide === "db04";
  const isAiSlide =
    currentSlide === "db05" ||
    currentSlide === "db05b" ||
    currentSlide === "db06a" ||
    currentSlide === "db06b";
  const isDemoProfile = isDemoScenario(activeScenarioId);
  const isModalOpen = isAlternativeOpen || isEvidenceOpen;
  const isAutoAdvancing = isDataSlide && !isModalOpen && !prefersReducedMotion;

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReducedMotion(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (
      currentSlide === "db05" &&
      profile.briefing.kind === "missed_session" &&
      missedSessionStatus === "idle"
    ) {
      void loadMissedSessionAdjustment();
    }
  }, [currentSlide, profile.briefing.kind, missedSessionStatus, loadMissedSessionAdjustment]);

  useEffect(() => {
    if (currentSlide === "db05" && isDemoProfile && prescriptionStatus === "idle") {
      void loadPrescription();
    }
  }, [currentSlide, isDemoProfile, prescriptionStatus, loadPrescription]);

  const goTo = useCallback(
    (nextRaw: number) => {
      const clamped = Math.max(0, Math.min(slides.length - 1, nextRaw));
      clearDailyDecisionError();
      clearNutritionRecalculateError();
      setPendingRetryDecision(null);
      setSlideIndex((prev) => {
        if (clamped !== prev) {
          setDirection(clamped > prev ? "forward" : "backward");
        }
        return clamped;
      });
    },
    [slides.length, clearDailyDecisionError, clearNutritionRecalculateError],
  );

  // Stories-style timed auto-advance for data slides (DB_01 -> DB_04), paused on hold/modal/decision slides
  useEffect(() => {
    if (lastSlideRef.current !== currentIndex) {
      lastSlideRef.current = currentIndex;
      remainingMsRef.current = STORY_SLIDE_DURATION_MS;
    }

    if (!isAutoAdvancing || isPointerHeld) {
      return;
    }

    timerStartRef.current = Date.now();
    const waitMs = Math.max(50, remainingMsRef.current);
    const id = window.setTimeout(() => {
      remainingMsRef.current = STORY_SLIDE_DURATION_MS;
      goTo(currentIndex + 1);
    }, waitMs);

    return () => {
      window.clearTimeout(id);
      if (timerStartRef.current !== null) {
        const elapsed = Date.now() - timerStartRef.current;
        remainingMsRef.current = Math.max(0, remainingMsRef.current - elapsed);
        timerStartRef.current = null;
      }
    };
  }, [currentIndex, goTo, isAutoAdvancing, isPointerHeld]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (isModalOpen) return;
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
    const target = event.target as HTMLElement | null;
    if (!target?.closest("button")) {
      setIsPointerHeld(true);
    }
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    setIsPointerHeld(false);
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start || isModalOpen) return;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) {
        goTo(currentIndex + 1);
      } else {
        goTo(currentIndex - 1);
      }
    }
  };

  const handlePointerCancel = () => {
    pointerStartRef.current = null;
    setIsPointerHeld(false);
  };

  const advanceToNextOrSummary = () => {
    if (currentIndex < slides.length - 1) {
      goTo(currentIndex + 1);
    } else {
      setActiveTab("resumen");
    }
  };

  const handleAccept = async () => {
    if (isDecisionSubmitting) return;
    setPendingRetryDecision("accepted_change");
    const ok = await decideBriefing("accepted_change");
    if (ok) {
      setPendingRetryDecision(null);
      advanceToNextOrSummary();
    }
  };

  const handleKeepPlan = async () => {
    if (isDecisionSubmitting) return;
    setPendingRetryDecision("kept_plan");
    const ok = await decideBriefing("kept_plan");
    if (ok) {
      setPendingRetryDecision(null);
      advanceToNextOrSummary();
    }
  };

  const handleRetryDecision = async () => {
    const decision = pendingRetryDecision ?? "accepted_change";
    const ok = await decideBriefing(decision);
    if (ok) {
      setPendingRetryDecision(null);
      advanceToNextOrSummary();
    }
  };

  const handleOpenAlternative = () => {
    clearDailyDecisionError();
    setPendingRetryDecision(null);
    setIsAlternativeOpen(true);
  };

  const handleCancelAlternative = () => {
    clearDailyDecisionError();
    setIsAlternativeOpen(false);
  };

  const handleSaveAlternative = async (submission: AlternativeActivitySubmission) => {
    const ok = await logAlternativeActivity(submission);
    if (ok) {
      setIsAlternativeOpen(false);
      advanceToNextOrSummary();
    }
  };

  const handleToggleRest = async (planVariant: PlanVariant) => {
    if (isBusy) return;
    clearDailyDecisionError();
    await recalculateDayNutrition(planVariant);
  };

  const handleRetryNutritionRecalculate = async () => {
    const targetVariant: PlanVariant =
      nutritionRecalculateLastVariant ?? (isRestMode ? "planned_workout" : "total_rest");
    await recalculateDayNutrition(targetVariant);
  };

  const renderSlideBody = () => {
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
        if (isRestMode) {
          return <ReactiveRestSlide profile={profile} />;
        }
        return (
          <div className="space-y-3">
            <DecisionSlide
              profile={profile}
              missedSessionStatus={missedSessionStatus}
              missedSessionError={missedSessionError}
              onRetryMissedSession={() => {
                void loadMissedSessionAdjustment();
              }}
            />
            {isDemoProfile && (
              <CoachRecommendationCard
                prescription={prescription}
                status={prescriptionStatus}
                errorMessage={prescriptionError}
                onOpenEvidence={() => {
                  setIsEvidenceOpen(true);
                  if (prescriptionStatus === "idle") {
                    void loadPrescription();
                  }
                }}
                onRetry={() => {
                  void loadPrescription();
                }}
              />
            )}
          </div>
        );
      case "db05b":
        if (isRestMode) {
          return <ReactiveRestSlide profile={profile} />;
        }
        return gymRoutine ? <GymSessionSlide routine={gymRoutine} /> : null;
      case "db06a":
      case "db06b":
        return (
          <BriefingNutritionSlide
            variant={currentSlide}
            profile={profile}
            gymRoutine={gymRoutine}
            alternativeLog={getLatestAlternativeLog(sessionLogs)}
            isRestMode={isRestMode}
          />
        );
    }
  };

  const renderFooterActions = () => {
    switch (currentSlide) {
      case "db01":
        return (
          <button
            type="button"
            onClick={() => goTo(currentIndex + 1)}
            className={`w-full ${PRIMARY_BTN}`}
          >
            Comenzar resumen
          </button>
        );
      case "db02":
        return (
          <button
            type="button"
            onClick={() => goTo(currentIndex + 1)}
            className={`w-full ${PRIMARY_BTN}`}
          >
            Continuar a Variabilidad
          </button>
        );
      case "db03":
        return (
          <button
            type="button"
            onClick={() => goTo(currentIndex + 1)}
            className={`w-full ${PRIMARY_BTN}`}
          >
            Estado de entrenamiento
          </button>
        );
      case "db04":
        return (
          <button
            type="button"
            onClick={() => goTo(currentIndex + 1)}
            className={`w-full ${PRIMARY_BTN}`}
          >
            Ver entreno de hoy
          </button>
        );
      case "db05": {
        if (isRestMode) {
          return (
            <div className="grid grid-cols-[1.2fr_1fr] gap-3">
              <button
                type="button"
                disabled={isBusy}
                aria-busy={isNutritionRecalculating || undefined}
                onClick={() => {
                  void handleToggleRest("planned_workout");
                }}
                className={`${PRIMARY_BTN} disabled:opacity-50`}
              >
                {isNutritionRecalculating ? "Restaurando…" : "Restaurar sesión"}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setActiveTab("resumen")}
                className={`${SECONDARY_BTN} disabled:opacity-50`}
              >
                Ir a Resumen
              </button>
            </div>
          );
        }
        if (isRestDay) {
          return (
            <button
              type="button"
              onClick={() => setActiveTab("resumen")}
              className={`w-full ${PRIMARY_BTN}`}
            >
              Ir a Resumen
            </button>
          );
        }
        if (profile.briefing.kind === "safety_veto") {
          return (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isDecisionSubmitting}
                onClick={handleOpenAlternative}
                className={`${SECONDARY_BTN} disabled:opacity-50`}
              >
                Hacer otra cosa
              </button>
              <button
                type="button"
                disabled={isDecisionSubmitting}
                aria-busy={isDecisionSubmitting || undefined}
                onClick={() => {
                  void handleAccept();
                }}
                className={`${PRIMARY_BTN} disabled:opacity-50`}
              >
                {isDecisionSubmitting ? "Guardando…" : "Aceptar cambio"}
              </button>
            </div>
          );
        }
        if (profile.briefing.kind === "moderate_change") {
          return (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isBusy}
                  aria-busy={isDecisionSubmitting || undefined}
                  onClick={() => {
                    void handleKeepPlan();
                  }}
                  className={`${SECONDARY_BTN} disabled:opacity-50`}
                >
                  Mantener plan
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  aria-busy={isDecisionSubmitting || undefined}
                  onClick={() => {
                    void handleAccept();
                  }}
                  className={`${PRIMARY_BTN} disabled:opacity-50`}
                >
                  {isDecisionSubmitting ? "Guardando…" : "Aceptar cambio"}
                </button>
              </div>
              <button
                type="button"
                disabled={isBusy}
                aria-busy={isNutritionRecalculating || undefined}
                onClick={() => {
                  void handleToggleRest("total_rest");
                }}
                className="h-[42px] w-full rounded-full border border-[#3C3C43]/15 bg-white px-4 text-[14px] font-semibold text-[#1C1C1E] transition-colors hover:bg-[#E5E5EA] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink disabled:opacity-50"
              >
                {isNutritionRecalculating ? "Recalculando…" : "Posponer / Descanso"}
              </button>
            </div>
          );
        }
        if (profile.briefing.kind === "missed_session") {
          const isMissedReady =
            missedSessionStatus === "ready" && Boolean(profile.briefing.missedSessionAdjustment);
          return (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("entreno")}
                className={SECONDARY_BTN}
              >
                Ver plan
              </button>
              <button
                type="button"
                disabled={!isMissedReady || isDecisionSubmitting}
                aria-busy={isDecisionSubmitting || undefined}
                onClick={() => {
                  void handleAccept();
                }}
                className={`${PRIMARY_BTN} disabled:cursor-not-allowed disabled:opacity-45`}
              >
                {isDecisionSubmitting ? "Guardando…" : "Entendido"}
              </button>
            </div>
          );
        }
        if (gymRoutine) {
          return (
            <button
              type="button"
              onClick={() => goTo(currentIndex + 1)}
              className={`w-full ${PRIMARY_BTN}`}
            >
              Ver sesión de gimnasio
            </button>
          );
        }
        return (
          <div className="grid grid-cols-[1.15fr_1.2fr] gap-3">
            <button
              type="button"
              disabled={isBusy}
              aria-busy={isNutritionRecalculating || undefined}
              onClick={() => {
                void handleToggleRest("total_rest");
              }}
              className={`${SECONDARY_BTN} px-3 text-[14px] disabled:opacity-50`}
            >
              {isNutritionRecalculating ? "Recalculando…" : "Posponer / Descanso"}
            </button>
            <button
              type="button"
              disabled={isBusy}
              aria-busy={isDecisionSubmitting || undefined}
              onClick={() => {
                void handleAccept();
              }}
              className={`${PRIMARY_BTN} disabled:opacity-50`}
            >
              {isDecisionSubmitting ? "Guardando…" : "Aceptar sesión"}
            </button>
          </div>
        );
      }
      case "db05b":
        if (isRestMode) {
          return (
            <div className="grid grid-cols-[1.2fr_1fr] gap-3">
              <button
                type="button"
                disabled={isBusy}
                aria-busy={isNutritionRecalculating || undefined}
                onClick={() => {
                  void handleToggleRest("planned_workout");
                }}
                className={`${PRIMARY_BTN} disabled:opacity-50`}
              >
                {isNutritionRecalculating ? "Restaurando…" : "Restaurar sesión"}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setActiveTab("resumen")}
                className={`${SECONDARY_BTN} disabled:opacity-50`}
              >
                Ir a Resumen
              </button>
            </div>
          );
        }
        return (
          <div className="grid grid-cols-[1.15fr_1.2fr] gap-3">
            <button
              type="button"
              disabled={isBusy}
              aria-busy={isNutritionRecalculating || undefined}
              onClick={() => {
                void handleToggleRest("total_rest");
              }}
              className={`${SECONDARY_BTN} px-3 text-[14px] disabled:opacity-50`}
            >
              {isNutritionRecalculating ? "Recalculando…" : "Posponer / Descanso"}
            </button>
            <button
              type="button"
              disabled={isBusy}
              aria-busy={isDecisionSubmitting || undefined}
              onClick={() => {
                void handleAccept();
              }}
              className={`${PRIMARY_BTN} disabled:opacity-50`}
            >
              {isDecisionSubmitting ? "Guardando…" : "Aceptar sesión"}
            </button>
          </div>
        );
      case "db06a":
      case "db06b":
        return (
          <button
            type="button"
            onClick={() => setActiveTab("resumen")}
            className={`w-full ${PRIMARY_BTN}`}
          >
            Ir a Resumen
          </button>
        );
    }
  };

  return (
    <div
      data-testid="briefing-flow"
      data-slide={currentSlide}
      data-paused={isPointerHeld ? "true" : "false"}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerLeave={handlePointerCancel}
      className="absolute inset-0 z-20 flex touch-pan-y select-none flex-col overflow-hidden bg-[#F2F2F7]"
    >
      {/* Penpot Aurora_Top ambient gradient behind StatusBar & top header */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 transition-all duration-300"
        style={{ height: `${aurora.height}px`, background: aurora.background }}
      />

      {/* Top Story Progress Bar + circular Close button */}
      <BriefingProgressBar
        currentIndex={currentIndex}
        totalSlides={slides.length}
        slideTitle={SLIDE_TITLES[currentSlide]}
        slideKey={`${profile.id}-${currentSlide}-${currentIndex}`}
        isAutoAdvancing={isAutoAdvancing}
        isPaused={isPointerHeld}
        durationMs={STORY_SLIDE_DURATION_MS}
        onBack={() => goTo(currentIndex - 1)}
        onNext={() => goTo(currentIndex + 1)}
        onClose={() => setOverlay(null)}
      />

      {/* Scrollable Slide Content with smooth horizontal directional slide animation */}
      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-3">
        <div
          key={`${profile.id}-${currentSlide}`}
          className={direction === "forward" ? "briefing-slide-forward" : "briefing-slide-backward"}
        >
          {renderSlideBody()}
        </div>
      </div>

      {/* Pinned Bottom CTA + Art. 50 EU AI Act Notice + iOS Home Indicator */}
      <div className="relative z-10 shrink-0 bg-gradient-to-t from-[#F2F2F7] via-[#F2F2F7]/96 to-transparent px-4 pt-2 pb-2.5">
        {nutritionRecalculateError && !isAlternativeOpen && (
          <div
            role="alert"
            data-testid="nutrition-recalculate-error"
            className="mb-2.5 space-y-2 rounded-[18px] border border-[#F3B6BE] bg-[#FDECEC] p-3 text-left"
          >
            <p className="text-[12.5px] font-bold text-[#C41E16]">
              No se pudo recalcular la nutrición
            </p>
            <p className="text-[12px] leading-snug text-[#1C1C1E]">{nutritionRecalculateError}</p>
            <p className="text-[11px] leading-snug text-[#5A5A60]">
              No se ha aplicado ningún cambio sin respuesta del servidor.
            </p>
            <button
              type="button"
              disabled={isNutritionRecalculating}
              aria-busy={isNutritionRecalculating || undefined}
              onClick={() => {
                void handleRetryNutritionRecalculate();
              }}
              className="w-full rounded-full bg-[#C41E16] py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {isNutritionRecalculating ? "Reintentando…" : "Reintentar"}
            </button>
          </div>
        )}
        {dailyDecisionError && !isAlternativeOpen && (
          <div
            role="alert"
            data-testid="daily-decision-error"
            className="mb-2.5 space-y-2 rounded-[18px] border border-[#F3B6BE] bg-[#FDECEC] p-3 text-left"
          >
            <p className="text-[12.5px] font-bold text-[#C41E16]">No se pudo guardar tu decisión</p>
            <p className="text-[12px] leading-snug text-[#1C1C1E]">{dailyDecisionError}</p>
            <p className="text-[11px] leading-snug text-[#5A5A60]">
              No se ha aplicado ningún cambio provisional sin respuesta del servidor.
            </p>
            <button
              type="button"
              disabled={isDecisionSubmitting}
              aria-busy={isDecisionSubmitting || undefined}
              onClick={() => {
                void handleRetryDecision();
              }}
              className="w-full rounded-full bg-[#C41E16] py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {isDecisionSubmitting ? "Reintentando…" : "Reintentar"}
            </button>
          </div>
        )}
        {isAiSlide && (
          <p className="mb-2.5 px-2 text-center text-[11px] leading-[1.35] text-[#6C6C72]">
            {BRIEFING_AI_NOTICE}
          </p>
        )}
        {renderFooterActions()}
        <div className="mt-3 flex justify-center" aria-hidden="true">
          <div className="h-[4.5px] w-[134px] rounded-full bg-[#C7C7CC]" />
        </div>
      </div>

      {isAlternativeOpen && (
        <AlternativeActivityModal
          safetyCapTitle={profile.briefing.proposedTitle}
          hasSafetyVeto={profile.briefing.hasSafetyVeto}
          isSubmitting={isDecisionSubmitting}
          errorMessage={dailyDecisionError}
          onSave={(submission) => {
            void handleSaveAlternative(submission);
          }}
          onCancel={handleCancelAlternative}
        />
      )}

      <EvidenceSheet
        isOpen={isEvidenceOpen}
        status={prescriptionStatus}
        prescription={prescription}
        errorMessage={prescriptionError}
        onClose={() => setIsEvidenceOpen(false)}
        onRetry={() => {
          void loadPrescription();
        }}
      />
    </div>
  );
}
