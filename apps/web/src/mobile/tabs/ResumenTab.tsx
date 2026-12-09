import { useState } from "react";
import { getDecisionStatusLabel, getLatestAlternativeLog } from "../briefing/briefingModel";
import { useMockStore } from "../MockStoreContext";
import { DayOneCalibrationCard } from "../onboarding/DayOneCalibrationCard";
import {
  CANONICAL_MOCK_DATE,
  type DayPlanItem,
  MOBILE_AI_NOTICE,
  type ScenarioProfile,
  type SessionLogEntry,
} from "../types";
import {
  ChevronRightIcon,
  DumbbellIcon,
  formatNumberEs,
  HeartPulseIcon,
  MoonIcon,
  ProfileAvatarButton,
  RunnerIcon,
} from "./tabShared";

function MetricBar({
  label,
  value,
  barColor,
  textColor,
}: {
  label: string;
  value: number;
  barColor: string;
  textColor: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-text-secondary">{label}</span>
        <span className="tabular-nums font-semibold" style={{ color: textColor }}>
          {value}
        </span>
      </div>
      <div className="h-[5px] w-full overflow-hidden rounded-full bg-surface-subtle">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
}

function FitnessBreakdownCard({ profile }: { profile: ScenarioProfile }) {
  const { fitness } = profile;
  const circumference = 2 * Math.PI * 36;
  const restArc = (fitness.rest / 100) * (circumference / 3);
  const activityArc = (fitness.activity / 100) * (circumference / 3);
  const nutritionArc = (fitness.nutrition / 100) * (circumference / 3);

  const badgeClass =
    profile.accentTone === "hr"
      ? "bg-[#FDECEC] text-[#C41E16]"
      : profile.accentTone === "strength"
        ? "bg-[#FFF2E6] text-domain-strength-ink"
        : "bg-[#E9F8EE] text-domain-nutrition-ink";

  return (
    <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
      <div className="flex items-center gap-3.5">
        <div className="relative flex h-[86px] w-[86px] shrink-0 items-center justify-center">
          <svg width="86" height="86" viewBox="0 0 86 86" className="-rotate-90" aria-hidden="true">
            <circle cx="43" cy="43" r="36" fill="none" stroke="#E5E5EA" strokeWidth="7" />
            <circle
              cx="43"
              cy="43"
              r="36"
              fill="none"
              stroke="#5856D6"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={`${restArc} ${circumference}`}
              strokeDashoffset={0}
            />
            <circle
              cx="43"
              cy="43"
              r="36"
              fill="none"
              stroke="#007AFF"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={`${activityArc} ${circumference}`}
              strokeDashoffset={-(circumference / 3)}
            />
            <circle
              cx="43"
              cy="43"
              r="36"
              fill="none"
              stroke="#24A148"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={`${nutritionArc} ${circumference}`}
              strokeDashoffset={-((circumference * 2) / 3)}
            />
          </svg>
          <span className="tabular-nums absolute text-[22px] font-bold text-text-primary">
            {fitness.total}
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[14.5px] font-bold text-text-primary">Estado físico</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${badgeClass}`}
            >
              {fitness.statusLabel}
            </span>
          </div>

          <MetricBar label="Descanso" value={fitness.rest} barColor="#5856D6" textColor="#5856D6" />
          <MetricBar
            label="Actividad"
            value={fitness.activity}
            barColor="#007AFF"
            textColor="#0066DB"
          />
          <MetricBar
            label="Nutrición"
            value={fitness.nutrition}
            barColor="#24A148"
            textColor="#157A34"
          />
        </div>
      </div>
    </section>
  );
}

function WeeklyConsistencyCard({ days }: { days: DayPlanItem[] }) {
  const completedCount = days.filter((day) => day.status === "completed").length;
  const activeCount = days.filter((day) => day.sessionType !== "rest").length;

  return (
    <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[13.5px] font-bold text-text-primary">Constancia semanal</h2>
        <span className="tabular-nums text-[11.5px] font-semibold text-domain-running-ink">
          {completedCount} de {activeCount} sesiones
        </span>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {days.map((day) => {
          const isCompleted = day.status === "completed";
          const isToday = day.status === "today" || day.status === "reallocated";
          const isMissed = day.status === "missed";

          const circleClass = isCompleted
            ? "bg-domain-running text-white"
            : isToday
              ? "border border-domain-running-ink bg-[#EAF3FF] text-domain-running-ink"
              : isMissed
                ? "border border-domain-hr bg-[#FDECEC] text-[#C41E16]"
                : "bg-surface-subtle text-text-muted";

          return (
            <div key={day.dayKey} className="flex flex-col items-center gap-1">
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold ${circleClass}`}
                title={`${day.dateLabel}: ${day.title}`}
              >
                {isCompleted ? (
                  <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path
                      d="M3 7.5L5.8 10.2L11.2 4.3"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : isMissed ? (
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path
                      d="M3 3L9 9M9 3L3 9"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : isToday ? (
                  <span className="h-2 w-2 rounded-full bg-domain-running-ink" />
                ) : (
                  <span className="h-[1.8px] w-2.5 rounded-full bg-text-muted" />
                )}
              </div>
              <span
                className={`text-[10px] font-semibold ${
                  isToday ? "text-domain-running-ink" : "text-text-muted"
                }`}
              >
                {day.dayKey}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function BriefingSummaryCard({
  profile,
  sessionLogs,
  onOpenBriefing,
}: {
  profile: ScenarioProfile;
  sessionLogs: SessionLogEntry[];
  onOpenBriefing: () => void;
}) {
  const { briefing } = profile;
  const againstRecommendation =
    briefing.decision === "logged_alternative" &&
    Boolean(getLatestAlternativeLog(sessionLogs)?.againstRecommendation);
  const statusLabel = getDecisionStatusLabel(briefing);

  const badgeStyle = briefing.hasSafetyVeto
    ? "bg-[#FDECEC] text-[#C41E16]"
    : briefing.kind === "moderate_change"
      ? "bg-[#FFF2E6] text-domain-strength-ink"
      : briefing.kind === "missed_session"
        ? "bg-[#E9F8EE] text-domain-nutrition-ink"
        : "bg-[#EAF3FF] text-domain-running-ink";

  const activeTitle =
    briefing.decision === "kept_plan" ? briefing.storedPlanTitle : briefing.proposedTitle;

  return (
    <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span
          data-testid="briefing-decision-status"
          className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
            briefing.decision === "pending"
              ? "bg-surface-subtle text-text-secondary"
              : "bg-[#E9F8EE] text-domain-nutrition-ink"
          }`}
        >
          Briefing de hoy · {statusLabel}
        </span>
        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${badgeStyle}`}>
          {briefing.badgeLabel}
        </span>
      </div>

      <h2 className="text-[15.5px] font-bold leading-snug text-text-primary">{activeTitle}</h2>
      <p className="mt-1 text-[11.5px] leading-relaxed text-text-secondary">{briefing.rationale}</p>

      {againstRecommendation && (
        <p className="mt-2 inline-block rounded-full bg-[#FDECEC] px-2.5 py-0.5 text-[10.5px] font-bold text-[#C41E16]">
          Hecho contra la recomendación
        </p>
      )}

      {briefing.affectedDetail && (
        <div className="mt-2.5 rounded-[14px] bg-surface-subtle px-3 py-2 text-[11px] font-medium text-text-primary">
          {briefing.affectedDetail}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenBriefing}
          className="inline-flex items-center gap-1.5 rounded-full bg-domain-running-ink px-4 py-2 text-[12px] font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          <span>Briefing de hoy</span>
          <ChevronRightIcon className="h-3.5 w-3.5" />
        </button>
        <span className="text-[11px] font-medium text-text-muted">
          Plan S1 · {profile.goalLabel}
        </span>
      </div>

      <p className="mt-3 border-t border-border-hairline pt-2 text-[10px] text-text-muted">
        {MOBILE_AI_NOTICE}
      </p>
    </section>
  );
}

function RecentActivityPill({ sessionLogs }: { sessionLogs: SessionLogEntry[] }) {
  const [expanded, setExpanded] = useState(false);

  if (sessionLogs.length === 0) return null;

  return (
    <section className="rounded-[20px] border border-domain-running/20 bg-[#EAF3FF]/60 p-3">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-domain-running-ink"
            aria-hidden="true"
          />
          <span className="truncate text-[12px] font-semibold text-domain-running-ink">
            Actividad reciente de esta sesión ({sessionLogs.length})
          </span>
        </div>
        <span className="shrink-0 text-[11px] font-semibold text-domain-running-ink">
          {expanded ? "Ocultar" : "Ver"}
        </span>
      </button>

      {expanded && (
        <ul className="mt-2.5 space-y-1.5 border-t border-domain-running/15 pt-2">
          {sessionLogs.map((entry) => (
            <li
              key={entry.id}
              className="rounded-[12px] bg-surface-card px-2.5 py-2 text-[11px] leading-snug text-text-primary"
            >
              {entry.summary}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ResumenTab() {
  const { state, setOverlay, setActiveTab, resetScenario } = useMockStore();
  const { activeScenarioId, profile, sessionLogs } = state;
  const activeRoutine = profile.savedRoutines.find((r) => r.id === profile.activeRoutineId);
  const todayItem =
    profile.week1Days.find((day) => day.status === "today" || day.status === "reallocated") ??
    profile.week1Days[4];

  return (
    <div className="space-y-3">
      {/* Top header */}
      <header className="flex items-start justify-between gap-2 pt-1">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-text-primary">
            Resumen
          </h1>
          <p className="text-[11.5px] font-medium text-text-muted">{CANONICAL_MOCK_DATE}</p>
        </div>
        <ProfileAvatarButton initials={profile.initials} onClick={() => setOverlay("perfil")} />
      </header>

      {activeScenarioId === "onboarding" && profile.onboardingCompleted ? (
        <DayOneCalibrationCard
          profile={profile}
          onStartSession={() => setOverlay("briefing")}
          onViewPlan={() => setActiveTab("entreno")}
          onOpenHealthConnect={() => setOverlay("perfil")}
          onRestartOnboarding={resetScenario}
        />
      ) : (
        <>
          <RecentActivityPill sessionLogs={sessionLogs} />

          <BriefingSummaryCard
            profile={profile}
            sessionLogs={sessionLogs}
            onOpenBriefing={() => setOverlay("briefing")}
          />

          <FitnessBreakdownCard profile={profile} />

          <WeeklyConsistencyCard days={profile.week1Days} />

          {/* Quick summary card -> Entreno */}
          <button
            type="button"
            onClick={() => setActiveTab("entreno")}
            className="w-full rounded-[22px] border border-border-hairline bg-surface-card p-4 text-left transition-colors hover:bg-surface-subtle/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-domain-running-ink">
                <RunnerIcon className="h-4 w-4" />
                <span className="text-[12.5px] font-bold">Entreno de hoy</span>
              </div>
              <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-domain-running-ink">
                Ver entreno
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </span>
            </div>

            {todayItem && (
              <p className="mt-1.5 text-[14px] font-bold text-text-primary">{todayItem.title}</p>
            )}
            {todayItem && (
              <p className="mt-0.5 text-[11.5px] text-text-secondary">{todayItem.subtitle}</p>
            )}

            {activeRoutine && profile.hasGymAccess && (
              <div className="mt-2.5 flex items-center justify-between border-t border-border-hairline pt-2.5">
                <div className="flex items-center gap-1.5">
                  <DumbbellIcon className="h-3.5 w-3.5 text-domain-strength" />
                  <span className="text-[12px] font-semibold text-domain-strength-ink">
                    Gimnasio · {activeRoutine.name}
                  </span>
                </div>
                <span className="tabular-nums text-[11px] text-text-muted">
                  {activeRoutine.durationMin} min
                </span>
              </div>
            )}
          </button>

          {/* Quick summary cards -> Salud & Nutrición */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab("salud")}
              className="rounded-[22px] border border-border-hairline bg-surface-card p-3.5 text-left transition-colors hover:bg-surface-subtle/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
            >
              <div className="flex items-center justify-between text-domain-sleep">
                <span className="inline-flex items-center gap-1 text-[12px] font-bold">
                  <MoonIcon className="h-3.5 w-3.5" />
                  Salud
                </span>
                <ChevronRightIcon className="h-3.5 w-3.5 text-text-muted" />
              </div>
              <p className="tabular-nums mt-1.5 text-[18px] font-bold text-text-primary">
                {profile.health.sleepDurationLabel}
              </p>
              <p className="mt-0.5 text-[10.5px] font-medium text-text-secondary">
                {profile.health.sleepDeltaLabel}
              </p>
              <div className="mt-2 flex items-center gap-1 border-t border-border-hairline pt-1.5">
                <HeartPulseIcon className="h-3.5 w-3.5 text-domain-hr" />
                <span className="tabular-nums text-[11px] font-semibold text-text-primary">
                  {profile.health.hrvMs > 0 ? `VFC ${profile.health.hrvMs} ms` : "VFC sin datos"}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("nutricion")}
              className="rounded-[22px] border border-border-hairline bg-surface-card p-3.5 text-left transition-colors hover:bg-surface-subtle/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
            >
              <div className="flex items-center justify-between text-domain-nutrition-ink">
                <span className="text-[12px] font-bold">Nutrición</span>
                <ChevronRightIcon className="h-3.5 w-3.5 text-text-muted" />
              </div>
              <p className="tabular-nums mt-1.5 text-[18px] font-bold text-text-primary">
                {formatNumberEs(profile.nutrition.kcalTarget)} kcal
              </p>
              <div className="mt-2 flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-surface-subtle">
                <div className="h-full rounded-full bg-macro-protein" style={{ width: "31%" }} />
                <div className="h-full rounded-full bg-macro-carbs" style={{ width: "49%" }} />
                <div className="h-full rounded-full bg-[#9A6700]" style={{ width: "20%" }} />
              </div>
              <p className="tabular-nums mt-1.5 text-[10.5px] font-medium text-text-secondary">
                P {profile.nutrition.proteinG} · C {profile.nutrition.carbsG} · G{" "}
                {profile.nutrition.fatG} g
              </p>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
