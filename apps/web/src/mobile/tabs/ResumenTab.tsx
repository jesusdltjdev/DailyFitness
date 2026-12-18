import { useState } from "react";
import {
  getDecisionStatusLabel,
  getLatestAlternativeLog,
  getTodayPlanItem,
  MUSCLE_GROUP_LABELS,
  resolveStartSessionTarget,
  resolveTrainingSlides,
} from "../briefing/briefingModel";
import {
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  type DashboardConsistencyDay,
  type DashboardViewModel,
  formatSignedIntegerEs,
  type MetricTone,
  REACTIVE_REST_TITLE,
} from "../data";
import { formatLongDateEs } from "../data/chartDateAxis";
import { useMockStore } from "../MockStoreContext";
import { DayOneCalibrationCard } from "../onboarding/DayOneCalibrationCard";
import { type GymRoutine, isDemoScenario, MOBILE_AI_NOTICE, type SessionLogEntry } from "../types";
import { SessionsPager } from "./SessionsPager";
import {
  AppleIcon,
  BoltIcon,
  CalendarIcon,
  CheckCircleSolidIcon,
  ChevronRightIcon,
  DashboardErrorCard,
  DashboardLoadingCard,
  DumbbellIcon,
  formatNumberEs,
  HeartPulseIcon,
  MoonIcon,
  ProfileAvatarButton,
  RunnerIcon,
} from "./tabShared";

function toneBadgeClass(tone: MetricTone): string {
  if (tone === "neutral") return "bg-surface-subtle text-text-secondary";
  if (tone === "alert") return "bg-macro-protein/10 text-macro-protein";
  if (tone === "caution") return "bg-domain-strength/8 text-domain-strength-ink";
  return "bg-domain-nutrition/8 text-domain-nutrition-ink";
}

