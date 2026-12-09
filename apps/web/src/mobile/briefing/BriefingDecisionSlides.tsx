import type { ReactNode } from "react";
import type { GymRoutine, ScenarioProfile, SessionLogEntry } from "../types";
import {
  AGAINST_RECOMMENDATION_LABEL,
  BRIEFING_AI_NOTICE,
  getTodayPlanItem,
  MUSCLE_GROUP_LABELS,
} from "./briefingModel";

const CARD_CLASS = "rounded-[22px] border border-border-hairline bg-surface-card p-4";
const PRIMARY_BUTTON =
  "rounded-full bg-domain-running-ink py-3 text-[14px] font-semibold text-white transition-opacity hover:opacity-90";
const SECONDARY_BUTTON =
  "rounded-full bg-[#E5E5EA] py-3 text-[14px] font-semibold text-text-primary transition-colors hover:bg-[#D1D1D6]";

export interface DecisionHandlers {
  onAccept: () => void;
  onKeepPlan: () => void;
  onDoSomethingElse: () => void;
  onPostpone: () => void;
  onViewWeek: () => void;
  onNextSlide: () => void;
}

function AiNotice() {
  return <p className="pt-1 text-center text-[10.5px] text-text-muted">{BRIEFING_AI_NOTICE}</p>;
}

