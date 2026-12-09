import { useState } from "react";
import { useMockStore } from "./MockStoreContext";
import {
  ALL_WEEKDAYS,
  ALTERNATIVE_ACTIVITY_OPTIONS,
  type AlternativeActivityId,
  CANONICAL_MOCK_DATE,
  CANONICAL_WEEK_RANGE,
  type DayPlanItem,
  FOCUS_LABELS,
  GOAL_LABELS,
  MOBILE_AI_NOTICE,
  type MobileTab,
  RUNNER_LEVEL_LABELS,
  type ScenarioProfile,
  type TrainingGoal,
  WEEKDAY_NAMES,
  WEEKLY_VOLUME_LABELS,
  type WeekdayKey,
} from "./types";

const TAB_TITLES: Record<MobileTab, string> = {
  resumen: "Resumen",
  salud: "Salud",
  entreno: "Entreno",
  nutricion: "Nutrición",
};

const GOAL_OPTIONS: readonly TrainingGoal[] = ["5k", "10k", "half", "marathon", "hyrox", "fitness"];

const ONBOARDING_STEP_LABELS: readonly string[] = [
  "1. Enfoque",
  "2. Objetivo",
  "3. Disponibilidad",
  "4. Datos físicos",
  "5. Nivel corredor",
  "6. Volumen semanal",
  "7. Permisos salud",
  "8. Calibración Día 1",
];

function formatNumberEs(value: number): string {
  return new Intl.NumberFormat("es-ES").format(value);
}