function FitnessRingCard({ dashboard }: { dashboard: DashboardViewModel }) {
  const { fitness } = dashboard;
  const total = fitness.total.value;
  const rest = fitness.rest.value;
  const nutrition = fitness.nutrition.value;
  const activity = fitness.activity.value;
  const weights = fitness.weights.value;

  const r = 40;
  const circumference = 2 * Math.PI * r;
  const gap = 8;
  const restShare = Math.max(0.1, weights.rest);
  const nutritionShare = Math.max(0.1, weights.nutrition);
  const activityShare = Math.max(0.1, weights.activity);

  const restMax = circumference * restShare - gap;
  const nutritionMax = circumference * nutritionShare - gap;
  const activityMax = circumference * activityShare - gap;

  const restArc = rest != null ? Math.max(8, (rest / 100) * restMax) : 0;
  const nutritionArc = nutrition != null ? Math.max(8, (nutrition / 100) * nutritionMax) : 0;
  const activityArc = activity != null ? Math.max(8, (activity / 100) * activityMax) : 0;

  const ringAriaLabel =
    total != null
      ? `Estado físico: ${total} sobre 100, ${fitness.statusLabel.value}`
      : `Estado físico: ${fitness.statusLabel.value}`;

  return (
    <section
      aria-label="Estado físico"
      className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
    >
      <div className="flex items-center gap-4">
        <div
          data-testid="fitness-score-ring"
          role="img"
          aria-label={ringAriaLabel}
          className="relative grid h-[98px] w-[98px] shrink-0 place-items-center"
        >
          <svg
            width="98"
            height="98"
            viewBox="0 0 98 98"
            className="col-start-1 row-start-1 block"
            aria-hidden="true"
          >
            {Array.from({ length: 24 }, (_, idx) => {
              const angle = (idx * 360) / 24;
              return (
                <line
                  key={`tick-${angle}`}
                  x1="49"
                  y1="16"
                  x2="49"
                  y2="19.5"
                  stroke="var(--color-border-hairline)"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  transform={`rotate(${angle} 49 49)`}
                />
              );
            })}
            <g transform="rotate(-86 49 49)">
              <circle
                cx="49"
                cy="49"
                r={r}
                fill="none"
                stroke="var(--color-surface-subtle)"
                strokeWidth="8.5"
              />
              <circle
                cx="49"
                cy="49"
                r={r}
                fill="none"
                stroke="var(--color-domain-sleep)"
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeDasharray={`${restArc} ${circumference}`}
                strokeDashoffset={0}
              />
              <circle
                cx="49"
                cy="49"
                r={r}
                fill="none"
                stroke="var(--color-domain-nutrition)"
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeDasharray={`${nutritionArc} ${circumference}`}
                strokeDashoffset={-(circumference * restShare)}
              />
              <circle
                cx="49"
                cy="49"
                r={r}
                fill="none"
                stroke="var(--color-domain-strength)"
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeDasharray={`${activityArc} ${circumference}`}
                strokeDashoffset={-(circumference * (restShare + nutritionShare))}
              />
            </g>
          </svg>
          <span
            data-testid="fitness-score-value"
            aria-hidden="true"
            className="col-start-1 row-start-1 flex items-center justify-center tabular-nums text-[28px] font-extrabold leading-none text-text-primary"
          >
            {total != null ? total : "—"}
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-text-primary">Estado físico</span>
            <span
              data-testid="fitness-status-badge"
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${toneBadgeClass(fitness.tone.value)}`}
            >
              {fitness.statusLabel.value}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-text-secondary">
                  Descanso ({Math.round(weights.rest * 100)} %)
                </span>
                <span className="tabular-nums font-bold text-text-primary">
                  {rest != null ? rest : "—"}
                </span>
              </div>
              <div className="h-[5px] w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full bg-domain-sleep"
                  style={{ width: `${rest != null ? Math.min(100, Math.max(4, rest)) : 0}%` }}
                />
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-text-secondary">
                  Nutrición ({Math.round(weights.nutrition * 100)} %)
                </span>
                <span className="tabular-nums font-bold text-text-primary">
                  {nutrition != null ? nutrition : "—"}
                </span>
              </div>
              <div className="h-[5px] w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full bg-domain-nutrition"
                  style={{
                    width: `${nutrition != null ? Math.min(100, Math.max(4, nutrition)) : 0}%`,
                  }}
                />
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-text-secondary">
                  Actividad ({Math.round(weights.activity * 100)} %)
                </span>
                <span className="tabular-nums font-bold text-text-primary">
                  {activity != null ? activity : "—"}
                </span>
              </div>
              <div className="h-[5px] w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full bg-domain-strength"
                  style={{
                    width: `${activity != null ? Math.min(100, Math.max(4, activity)) : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function WeeklyConsistencyCard({
  days,
  completedCount,
  streakWeeks,
  onOpenCalendar,
}: {
  days: readonly DashboardConsistencyDay[];
  completedCount: number;
  streakWeeks: number;
  onOpenCalendar: () => void;
}) {
  return (
    <button
      type="button"
      data-testid="weekly-consistency-card"
      onClick={onOpenCalendar}
      className="w-full rounded-[22px] bg-surface-card p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <CheckCircleSolidIcon className="h-4 w-4 text-domain-nutrition" />
          <h2 className="text-[14px] font-bold text-text-primary">Constancia semanal</h2>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="whitespace-nowrap rounded-full bg-domain-running/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-running-ink">
            {streakWeeks} sem · ilustr.
          </span>
          <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {days.map((day) => {
          const isCompleted = day.status === "completed";
          const isToday = day.isToday;
          const isFuturePlanned = day.status === "planned";

          const circleClass = isCompleted
            ? isToday
              ? "bg-domain-nutrition text-surface-card ring-2 ring-domain-running ring-offset-1"
              : "bg-domain-nutrition text-surface-card"
            : isToday
              ? "border-2 border-domain-running bg-surface-card text-domain-running"
              : isFuturePlanned
                ? "border border-dashed border-border-hairline bg-surface-card text-transparent"
                : "bg-surface-subtle text-text-tertiary";

          return (
            <div
              key={day.isoDate}
              data-testid="consistency-day"
              data-iso-date={day.isoDate}
              data-status={day.status}
              data-today={isToday ? "true" : undefined}
              className="flex flex-col items-center gap-1"
            >
              <div
                className={`flex h-7 w-7 min-[360px]:h-8 min-[360px]:w-8 items-center justify-center rounded-full ${circleClass}`}
                title={`${day.dateLabel}: ${day.summary}`}
              >
                {isCompleted ? (
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path
                      d="M3 7.4L5.8 10.1L11.2 4.3"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : isToday ? (
                  <span className="h-2.5 w-2.5 rounded-full bg-domain-running" />
                ) : isFuturePlanned ? null : (
                  <span className="h-[1.8px] w-2.5 rounded-full bg-text-tertiary" />
                )}
              </div>
              <span
                aria-current={isToday ? "date" : undefined}
                className={`text-[11px] font-semibold ${
                  isToday
                    ? "text-domain-running-ink"
                    : isCompleted
                      ? "text-text-primary"
                      : "text-text-muted"
                }`}
              >
                {day.dayKey}
              </span>
              {isToday && (
                <span className="text-[9px] font-bold leading-none text-domain-running-ink">
                  Hoy
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-[11.5px]">
        <span className="text-text-secondary">
          {completedCount === 1 ? "1 sesión" : `${completedCount} sesiones`} en últimos 7 días
        </span>
        <span className="shrink-0 whitespace-nowrap font-semibold text-domain-running-ink">
          Ver calendario
        </span>
      </div>
    </button>
  );
}

function MiniRouteMapThumb() {
  return (
    <div className="relative h-[58px] w-[58px] shrink-0 overflow-hidden rounded-[14px] border border-border-hairline bg-[#F3F4F6]">
      <svg viewBox="0 0 58 58" className="h-full w-full" aria-hidden="true">
        <rect x="0" y="0" width="58" height="58" fill="#F2F3F5" />
        <path
          d="M0 10H58M0 32H58M18 0V58M42 0V58"
          stroke="var(--color-surface-card)"
          strokeWidth="3.2"
        />
        <rect x="4" y="6" width="22" height="36" rx="6" fill="#DCEFD8" />
        <rect x="34" y="8" width="20" height="24" rx="5" fill="#DCEFD8" />
        <path
          d="M15 44 C13 28 24 14 38 16 C48 18 47 36 33 43 C24 47 17 47 15 44 Z"
          fill="none"
          stroke="var(--color-domain-running-ink)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx="15"
          cy="44"
          r="3.2"
          fill="var(--color-domain-nutrition)"
          stroke="var(--color-surface-card)"
          strokeWidth="1.2"
        />
        <circle
          cx="22"
          cy="45.5"
          r="2.6"
          fill="var(--color-domain-running-ink)"
          stroke="var(--color-surface-card)"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
}

function RecentActivityPill({ sessionLogs }: { sessionLogs: SessionLogEntry[] }) {
  const [expanded, setExpanded] = useState(false);

  if (sessionLogs.length === 0) return null;

  return (
    <section className="rounded-[18px] border border-domain-running/20 bg-[#EAF3FF]/75 px-3.5 py-2.5">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#005EC4]" aria-hidden="true" />
          <span className="truncate text-[11.5px] font-semibold text-[#005EC4]">
            Actividad reciente de esta sesión ({sessionLogs.length})
          </span>
        </div>
        <span className="shrink-0 text-[11px] font-semibold text-[#005EC4]">
          {expanded ? "Ocultar" : "Ver"}
        </span>
      </button>

      {expanded && (
        <ul className="mt-2 space-y-1.5 border-t border-domain-running/15 pt-2">
          {sessionLogs.map((entry) => (
            <li
              key={entry.id}
              className="rounded-[12px] bg-white px-2.5 py-1.5 text-[11px] leading-snug text-text-primary"
            >
              {entry.summary}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function GymPreviewSlide({ routine, onOpen }: { routine: GymRoutine; onOpen: () => void }) {
  const firstExercise = routine.exercises[0];
  return (
    <button
      type="button"
      data-testid="resumen-training-gym-slide"
      onClick={onOpen}
      className="flex w-full flex-1 flex-col rounded-[24px] p-4 text-left transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-domain-strength-ink">
          <DumbbellIcon className="h-4 w-4 text-domain-strength" />
          <span className="text-[13px] font-bold">Entrenamiento</span>
        </div>
        <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-text-muted">
          Hoy
          <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
        </span>
      </div>
      <p className="mt-1.5 text-[16.5px] font-bold leading-snug text-text-primary">
        Gimnasio · {routine.name}
      </p>
      <p className="mt-0.5 text-[12px] text-text-secondary">{routine.durationMin} min</p>
      {routine.muscleGroups.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1" aria-label="Grupos musculares">
          {routine.muscleGroups.slice(0, 3).map((group) => (
            <li
              key={group}
              className="rounded-full bg-[#FDEBD9] px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-strength-ink"
            >
              {MUSCLE_GROUP_LABELS[group]}
            </li>
          ))}
        </ul>
      )}
      {firstExercise && (
        <p className="mt-2 text-[11.5px] text-text-secondary">
          {firstExercise.name} · {firstExercise.sets}×{firstExercise.reps}
        </p>
      )}
      <span className="mt-auto pt-2 text-[12px] font-semibold text-domain-strength-ink">
        Abrir entrenamiento
      </span>
    </button>
  );
}

export function ResumenTab() {
  const {
    state,
    setOverlay,
    setActiveTab,
    setDetail,
    resetScenario,
    reloadDashboard,
    recalculateDayNutrition,
    setResumenTrainingPage,
    displayTodayIso,
  } = useMockStore();
  const {
    activeScenarioId,
    profile,
    sessionLogs,
    dashboard,
    dashboardStatus,
    dashboardError,
    isRestMode,
    nutritionRecalculateStatus,
    nutritionRecalculateError,
    nutritionRecalculateLastVariant,
  } = state;
  const resumenTrainingPage = state.resumenTrainingPage ?? 0;
  const isRecalculating = nutritionRecalculateStatus === "submitting";
  const activeRoutine = profile.savedRoutines.find((r) => r.id === profile.activeRoutineId);
  const todayItem =
    profile.week1Days.find((day) => day.status === "today" || day.status === "reallocated") ??
    profile.week1Days[4];

  const { briefing, nutrition } = profile;
  const startTarget = resolveStartSessionTarget(getTodayPlanItem(profile.week1Days), {
    isRestMode,
    hasGymRoutine: profile.hasGymAccess && activeRoutine !== undefined,
  });
  const statusLabel = isRestMode ? REACTIVE_REST_TITLE : getDecisionStatusLabel(briefing);
  const againstRecommendation =
    !isRestMode &&
    briefing.decision === "logged_alternative" &&
    Boolean(getLatestAlternativeLog(sessionLogs)?.againstRecommendation);
  const activeTitle = isRestMode
    ? REACTIVE_REST_TITLE
    : briefing.decision === "kept_plan"
      ? briefing.storedPlanTitle
      : briefing.proposedTitle;

  const { running: showRunningSlide, gym: showGymSlide } = resolveTrainingSlides(
    getTodayPlanItem(profile.week1Days),
    { isRestMode, hasGymRoutine: profile.hasGymAccess && activeRoutine !== undefined },
  );

  const isDayOneCalibration = activeScenarioId === "onboarding" && profile.onboardingCompleted;
  const isDemo = isDemoScenario(activeScenarioId);

  const headerDateText = dashboard
    ? dashboard.headerDateLong.value
    : formatLongDateEs(displayTodayIso);

  // Render body based on demo API status — never show stale mock numbers on error or loading.
  const renderDemoContent = (dash: DashboardViewModel) => {
    const intake = dash.nutrition.intake.value;
    const kcalTarget = nutrition.kcalTarget;
    const remainingKcal = intake ? kcalTarget - intake.kcal : null;
    const nutritionPct = intake ? Math.min(1, intake.kcal / Math.max(1, kcalTarget)) : 0;
    const nutRadius = 31;
    const nutCirc = 2 * Math.PI * nutRadius;

    const proteinPct = intake
      ? Math.min(100, Math.round((intake.proteinG / Math.max(1, nutrition.proteinG)) * 100))
      : 0;
    const carbsPct = intake
      ? Math.min(100, Math.round((intake.carbsG / Math.max(1, nutrition.carbsG)) * 100))
      : 0;
    const fatPct = intake
      ? Math.min(100, Math.round((intake.fatG / Math.max(1, nutrition.fatG)) * 100))
      : 0;

    const isVeto = briefing.hasSafetyVeto || dash.load.tone.value === "alert";
    const latestActivity = dash.consistency.latestActivity.value;
    const cardioFatiguePct = dash.load.illustrativeCardioFatiguePct.value;
    const cnsFatiguePct = dash.load.illustrativeCnsFatiguePct.value;
    const systemicLabel =
      dash.load.tone.value === "alert"
        ? "Elevada"
        : dash.load.tone.value === "caution"
          ? "Moderada"
          : dash.load.tone.value === "neutral"
            ? "Sin clasificar"
            : "Equilibrada";

    return (
      <>
        {/* Compact Briefing / Schedule pill bar */}
        <button
          type="button"
          onClick={() => setOverlay("briefing")}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-[16px] bg-white px-3.5 py-2.5 text-left shadow-[0_1px_6px_rgba(28,28,30,0.04)] transition-colors hover:bg-white/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          <div className="flex min-w-0 items-center gap-2">
            <CalendarIcon className="h-4 w-4 shrink-0 text-[#005EC4]" />
            <span
              data-testid="briefing-decision-status"
              className="truncate text-[12.5px] font-medium text-text-primary"
            >
              Briefing de hoy · {statusLabel}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {againstRecommendation && (
              <span className="rounded-full bg-[#FDECEC] px-2 py-0.5 text-[10px] font-bold text-macro-protein">
                Hecho contra la recomendación
              </span>
            )}
            <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
          </div>
        </button>

        <RecentActivityPill sessionLogs={sessionLogs} />

        {/* 3-segment Estado físico ring card (API) */}
        <FitnessRingCard dashboard={dash} />

        {/* Constancia semanal card (API week workouts + illustrative streak) */}
        <WeeklyConsistencyCard
          days={dash.consistency.weekDays.value}
          completedCount={dash.consistency.completedCount.value}
          streakWeeks={dash.consistency.streakWeeks.value}
          onOpenCalendar={() => setDetail("consistency_calendar")}
        />

        {/* Entrenamiento de hoy card: running slide + gym preview slide (dots only with two) */}
        <div
          data-testid="resumen-training-card"
          className="rounded-[24px] bg-white pb-1 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
        >
          <SessionsPager
            slides={[
              ...(showRunningSlide
                ? [
                    {
                      key: "running",
                      content: (
                        <button
                          type="button"
                          data-testid="resumen-training-running-slide"
                          onClick={() =>
                            setDetail("running_pre_session", {
                              returnTo: "resumen",
                              runningPreviewId: null,
                            })
                          }
                          className="w-full flex-1 rounded-[24px] p-4 text-left transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[#005EC4]">
                              <RunnerIcon className="h-4 w-4" />
                              <span className="text-[13px] font-bold">Entrenamiento</span>
                            </div>
                            <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-text-muted">
                              Hoy
                              <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
                            </span>
                          </div>

                          <p
                            data-testid="resumen-today-title"
                            className="mt-1.5 text-[16.5px] font-bold leading-snug text-text-primary"
                          >
                            {activeTitle}
                          </p>
                          <p className="mt-0.5 text-[12px] text-text-secondary">
                            {isRestMode
                              ? "Descanso reactivo · Sin combustible de entreno"
                              : (todayItem?.subtitle ?? briefing.rationale)}
                          </p>

                          {!isRestMode && briefing.affectedDetail && (
                            <p className="mt-1.5 inline-block rounded-full bg-[#FDECEC] px-2.5 py-0.5 text-[10.5px] font-semibold text-macro-protein">
                              {briefing.affectedDetail}
                            </p>
                          )}

                          {isRestMode ? (
                            <p className="mt-2.5 inline-block rounded-full bg-[#E9F8EE] px-2.5 py-1 text-[11px] font-semibold text-macro-carbs">
                              Sin sesiones hoy · Presupuesto recalculado
                            </p>
                          ) : (
                            <>
                              {/* Structured interval intensity block bars */}
                              <div
                                data-testid="resumen-structure-strip"
                                role="img"
                                aria-label="Estructura ilustrativa de la sesión: calentamiento, cinco series con pausas y vuelta a la calma"
                                className="mt-3 flex h-[34px] items-end gap-1"
                              >
                                <div className="h-[18px] flex-[1.5] rounded-[4px] bg-[#85BEFF]" />
                                <div
                                  className={`h-[32px] flex-1 rounded-[4px] ${
                                    isVeto ? "bg-domain-running" : "bg-[#E02820]"
                                  }`}
                                />
                                <div className="h-[12px] w-2.5 rounded-[3px] bg-[#D1D1D6]" />
                                <div
                                  className={`h-[32px] flex-1 rounded-[4px] ${
                                    isVeto ? "bg-domain-running" : "bg-[#E02820]"
                                  }`}
                                />
                                <div className="h-[12px] w-2.5 rounded-[3px] bg-[#D1D1D6]" />
                                <div
                                  className={`h-[32px] flex-1 rounded-[4px] ${
                                    isVeto ? "bg-domain-running" : "bg-[#E02820]"
                                  }`}
                                />
                                <div className="h-[12px] w-2.5 rounded-[3px] bg-[#D1D1D6]" />
                                <div
                                  className={`h-[32px] flex-1 rounded-[4px] ${
                                    isVeto ? "bg-domain-running" : "bg-[#E02820]"
                                  }`}
                                />
                                <div className="h-[12px] w-2.5 rounded-[3px] bg-[#D1D1D6]" />
                                <div
                                  className={`h-[32px] flex-1 rounded-[4px] ${
                                    isVeto ? "bg-domain-running" : "bg-[#E02820]"
                                  }`}
                                />
                                <div className="h-[15px] flex-[1.2] rounded-[4px] bg-[#D1D1D6]" />
                              </div>
                              <ul
                                data-testid="resumen-structure-legend"
                                aria-hidden="true"
                                className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] font-medium text-text-secondary"
                              >
                                <li className="inline-flex items-center gap-1">
                                  <span className="h-1.5 w-3 rounded-[2px] bg-[#85BEFF]" />
                                  Calentamiento
                                </li>
                                <li className="inline-flex items-center gap-1">
                                  <span
                                    className={`h-1.5 w-3 rounded-[2px] ${
                                      isVeto ? "bg-domain-running" : "bg-[#E02820]"
                                    }`}
                                  />
                                  Series
                                </li>
                                <li className="inline-flex items-center gap-1">
                                  <span className="h-1.5 w-3 rounded-[2px] bg-[#D1D1D6]" />
                                  Pausas y vuelta a la calma
                                </li>
                                <li className="basis-full text-text-muted">
                                  Estructura ilustrativa de la sesión
                                </li>
                              </ul>
                            </>
                          )}
                        </button>
                      ),
                    },
                  ]
                : []),
              ...(showGymSlide && activeRoutine
                ? [
                    {
                      key: "gym",
                      content: (
                        <GymPreviewSlide
                          routine={activeRoutine}
                          onOpen={() => setDetail("live_gym", { returnTo: "resumen" })}
                        />
                      ),
                    },
                  ]
                : []),
            ]}
            page={resumenTrainingPage}
            onPageChange={setResumenTrainingPage}
            label="Entrenamiento de hoy"
            testId="resumen-training-pager"
          />
        </div>

        {isRestMode && (
          <section
            aria-label="Restaurar sesión pospuesta"
            data-testid="resumen-rest-banner"
            className="space-y-2 rounded-[18px] border border-[#BFE6CB] bg-[#E9F8EE] px-3.5 py-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11.5px] font-semibold text-macro-carbs">
                Día de descanso total activo (solo en esta sesión).
              </p>
              <button
                type="button"
                disabled={isRecalculating}
                aria-busy={isRecalculating || undefined}
                onClick={() => {
                  void recalculateDayNutrition("planned_workout");
                }}
                className="shrink-0 rounded-full bg-domain-running-ink px-3 py-1 text-[11.5px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isRecalculating ? "Restaurando…" : "Restaurar sesión"}
              </button>
            </div>
            {nutritionRecalculateError && (
              <div
                role="alert"
                data-testid="nutrition-recalculate-error"
                className="space-y-1.5 rounded-[12px] border border-[#F3B6BE] bg-[#FDECEC] p-2 text-left"
              >
                <p className="text-[11px] font-semibold text-macro-protein">
                  {nutritionRecalculateError}
                </p>
                <button
                  type="button"
                  disabled={isRecalculating}
                  onClick={() => {
                    void recalculateDayNutrition(
                      nutritionRecalculateLastVariant ?? "planned_workout",
                    );
                  }}
                  className="min-h-[44px] rounded-full bg-macro-protein px-2.5 py-1 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  Reintentar
                </button>
              </div>
            )}
          </section>
        )}

        {/* Última actividad card (API workouts.at(-1)) */}
        <button
          type="button"
          onClick={() => setDetail("activity_history", { returnTo: "resumen" })}
          className="w-full rounded-[24px] bg-white p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[#005EC4]">
              <RunnerIcon className="h-4 w-4" />
              <span className="text-[13px] font-bold">Última actividad</span>
            </div>
            <span className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-[#005EC4]">
              Ver historial
              <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
            </span>
          </div>

          {latestActivity ? (
            <div className="flex items-center gap-3">
              <MiniRouteMapThumb />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-bold text-text-primary">
                  {latestActivity.title}
                </p>
                <p className="mt-0.5 truncate text-[11.5px] text-text-muted">
                  {latestActivity.dateLabel}
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="tabular-nums line-clamp-2 min-w-0 text-[11.5px] font-semibold text-text-primary">
                    {latestActivity.metricsSummary}
                  </span>
                  <span className="shrink-0 rounded-full bg-[#EAF3FF] px-2 py-0.5 text-[10.5px] font-semibold text-[#005EC4]">
                    {latestActivity.loadBadge}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[12.5px] text-text-secondary">
              Sin actividades registradas en los últimos 14 días.
            </p>
          )}
        </button>

        {/* Nutrición summary card (API budget + today's intake) */}
        <button
          type="button"
          onClick={() => setActiveTab("nutricion")}
          className="w-full rounded-[24px] bg-white p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-macro-carbs">
              <AppleIcon className="h-4 w-4" />
              <span className="text-[13px] font-bold">Nutrición</span>
            </div>
            <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-text-secondary">
              {remainingKcal == null
                ? "Sin ingesta"
                : remainingKcal >= 0
                  ? `Restan ${formatNumberEs(remainingKcal)} kcal`
                  : `${formatNumberEs(Math.abs(remainingKcal))} kcal extra`}
              <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
            </span>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="relative flex h-[78px] w-[78px] shrink-0 items-center justify-center">
              <svg
                width="78"
                height="78"
                viewBox="0 0 78 78"
                className="-rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="39"
                  cy="39"
                  r={nutRadius}
                  fill="none"
                  stroke="var(--color-border-hairline)"
                  strokeWidth="6"
                />
                <circle
                  cx="39"
                  cy="39"
                  r={nutRadius}
                  fill="none"
                  stroke="var(--color-text-primary)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`${nutritionPct * nutCirc} ${nutCirc}`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="tabular-nums text-[15px] font-extrabold leading-none text-text-primary">
                  {formatNumberEs(intake ? intake.kcal : kcalTarget)}
                </span>
                <span className="tabular-nums mt-0.5 text-[10px] font-medium text-text-muted">
                  {intake ? `/ ${formatNumberEs(kcalTarget)}` : "kcal meta"}
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-text-secondary">Proteína</span>
                  <span className="tabular-nums font-semibold text-text-primary">
                    {intake
                      ? `${intake.proteinG} / ${nutrition.proteinG} g`
                      : `${nutrition.proteinG} g`}
                  </span>
                </div>
                <div className="mt-0.5 h-[4px] w-full overflow-hidden rounded-full bg-[#F0F0F5]">
                  <div
                    className="h-full rounded-full bg-[#E02820]"
                    style={{ width: `${proteinPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-text-secondary">Carbos</span>
                  <span className="tabular-nums font-semibold text-text-primary">
                    {intake ? `${intake.carbsG} / ${nutrition.carbsG} g` : `${nutrition.carbsG} g`}
                  </span>
                </div>
                <div className="mt-0.5 h-[4px] w-full overflow-hidden rounded-full bg-[#F0F0F5]">
                  <div
                    className="h-full rounded-full bg-domain-nutrition"
                    style={{ width: `${carbsPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-text-secondary">Grasas</span>
                  <span className="tabular-nums font-semibold text-text-primary">
                    {intake ? `${intake.fatG} / ${nutrition.fatG} g` : `${nutrition.fatG} g`}
                  </span>
                </div>
                <div className="mt-0.5 h-[4px] w-full overflow-hidden rounded-full bg-[#F0F0F5]">
                  <div
                    className="h-full rounded-full bg-[#EAB308]"
                    style={{ width: `${fatPct}%` }}
                  />
                </div>
              </div>

              <p className="tabular-nums pt-0.5 text-[11px] font-medium text-text-secondary">
                Banco semanal: {formatSignedIntegerEs(dash.nutrition.weeklyBankNetKcal.value)} kcal
              </p>
            </div>
          </div>
        </button>

        {/* 2-col Sueño & VHR cards (API) */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setDetail("sleep_detail")}
            className="rounded-[22px] bg-white p-3.5 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            <div className="flex items-center justify-between text-[#4340B8]">
              <span className="inline-flex items-center gap-1 text-[13px] font-bold">
                <MoonIcon className="h-3.5 w-3.5" />
                Sueño
              </span>
              <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
            </div>
            <p className="tabular-nums mt-2 text-[20px] font-extrabold leading-none text-text-primary">
              {dash.sleep.durationLabel.value}
            </p>
            <span className="mt-2.5 inline-block rounded-full bg-[#EFEFFE] px-2.5 py-0.5 text-[11px] font-semibold text-[#4340B8]">
              {dash.sleep.efficiencyLabel.value}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDetail("hrv_detail")}
            className="rounded-[22px] bg-white p-3.5 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            <div className="flex items-center justify-between text-[#005EC4]">
              <span className="inline-flex items-center gap-1 text-[13px] font-bold">
                <HeartPulseIcon className="h-3.5 w-3.5" />
                VHR
              </span>
              <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
            </div>
            <p className="tabular-nums mt-2 text-[20px] font-extrabold leading-none text-text-primary">
              {dash.hrv.todayMs.value != null ? dash.hrv.todayMs.value : "—"}
              <span className="ml-1 text-[12px] font-medium text-text-muted">ms</span>
            </p>
            <span
              className={`mt-2.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${toneBadgeClass(dash.hrv.tone.value)}`}
            >
              {dash.hrv.statusLabel.value}
            </span>
          </button>
        </div>

        {/* Fatiga sistémica card (API status + illustrative cardio/SNC gauges) */}
        <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-text-primary">
              <BoltIcon className="h-4 w-4" />
              <h2 className="text-[13.5px] font-bold">Fatiga sistémica</h2>
            </div>
            <span className="text-[12px] font-medium text-text-secondary">{systemicLabel}</span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-3">
            <div>
              <p className="tabular-nums text-[12px] font-semibold text-[#005EC4]">
                Cardio {cardioFatiguePct} %
              </p>
              <div className="mt-1.5 h-[5px] w-full overflow-hidden rounded-full bg-border-hairline">
                <div
                  className="h-full rounded-full bg-domain-running"
                  style={{ width: `${cardioFatiguePct}%` }}
                />
              </div>
            </div>
            <div>
              <p className="tabular-nums text-[12px] font-semibold text-macro-carbs">
                SNC {cnsFatiguePct} %
              </p>
              <div className="mt-1.5 h-[5px] w-full overflow-hidden rounded-full bg-border-hairline">
                <div
                  className="h-full rounded-full bg-domain-nutrition"
                  style={{ width: `${cnsFatiguePct}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
      </>
    );
  };

  return (
    <div className="space-y-3 pb-2">
      {/* Top header */}
      <header className="flex items-center justify-between gap-2 pt-0.5">
        <div className="min-w-0">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-text-primary">
            Resumen
          </h1>
          {!isDayOneCalibration && (!isDemo || dashboardStatus === "ready") && (
            <p className="text-[11px] font-medium text-text-muted">{headerDateText}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-label={isDayOneCalibration ? "Día 1 · Briefing de hoy" : "Briefing de hoy"}
            onClick={() => setOverlay("briefing")}
            className={`min-h-11 rounded-full border border-border-hairline/70 bg-white px-3.5 py-1.5 text-[13px] font-semibold shadow-[0_2px_8px_rgba(28,28,30,0.06)] transition-colors hover:bg-[#EAF3FF]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink ${
              isDayOneCalibration ? "text-text-primary" : "text-[#005EC4]"
            }`}
          >
            {isDayOneCalibration ? "Día 1" : "Briefing"}
          </button>
          <ProfileAvatarButton initials={profile.initials} onClick={() => setOverlay("perfil")} />
        </div>
      </header>

      {isDayOneCalibration ? (
        <DayOneCalibrationCard
          profile={profile}
          canStartSession={startTarget !== null}
          onStartSession={() => {
            if (startTarget === null) return;
            setDetail(
              startTarget,
              startTarget === "running_pre_session"
                ? { returnTo: "resumen", runningPreviewId: null }
                : { returnTo: "resumen" },
            );
          }}
          onOpenBriefing={() => setOverlay("briefing")}
          onViewPlan={() => setActiveTab("entreno")}
          onOpenHealthConnect={() => setOverlay("conexiones_salud")}
          onOpenSleep={() => setDetail("sleep_detail", { returnTo: "resumen" })}
          onOpenHrv={() => setDetail("hrv_detail", { returnTo: "resumen" })}
          onRestartOnboarding={resetScenario}
        />
      ) : dashboardStatus === "error" ? (
        <DashboardErrorCard
          errorMessage={dashboardError ?? DASHBOARD_NETWORK_ERROR_MESSAGE}
          onRetry={() => {
            void reloadDashboard();
          }}
        />
      ) : dashboardStatus !== "ready" || !dashboard ? (
        <DashboardLoadingCard sectionLabel="Resumen" />
      ) : (
        renderDemoContent(dashboard)
      )}
    </div>
  );
}