function Pill({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide ${className}`}
    >
      {children}
    </span>
  );
}

function LabeledValue({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass: string;
}) {
  return (
    <div className="border-t border-border-hairline py-2.5 first:border-t-0 first:pt-0 last:pb-0">
      <p className="text-[12.5px] font-semibold text-text-primary">{label}</p>
      <p className={`text-[12.5px] font-medium ${valueClass}`}>{value}</p>
    </div>
  );
}

function TwoButtons({
  left,
  right,
}: {
  left: { label: string; onClick: () => void };
  right: { label: string; onClick: () => void };
}) {
  return (
    <div className="grid grid-cols-2 gap-3 pt-1">
      <button type="button" onClick={left.onClick} className={SECONDARY_BUTTON}>
        {left.label}
      </button>
      <button type="button" onClick={right.onClick} className={PRIMARY_BUTTON}>
        {right.label}
      </button>
    </div>
  );
}

function getRunningTitle(profile: ScenarioProfile): string {
  return getTodayPlanItem(profile.week1Days)?.title ?? profile.briefing.proposedTitle;
}

/** DB_05a (optimal running) and the cold-start day-one proposal. */
function SessionProposalSlide({
  profile,
  hasGymSlide,
  handlers,
}: {
  profile: ScenarioProfile;
  hasGymSlide: boolean;
  handlers: DecisionHandlers;
}) {
  const { briefing } = profile;
  const today = getTodayPlanItem(profile.week1Days);

  return (
    <div className="space-y-3">
      <Pill className="bg-[#EAF3FF] text-domain-running-ink">{briefing.badgeLabel}</Pill>
      <h2 className="text-[24px] font-bold leading-tight tracking-tight text-text-primary">
        {briefing.headline}
      </h2>
      <section className={CARD_CLASS}>
        <p className="text-[12px] font-bold text-domain-running-ink">Running · Propuesta de hoy</p>
        <h3 className="mt-1 text-[17px] font-bold text-text-primary">{getRunningTitle(profile)}</h3>
        {today && <p className="mt-0.5 text-[11.5px] text-text-secondary">{today.subtitle}</p>}
        <p className="mt-2.5 border-t border-border-hairline pt-2.5 text-[11.5px] leading-relaxed text-text-secondary">
          {briefing.rationale}
        </p>
      </section>
      {briefing.affectedDetail && (
        <p className="rounded-[16px] bg-surface-card px-3.5 py-2.5 text-[11.5px] font-medium text-text-primary">
          {briefing.affectedDetail}
        </p>
      )}
      <AiNotice />
      {hasGymSlide ? (
        <button type="button" onClick={handlers.onNextSlide} className={`w-full ${PRIMARY_BUTTON}`}>
          Ver sesión de gimnasio
        </button>
      ) : (
        <TwoButtons
          left={{ label: "Posponer", onClick: handlers.onPostpone }}
          right={{ label: "Aceptar sesión", onClick: handlers.onAccept }}
        />
      )}
    </div>
  );
}

/** DB_05b: stable mesocycle gym routine on an optimal dual-session day. */
export function GymSessionSlide({
  routine,
  handlers,
}: {
  routine: GymRoutine;
  handlers: DecisionHandlers;
}) {
  const muscleSummary = routine.muscleGroups.map((tag) => MUSCLE_GROUP_LABELS[tag]).join(" · ");
  const topExercises = routine.exercises.slice(0, 4);

  return (
    <div className="space-y-3">
      <Pill className="bg-[#FFF2E6] text-domain-strength-ink">Gimnasio · Rutina recomendada</Pill>
      <h2 className="text-[24px] font-bold leading-tight tracking-tight text-text-primary">
        {routine.name}
      </h2>
      <p className="text-[12px] font-medium text-text-secondary">
        Fuerza · {routine.durationMin} min · {routine.exercises.length} ejercicios ·{" "}
        {routine.totalSets} series
      </p>
      <section className={CARD_CLASS}>
        <p className="text-[12px] font-bold text-domain-strength-ink">Grupos musculares</p>
        <p className="mt-0.5 text-[12.5px] text-text-primary">{muscleSummary}</p>
      </section>
      <section className={CARD_CLASS} data-testid="db05b-exercises-card">
        <p className="mb-2 text-[12px] font-bold text-domain-strength-ink">
          Ejercicios principales
        </p>
        <ul>
          {topExercises.map((exercise) => (
            <li
              key={exercise.id}
              className="flex items-center justify-between gap-2 border-t border-border-hairline py-2 first:border-t-0 first:pt-0 last:pb-0"
            >
              <span className="text-[12.5px] font-medium text-text-primary">{exercise.name}</span>
              <span className="shrink-0 text-[11.5px] tabular-nums text-text-secondary">
                {exercise.sets} × {exercise.reps}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <div className="h-6" aria-hidden="true" />
      <AiNotice />
      <TwoButtons
        left={{ label: "Posponer", onClick: handlers.onPostpone }}
        right={{ label: "Aceptar sesión", onClick: handlers.onAccept }}
      />
    </div>
  );
}

/** DB_05d: safety veto. Never offers to keep the stored plan. */
function SafetyVetoSlide({
  profile,
  handlers,
}: {
  profile: ScenarioProfile;
  handlers: DecisionHandlers;
}) {
  const { briefing, health } = profile;

  return (
    <div className="space-y-3">
      <Pill className="bg-[#FDECEC] text-[#C41E16]">Cambio propuesto · Seguridad</Pill>
      <h2 className="text-[24px] font-bold leading-tight tracking-tight text-text-primary">
        {briefing.headline}
      </h2>
      <section className={`${CARD_CLASS} border-[#F5C2C0]`}>
        <LabeledValue
          label="Propuesta de hoy"
          value={briefing.proposedTitle}
          valueClass="text-domain-running-ink"
        />
        <LabeledValue
          label="Plan guardado"
          value={`Plan guardado sin cambios: ${briefing.storedPlanTitle}`}
          valueClass="text-text-secondary"
        />
      </section>
      <section className={CARD_CLASS}>
        <LabeledValue label="Sueño" value={health.sleepDurationLabel} valueClass="text-[#C41E16]" />
        <LabeledValue
          label="VHR"
          value={`${health.hrvMs} ms · ${health.hrvStatusLabel}`}
          valueClass="text-[#C41E16]"
        />
        <LabeledValue
          label="Límite de seguridad"
          value={`Hoy nada por encima de ${briefing.proposedTitle}`}
          valueClass="text-domain-running-ink"
        />
      </section>
      <p className="rounded-[16px] bg-[#EAF3FF] px-3.5 py-2.5 text-[11.5px] font-semibold text-domain-running-ink">
        Hoy no se propone nada por encima del límite. Puedes hacer otra cosa y registrarla.
      </p>
      <AiNotice />
      <TwoButtons
        left={{ label: "Hacer otra cosa", onClick: handlers.onDoSomethingElse }}
        right={{ label: "Aceptar cambio", onClick: handlers.onAccept }}
      />
    </div>
  );
}

/** DB_05e: moderate fatigue without safety veto; keeping the plan is allowed. */
function ModerateChangeSlide({
  profile,
  handlers,
}: {
  profile: ScenarioProfile;
  handlers: DecisionHandlers;
}) {
  const { briefing, health } = profile;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Pill className="bg-[#FFF2E6] text-domain-strength-ink">{briefing.badgeLabel}</Pill>
        <Pill className="bg-[#E9F8EE] text-domain-nutrition-ink">Sin veto de seguridad</Pill>
      </div>
      <h2 className="text-[24px] font-bold leading-tight tracking-tight text-text-primary">
        {briefing.headline}
      </h2>
      <section className={CARD_CLASS}>
        <p className="mb-1.5 text-[12px] font-bold text-domain-strength-ink">Señales de fatiga</p>
        <LabeledValue
          label="Sueño"
          value={health.sleepDurationLabel}
          valueClass="text-domain-strength-ink"
        />
        <LabeledValue
          label="VHR"
          value={`${health.hrvMs} ms · ${health.hrvStatusLabel}`}
          valueClass="text-domain-strength-ink"
        />
      </section>
      <section className={CARD_CLASS}>
        <LabeledValue
          label="Plan original"
          value={briefing.storedPlanTitle}
          valueClass="text-text-secondary"
        />
        <LabeledValue
          label="Propuesta moderada"
          value={briefing.proposedTitle}
          valueClass="text-domain-running-ink"
        />
      </section>
      <AiNotice />
      <TwoButtons
        left={{ label: "Mantener plan", onClick: handlers.onKeepPlan }}
        right={{ label: "Aceptar cambio", onClick: handlers.onAccept }}
      />
    </div>
  );
}