function FitnessScoreCard({ profile }: { profile: ScenarioProfile }) {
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
            <h2 className="text-[14px] font-bold text-text-primary">Fitness Score</h2>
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

function WeeklyConsistencyCard({ days }: { days: DayPlanItem[] }) {
  const completedCount = days.filter((day) => day.status === "completed").length;
  const activeCount = days.filter((day) => day.sessionType !== "rest").length;

  return (
    <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[13px] font-bold text-text-primary">Constancia semanal</h2>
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

function TodayPlanSummaryCard({
  profile,
  onOpenBriefing,
}: {
  profile: ScenarioProfile;
  onOpenBriefing: () => void;
}) {
  const { briefing } = profile;
  const activeRoutine = profile.savedRoutines.find((r) => r.id === profile.activeRoutineId);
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
        <span className="text-[12.5px] font-bold text-domain-running-ink">
          Plan de hoy · S1 ({profile.goalLabel})
        </span>
        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${badgeStyle}`}>
          {briefing.badgeLabel}
        </span>
      </div>

      <h3 className="text-[15px] font-bold leading-snug text-text-primary">{activeTitle}</h3>
      <p className="mt-1 text-[11.5px] leading-relaxed text-text-secondary">{briefing.rationale}</p>

      {briefing.affectedDetail && (
        <div className="mt-2.5 rounded-[14px] bg-surface-subtle px-3 py-2 text-[11px] font-medium text-text-primary">
          {briefing.affectedDetail}
        </div>
      )}

      {activeRoutine && profile.hasGymAccess && (
        <div className="mt-3 border-t border-border-hairline pt-2.5">
          <p className="text-[12.5px] font-semibold text-domain-strength-ink">
            Gimnasio · {activeRoutine.name}
          </p>
          <p className="text-[11px] text-text-secondary">
            {activeRoutine.durationMin} min · {activeRoutine.exercises.length} ejercicios ·{" "}
            {activeRoutine.totalSets} series
          </p>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenBriefing}
          className="rounded-full bg-domain-running-ink px-3.5 py-1.5 text-[11.5px] font-semibold text-white transition-opacity hover:opacity-90"
        >
          Abrir briefing
        </button>
        {briefing.decision !== "pending" && (
          <span className="text-[11px] font-semibold text-domain-nutrition-ink">
            {briefing.decision === "kept_plan"
              ? "Plan original activo"
              : briefing.decision === "logged_alternative"
                ? "Alternativa registrada"
                : "Propuesta aceptada"}
          </span>
        )}
      </div>

      <p className="mt-3 border-t border-border-hairline pt-2 text-[10px] text-text-muted">
        {MOBILE_AI_NOTICE}
      </p>
    </section>
  );
}

function OnboardingColdStartCard({ onSimulateComplete }: { onSimulateComplete: () => void }) {
  return (
    <section className="space-y-3">
      <div className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-running-ink">
            Paso 1 de 8
          </span>
          <span className="text-[11px] font-medium text-text-muted">Arranque en frío</span>
        </div>

        {/* 8-segment stepper */}
        <div className="mb-4 grid grid-cols-8 gap-1" aria-hidden="true">
          {ONBOARDING_STEP_LABELS.map((step, index) => (
            <div
              key={step}
              className={`h-1.5 rounded-full ${
                index === 0 ? "bg-domain-running-ink" : "bg-border-hairline"
              }`}
            />
          ))}
        </div>

        <h2 className="text-[18px] font-bold leading-snug text-text-primary">
          Bienvenido a DailyFitness
        </h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-text-secondary">
          Crea tu plan inicial de 4 semanas en 8 pasos cerrados sin historial previo. Al llegar tus
          primeras noches de descanso, el plan se calibrará automáticamente.
        </p>

        <ul className="mt-3 grid grid-cols-2 gap-1.5">
          {ONBOARDING_STEP_LABELS.map((step) => (
            <li
              key={step}
              className="rounded-[12px] bg-surface-subtle px-2.5 py-1.5 text-[11px] font-medium text-text-primary"
            >
              {step}
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={onSimulateComplete}
          className="mt-4 w-full rounded-[14px] bg-domain-running-ink py-2.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
        >
          Simular alta inicial (Calibración Día 1)
        </button>

        <p className="mt-3 text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
      </div>
    </section>
  );
}

function ResumenTabView() {
  const { state, setOverlay, completeOnboarding } = useMockStore();
  const { profile } = state;

  if (profile.isColdStart && !profile.onboardingCompleted) {
    return (
      <OnboardingColdStartCard
        onSimulateComplete={() =>
          completeOnboarding({
            focus: "run",
            goal: "5k",
            raceDate: null,
            availableDays: ["L", "X", "S"],
            longRunDay: "S",
            hasGymAccess: false,
            runnerLevel: "beginner",
            weeklyVolume: "0_10",
          })
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      {profile.isColdStart && profile.onboardingCompleted && (
        <section className="rounded-[22px] border border-domain-running/30 bg-[#EAF3FF] p-3.5">
          <p className="text-[12px] font-bold text-domain-running-ink">
            Calibración Día 1 completada
          </p>
          <p className="mt-0.5 text-[11.5px] text-text-secondary">
            Hecho con tus respuestas. Se ajustará con tus datos de sueño y VHR.
          </p>
        </section>
      )}

      <FitnessScoreCard profile={profile} />
      <WeeklyConsistencyCard days={profile.week1Days} />
      <TodayPlanSummaryCard profile={profile} onOpenBriefing={() => setOverlay("briefing")} />

      <div className="grid grid-cols-2 gap-2.5">
        <section className="rounded-[22px] border border-border-hairline bg-surface-card p-3.5">
          <p className="text-[12px] font-semibold text-domain-sleep">Sueño</p>
          <p className="tabular-nums mt-1.5 text-[19px] font-bold text-text-primary">
            {profile.health.sleepDurationLabel}
          </p>
          <p className="mt-1 text-[11px] font-medium text-domain-nutrition-ink">
            {profile.health.sleepDeltaLabel}
          </p>
          <p className="mt-0.5 text-[10.5px] text-text-muted">
            Puntuación {profile.health.sleepScore}
          </p>
        </section>

        <section className="rounded-[22px] border border-border-hairline bg-surface-card p-3.5">
          <p className="text-[12px] font-semibold text-domain-hr">VHR</p>
          <p className="tabular-nums mt-1.5 text-[19px] font-bold text-text-primary">
            {profile.health.hrvMs > 0 ? `${profile.health.hrvMs} ms` : "Sin datos"}
          </p>
          <p
            className={`mt-1 text-[11px] font-medium ${
              profile.accentTone === "hr" ? "text-[#C41E16]" : "text-domain-nutrition-ink"
            }`}
          >
            {profile.health.hrvStatusLabel}
          </p>
          <p className="mt-0.5 text-[10.5px] text-text-muted">{profile.health.hrvRangeLabel}</p>
        </section>
      </div>

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-semibold text-domain-nutrition-ink">
            Nutrición hoy
          </span>
          <span className="tabular-nums text-[12px] font-bold text-text-primary">
            {formatNumberEs(profile.nutrition.kcalTarget)} kcal
          </span>
        </div>
        <div className="mt-2.5 flex h-2 w-full gap-1 overflow-hidden rounded-full bg-surface-subtle">
          <div className="h-full rounded-full bg-macro-protein" style={{ width: "33%" }} />
          <div className="h-full rounded-full bg-macro-carbs" style={{ width: "47%" }} />
          <div className="h-full rounded-full bg-macro-fat" style={{ width: "20%" }} />
        </div>
        <p className="tabular-nums mt-2 text-[11px] font-medium text-text-secondary">
          P {profile.nutrition.proteinG} g · C {profile.nutrition.carbsG} g · G{" "}
          {profile.nutrition.fatG} g
        </p>
      </section>
    </div>
  );
}

function SaludTabView() {
  const { state } = useMockStore();
  const { profile } = state;

  if (profile.isColdStart && !profile.onboardingCompleted) {
    return (
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <h2 className="text-[15px] font-bold text-text-primary">Salud en calibración inicial</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-text-secondary">
          Todavía no hay noches registradas. Completa el alta inicial para comenzar la calibración
          de 7 noches de sueño, VHR y frecuencia cardíaca en reposo.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-3">
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <p className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
          Lectura de recuperación
        </p>
        <p className="mt-1 text-[13px] font-semibold text-text-primary">
          {profile.health.recoverySummary}
        </p>
        <p className="mt-2 text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <MetricTile
          label="Sueño"
          accentClass="text-domain-sleep"
          value={profile.health.sleepDurationLabel}
          detail={profile.health.sleepDeltaLabel}
        />
        <MetricTile
          label="VHR nocturna"
          accentClass="text-domain-hr"
          value={profile.health.hrvMs > 0 ? `${profile.health.hrvMs} ms` : "Sin datos"}
          detail={profile.health.hrvStatusLabel}
        />
        <MetricTile
          label="FC en reposo"
          accentClass="text-domain-hr"
          value={profile.health.restingHrBpm > 0 ? `${profile.health.restingHrBpm} ppm` : "—"}
          detail="Media últimas 7 noches"
        />
        <MetricTile
          label="Batería corporal"
          accentClass="text-domain-running-ink"
          value={profile.health.bodyBattery > 0 ? `${profile.health.bodyBattery} / 100` : "—"}
          detail={`Estrés medio ${profile.health.stressAvg}`}
        />
      </div>

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] font-semibold text-text-primary">
            Relación carga aguda / crónica
          </span>
          <span className="tabular-nums text-[12px] font-bold text-domain-running-ink">
            {profile.health.acwrLabel}
          </span>
        </div>
        <p className="mt-1 text-[11.5px] text-text-secondary">
          Ventana de 7 días frente a 28 días · Fecha de referencia: {CANONICAL_MOCK_DATE}.
        </p>
      </section>
    </div>
  );
}

function MetricTile({
  label,
  accentClass,
  value,
  detail,
}: {
  label: string;
  accentClass: string;
  value: string;
  detail: string;
}) {
  return (
    <section className="rounded-[22px] border border-border-hairline bg-surface-card p-3.5">
      <p className={`text-[11.5px] font-semibold ${accentClass}`}>{label}</p>
      <p className="tabular-nums mt-1.5 text-[18px] font-bold text-text-primary">{value}</p>
      <p className="mt-1 text-[11px] text-text-secondary">{detail}</p>
    </section>
  );
}

function EntrenoTabView() {
  const { state, selectRoutine, setOverlay } = useMockStore();
  const { profile } = state;

  if (profile.isColdStart && !profile.onboardingCompleted) {
    return (
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <h2 className="text-[15px] font-bold text-text-primary">Plan pendiente de alta inicial</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-text-secondary">
          Tu plan móvil de 4 semanas se generará al completar el cuestionario cerrado de 8 pasos
          (enfoque, objetivo, disponibilidad y nivel).
        </p>
      </section>
    );
  }

  const activeRoutine = profile.savedRoutines.find((r) => r.id === profile.activeRoutineId);
  const handleCycleRoutine = () => {
    if (profile.savedRoutines.length < 2) return;
    const currentIndex = profile.savedRoutines.findIndex((r) => r.id === profile.activeRoutineId);
    const nextRoutine = profile.savedRoutines[(currentIndex + 1) % profile.savedRoutines.length];
    if (nextRoutine) {
      selectRoutine(nextRoutine.id);
    }
  };

  return (
    <div className="space-y-3">
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-3.5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-text-muted">{CANONICAL_WEEK_RANGE}</p>
            <p className="text-[13.5px] font-bold text-text-primary">
              Objetivo {profile.goalLabel}
              {profile.raceDateLabel ? ` · ${profile.raceDateLabel}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOverlay("config_entrenamiento")}
            className="rounded-full bg-surface-subtle px-3 py-1 text-[11px] font-semibold text-domain-running-ink"
          >
            Ajustes
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-text-secondary">
          Última actividad: {profile.lastActivityLabel}
        </p>
      </section>

      {profile.hasGymAccess && activeRoutine && (
        <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-domain-strength-ink">
              Gimnasio · Rutina recomendada
            </span>
            {activeRoutine.isCustom && (
              <span className="rounded-full bg-[#FFF2E6] px-2 py-0.5 text-[10px] font-semibold text-domain-strength-ink">
                Rutina propia
              </span>
            )}
          </div>
          <h3 className="mt-1 text-[15px] font-bold text-text-primary">{activeRoutine.name}</h3>
          <p className="text-[11.5px] text-text-secondary">
            Fuerza · {activeRoutine.durationMin} min · {activeRoutine.exercises.length} ejercicios ·{" "}
            {activeRoutine.totalSets} series
          </p>

          {profile.savedRoutines.length > 1 && (
            <button
              type="button"
              onClick={handleCycleRoutine}
              className="mt-3 w-full rounded-[14px] border border-border-hairline bg-surface-subtle py-2 text-[12px] font-semibold text-text-primary hover:bg-border-hairline/60"
            >
              Elegir otra rutina ({profile.savedRoutines.length} guardadas)
            </button>
          )}
        </section>
      )}

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <h2 className="text-[13.5px] font-bold text-text-primary">Semana 1 · 7 días detallados</h2>
        <div className="mt-2.5 space-y-2">
          {profile.week1Days.map((day) => {
            const isToday = day.status === "today" || day.status === "reallocated";
            return (
              <div
                key={day.dayKey}
                className={`rounded-[14px] border p-2.5 ${
                  isToday
                    ? "border-domain-running-ink/40 bg-[#EAF3FF]/60"
                    : "border-border-hairline bg-surface-subtle/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-text-primary">
                    {day.dateLabel}
                    {isToday ? " · Hoy" : ""}
                  </span>
                  {day.adjustedBySafety && (
                    <span className="rounded-full bg-[#FDECEC] px-2 py-0.5 text-[9.5px] font-semibold text-[#C41E16]">
                      Ajustado por seguridad
                    </span>
                  )}
                  {day.reallocatedFrom && (
                    <span className="rounded-full bg-[#E9F8EE] px-2 py-0.5 text-[9.5px] font-semibold text-domain-nutrition-ink">
                      Reubicada
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[12.5px] font-semibold text-text-primary">{day.title}</p>
                <p className="text-[11px] text-text-secondary">{day.subtitle}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <h2 className="text-[13.5px] font-bold text-text-primary">Esquema móvil de 4 semanas</h2>
        <div className="mt-2.5 space-y-2">
          {profile.fourWeekOutline.map((week) => (
            <div
              key={week.weekNumber}
              className="rounded-[14px] border border-border-hairline bg-surface-subtle/60 px-3 py-2"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-text-primary">
                  Semana {week.weekNumber} · {week.dateRange}
                </span>
                <span className="font-medium text-text-muted">
                  {week.isDetailed ? "Detallada" : "Solo esquema"}
                </span>
              </div>
              <p className="mt-0.5 text-[12px] font-semibold text-domain-running-ink">
                {week.focusLabel}
              </p>
              <p className="text-[11px] text-text-secondary">{week.summary}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
      </section>
    </div>
  );
}

function NutricionTabView() {
  const { state } = useMockStore();
  const { profile } = state;
  const { nutrition } = profile;

  return (
    <div className="space-y-3">
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-bold text-domain-nutrition-ink">
            Objetivo energético hoy
          </span>
          <span className="text-[11px] font-medium text-text-muted">
            Hidratación {nutrition.hydrationL}
          </span>
        </div>
        <p className="tabular-nums mt-1.5 text-[24px] font-bold text-text-primary">
          {formatNumberEs(nutrition.kcalTarget)} kcal
        </p>
        <p className="mt-0.5 text-[11.5px] text-text-secondary">
          Si hoy descansas: {formatNumberEs(nutrition.kcalRest)} kcal
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <p className="text-[10.5px] font-semibold text-macro-protein">Proteína</p>
            <p className="tabular-nums mt-0.5 text-[15px] font-bold text-text-primary">
              {nutrition.proteinG} g
            </p>
          </div>
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <p className="text-[10.5px] font-semibold text-macro-carbs">Carbohidratos</p>
            <p className="tabular-nums mt-0.5 text-[15px] font-bold text-text-primary">
              {nutrition.carbsG} g
            </p>
          </div>
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <p className="text-[10.5px] font-semibold text-macro-fat-ink">Grasas</p>
            <p className="tabular-nums mt-0.5 text-[15px] font-bold text-text-primary">
              {nutrition.fatG} g
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-2.5">
        <h2 className="text-[13px] font-bold text-text-primary">Pauta en torno a la sesión</h2>
        <div className="rounded-[14px] bg-surface-subtle p-3">
          <p className="text-[11px] font-bold text-domain-running-ink">Antes de entrenar</p>
          <p className="mt-0.5 text-[11.5px] text-text-secondary">{nutrition.preWorkoutNote}</p>
        </div>
        <div className="rounded-[14px] bg-surface-subtle p-3">
          <p className="text-[11px] font-bold text-domain-nutrition-ink">Reposición posterior</p>
          <p className="mt-0.5 text-[11.5px] text-text-secondary">{nutrition.postWorkoutNote}</p>
        </div>
        <p className="text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
      </section>
    </div>
  );
}

function BriefingOverlayView() {
  const { state, setOverlay, decideBriefing, logAlternativeActivity } = useMockStore();
  const { profile } = state;
  const { briefing } = profile;
  const [showAlternativePicker, setShowAlternativePicker] = useState(false);

  const handleLogAlternative = (activityId: AlternativeActivityId) => {
    logAlternativeActivity(activityId);
    setShowAlternativePicker(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOverlay(null)}
          className="text-[12.5px] font-semibold text-domain-running-ink"
        >
          ‹ Volver
        </button>
        <span className="text-[12px] font-bold text-text-primary">Briefing de hoy</span>
        <span className="w-12" />
      </div>

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-3">
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
            briefing.hasSafetyVeto
              ? "bg-[#FDECEC] text-[#C41E16]"
              : "bg-[#EAF3FF] text-domain-running-ink"
          }`}
        >
          {briefing.badgeLabel}
        </span>

        <div>
          <h2 className="text-[17px] font-bold leading-snug text-text-primary">
            {briefing.headline}
          </h2>
          <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">
            {briefing.rationale}
          </p>
        </div>

        <div className="rounded-[16px] bg-surface-subtle p-3 space-y-1">
          <p className="text-[10.5px] font-bold uppercase tracking-wide text-text-muted">
            Propuesta de hoy
          </p>
          <p className="text-[14px] font-bold text-text-primary">{briefing.proposedTitle}</p>
          {briefing.storedPlanTitle !== briefing.proposedTitle && (
            <p className="text-[11px] text-text-secondary">
              Plan guardado sin cambios: {briefing.storedPlanTitle}
            </p>
          )}
        </div>

        {briefing.hasSafetyVeto ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => decideBriefing("accepted_change")}
              className="w-full rounded-[14px] bg-domain-running-ink py-2.5 text-[12.5px] font-semibold text-white"
            >
              Aceptar rodaje suave Z2
            </button>
            <button
              type="button"
              onClick={() => setShowAlternativePicker((prev) => !prev)}
              className="w-full rounded-[14px] border border-border-hairline bg-surface-card py-2.5 text-[12.5px] font-semibold text-text-primary"
            >
              Hacer otra cosa (registrar alternativa)
            </button>
          </div>
        ) : briefing.canKeepPlan && briefing.storedPlanTitle !== briefing.proposedTitle ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => decideBriefing("kept_plan")}
              className="rounded-[14px] border border-border-hairline bg-surface-card py-2.5 text-[12px] font-semibold text-text-primary"
            >
              Mantener plan
            </button>
            <button
              type="button"
              onClick={() => decideBriefing("accepted_change")}
              className="rounded-[14px] bg-domain-running-ink py-2.5 text-[12px] font-semibold text-white"
            >
              Aceptar cambio
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => decideBriefing("accepted_change")}
            className="w-full rounded-[14px] bg-domain-running-ink py-2.5 text-[12.5px] font-semibold text-white"
          >
            Confirmar sesión de hoy
          </button>
        )}

        {showAlternativePicker && (
          <div className="rounded-[16px] border border-border-hairline bg-surface-subtle p-3 space-y-1.5">
            <p className="text-[11px] font-bold text-text-primary">
              Elige una opción cerrada (sin texto libre)
            </p>
            {ALTERNATIVE_ACTIVITY_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => handleLogAlternative(option.id)}
                className="flex w-full items-center justify-between rounded-[12px] bg-surface-card px-3 py-2 text-left text-[11.5px] font-medium text-text-primary hover:bg-[#EAF3FF]"
              >
                <span>{option.label}</span>
                <span className="text-[10.5px] text-text-muted">{option.durationLabel}</span>
              </button>
            ))}
          </div>
        )}

        <p className="border-t border-border-hairline pt-2 text-[10px] text-text-muted">
          {MOBILE_AI_NOTICE}
        </p>
      </section>
    </div>
  );
}