/** DB_05f: missed session re-placed (never crammed, never paid back). */
function MissedSessionSlide({
  profile,
  handlers,
}: {
  profile: ScenarioProfile;
  handlers: DecisionHandlers;
}) {
  const { briefing } = profile;
  const missedDay = profile.week1Days.find((day) => day.status === "missed");
  const reallocatedDay = profile.week1Days.find((day) => day.status === "reallocated");

  return (
    <div className="space-y-3">
      <Pill className="bg-[#E9F8EE] text-domain-nutrition-ink">{briefing.badgeLabel}</Pill>
      <h2 className="text-[24px] font-bold leading-tight tracking-tight text-text-primary">
        {briefing.headline}
      </h2>
      <section className={CARD_CLASS}>
        {missedDay && (
          <LabeledValue
            label={`Sesión no realizada · ${missedDay.dateLabel}`}
            value={missedDay.subtitle}
            valueClass="text-text-secondary"
          />
        )}
        {reallocatedDay && (
          <LabeledValue
            label={`Nueva ubicación · ${reallocatedDay.dateLabel}`}
            value={reallocatedDay.title}
            valueClass="text-domain-running-ink"
          />
        )}
      </section>
      <section className={CARD_CLASS}>
        <p className="text-[12px] font-bold text-text-primary">Cómo reajustamos tu semana</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11.5px] leading-relaxed text-text-secondary">
          <li>Reubicada dentro de tus días disponibles, respetando descansos y límites.</li>
          <li>Si no cabe, se descarta la sesión menos importante: nunca se acumula carga.</li>
          <li>El volumen perdido no se recupera.</li>
          <li>Tu rutina de gimnasio no cambia.</li>
        </ul>
        <p className="mt-2 text-[11.5px] leading-relaxed text-text-secondary">
          {briefing.rationale}
        </p>
      </section>
      <AiNotice />
      <TwoButtons
        left={{ label: "Ver semana", onClick: handlers.onViewWeek }}
        right={{ label: "Aceptar reajuste", onClick: handlers.onAccept }}
      />
    </div>
  );
}

export function DecisionSlide({
  profile,
  hasGymSlide,
  handlers,
}: {
  profile: ScenarioProfile;
  hasGymSlide: boolean;
  handlers: DecisionHandlers;
}) {
  switch (profile.briefing.kind) {
    case "safety_veto":
      return <SafetyVetoSlide profile={profile} handlers={handlers} />;
    case "moderate_change":
      return <ModerateChangeSlide profile={profile} handlers={handlers} />;
    case "missed_session":
      return <MissedSessionSlide profile={profile} handlers={handlers} />;
    case "optimal":
    case "cold_start":
      return (
        <SessionProposalSlide profile={profile} hasGymSlide={hasGymSlide} handlers={handlers} />
      );
  }
}

function getConfirmationText(profile: ScenarioProfile): string {
  const { briefing } = profile;
  switch (briefing.decision) {
    case "kept_plan":
      return `Plan mantenido: ${briefing.storedPlanTitle}.`;
    case "logged_alternative":
      return `Alternativa registrada. El límite de seguridad de hoy sigue siendo ${briefing.proposedTitle}.`;
    case "accepted_change":
      if (briefing.kind === "missed_session")
        return `Reajuste aceptado: ${briefing.proposedTitle}.`;
      if (briefing.kind === "optimal" || briefing.kind === "cold_start") {
        return `Sesión aceptada: ${briefing.proposedTitle}.`;
      }
      return `Cambio aceptado: ${briefing.proposedTitle}. El plan guardado no cambia.`;
    case "pending":
      return "";
  }
}

export function DecisionConfirmation({
  profile,
  alternativeLog,
  onBackToSummary,
}: {
  profile: ScenarioProfile;
  alternativeLog: SessionLogEntry | null;
  onBackToSummary: () => void;
}) {
  const isAlternative = profile.briefing.decision === "logged_alternative";
  const isAgainst = isAlternative && Boolean(alternativeLog?.againstRecommendation);

  return (
    <div className="space-y-3">
      <output
        aria-live="polite"
        className="block rounded-[22px] border border-[#BFE6CB] bg-[#E9F8EE] p-4"
      >
        <p className="text-[12px] font-bold uppercase tracking-wide text-domain-nutrition-ink">
          Decisión guardada
        </p>
        <p className="mt-1 text-[14px] font-semibold text-text-primary">
          {getConfirmationText(profile)}
        </p>
        {isAlternative && alternativeLog && (
          <p className="mt-1 text-[11.5px] text-text-secondary">{alternativeLog.summary}</p>
        )}
        {isAgainst && (
          <span className="mt-2 inline-block rounded-full bg-[#FDECEC] px-2.5 py-1 text-[11px] font-bold text-[#C41E16]">
            {AGAINST_RECOMMENDATION_LABEL}
          </span>
        )}
      </output>
      <AiNotice />
      <button type="button" onClick={onBackToSummary} className={`w-full ${PRIMARY_BUTTON}`}>
        Volver a Resumen
      </button>
    </div>
  );
}