function PerfilOverlayView() {
  const { state, setOverlay } = useMockStore();
  const { profile, sessionLogs } = state;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOverlay(null)}
          className="text-[12.5px] font-semibold text-domain-running-ink"
        >
          ‹ Volver
        </button>
        <span className="text-[12px] font-bold text-text-primary">Perfil y ajustes</span>
        <span className="w-12" />
      </div>

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-domain-running-ink text-[13px] font-bold text-white">
            {profile.initials}
          </div>
          <div>
            <h2 className="text-[15px] font-bold text-text-primary">{profile.displayName}</h2>
            <p className="text-[11.5px] text-text-secondary">{FOCUS_LABELS[profile.focus]}</p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-2 pt-1 text-[11.5px]">
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <dt className="text-text-muted">Objetivo</dt>
            <dd className="font-semibold text-text-primary">{profile.goalLabel}</dd>
          </div>
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <dt className="text-text-muted">Nivel carrera</dt>
            <dd className="font-semibold text-text-primary">
              {RUNNER_LEVEL_LABELS[profile.runnerLevel]}
            </dd>
          </div>
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <dt className="text-text-muted">Volumen reciente</dt>
            <dd className="font-semibold text-text-primary">
              {WEEKLY_VOLUME_LABELS[profile.weeklyVolume]}
            </dd>
          </div>
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <dt className="text-text-muted">Tirada larga</dt>
            <dd className="font-semibold text-text-primary">{WEEKDAY_NAMES[profile.longRunDay]}</dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={() => setOverlay("config_entrenamiento")}
          className="w-full rounded-[14px] bg-domain-running-ink py-2.5 text-[12.5px] font-semibold text-white"
        >
          Configuración de entrenamiento
        </button>
      </section>

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <h3 className="text-[12.5px] font-bold text-text-primary">Actividad de esta sesión</h3>
        {sessionLogs.length === 0 ? (
          <p className="mt-1.5 text-[11.5px] text-text-secondary">
            Todavía no hay cambios locales en esta sesión.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {sessionLogs.map((entry) => (
              <li
                key={entry.id}
                className="rounded-[12px] bg-surface-subtle px-2.5 py-2 text-[11px] text-text-primary"
              >
                {entry.summary}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ConfigEntrenamientoOverlayView() {
  const { state, setOverlay, updateTrainingConfig } = useMockStore();
  const { profile } = state;

  const toggleDay = (dayKey: WeekdayKey) => {
    const exists = profile.availableDays.includes(dayKey);
    const nextDays = exists
      ? profile.availableDays.filter((d) => d !== dayKey)
      : ALL_WEEKDAYS.filter((d) => d === dayKey || profile.availableDays.includes(d));
    if (nextDays.length === 0) return;
    updateTrainingConfig({ availableDays: nextDays });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOverlay("perfil")}
          className="text-[12.5px] font-semibold text-domain-running-ink"
        >
          ‹ Perfil
        </button>
        <span className="text-[12px] font-bold text-text-primary">Entrenamiento</span>
        <span className="w-12" />
      </div>

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-3">
        <div>
          <p className="text-[12px] font-bold text-text-primary">Meta del plan</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {GOAL_OPTIONS.map((goal) => {
              const selected = profile.goal === goal;
              return (
                <button
                  key={goal}
                  type="button"
                  onClick={() => updateTrainingConfig({ goal })}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                    selected
                      ? "bg-domain-running-ink text-white"
                      : "bg-surface-subtle text-text-primary"
                  }`}
                >
                  {GOAL_LABELS[goal]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[12px] font-bold text-text-primary">Días disponibles</p>
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {ALL_WEEKDAYS.map((day) => {
              const selected = profile.availableDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleDay(day)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold ${
                    selected
                      ? "bg-domain-running-ink text-white"
                      : "bg-surface-subtle text-text-secondary"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-[14px] bg-surface-subtle px-3 py-2.5">
          <span className="text-[12px] font-semibold text-text-primary">Acceso a gimnasio</span>
          <button
            type="button"
            role="switch"
            aria-checked={profile.hasGymAccess}
            onClick={() => updateTrainingConfig({ hasGymAccess: !profile.hasGymAccess })}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
              profile.hasGymAccess
                ? "bg-domain-nutrition text-white"
                : "bg-border-hairline text-text-primary"
            }`}
          >
            {profile.hasGymAccess ? "Activado" : "Desactivado"}
          </button>
        </div>
      </section>
    </div>
  );
}

export function PhoneScreenContent() {
  const { state, setOverlay } = useMockStore();
  const { activeTab, activeOverlay, profile } = state;

  if (activeOverlay === "briefing") {
    return <BriefingOverlayView />;
  }

  if (activeOverlay === "perfil") {
    return <PerfilOverlayView />;
  }

  if (activeOverlay === "config_entrenamiento") {
    return <ConfigEntrenamientoOverlayView />;
  }

  return (
    <div className="space-y-3">
      {/* Screen header inside iPhone */}
      <header className="flex items-start justify-between gap-2 pt-1">
        <div>
          <h1 className="text-[24px] font-bold leading-tight tracking-tight text-text-primary">
            {TAB_TITLES[activeTab]}
          </h1>
          <p className="text-[11px] font-medium text-text-muted">{CANONICAL_MOCK_DATE}</p>
        </div>

        <div className="flex items-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => setOverlay("briefing")}
            className="rounded-full bg-[#EAF3FF] px-2.5 py-1.5 text-[11px] font-semibold text-domain-running-ink transition-colors hover:bg-[#DCEBFF]"
          >
            Briefing de hoy
          </button>
          <button
            type="button"
            aria-label="Perfil y ajustes"
            title="Perfil y ajustes"
            onClick={() => setOverlay("perfil")}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-domain-running-ink text-[10.5px] font-bold text-white"
          >
            {profile.initials}
          </button>
        </div>
      </header>

      {activeTab === "resumen" && <ResumenTabView />}
      {activeTab === "salud" && <SaludTabView />}
      {activeTab === "entreno" && <EntrenoTabView />}
      {activeTab === "nutricion" && <NutricionTabView />}
    </div>
  );
}
