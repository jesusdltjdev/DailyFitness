import { formatChoRangeEs, REACTIVE_REST_TITLE } from "../data";
import type { GymRoutine, ScenarioProfile, SessionLogEntry } from "../types";
import { AppleIcon, BoltIcon } from "./briefingIcons";
import {
  AGAINST_RECOMMENDATION_LABEL,
  formatKcal,
  getConfirmationText,
  getTodayPlanItem,
} from "./briefingModel";

const CARD =
  "rounded-[22px] border border-border-hairline bg-surface-card px-3 py-2 shadow-[0_2px_10px_rgba(28,28,30,0.045),0_1px_2px_rgba(28,28,30,0.03)]";

function DecisionConfirmationStrip({
  profile,
  alternativeLog,
}: {
  profile: ScenarioProfile;
  alternativeLog: SessionLogEntry | null;
}) {
  if (profile.briefing.decision === "pending") return null;

  const isAlternative = profile.briefing.decision === "logged_alternative";
  const isAgainst = isAlternative && Boolean(alternativeLog?.againstRecommendation);

  return (
    <output
      aria-live="polite"
      className="block rounded-[14px] border border-domain-nutrition/30 bg-domain-nutrition/12 px-2.5 py-1.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <p className="text-[10.5px] font-bold uppercase tracking-wide text-domain-nutrition-ink">
          Decisión guardada
        </p>
        {isAgainst && (
          <span className="rounded-full bg-macro-protein/10 px-2 py-0.5 text-[10px] font-bold text-macro-protein">
            {AGAINST_RECOMMENDATION_LABEL}
          </span>
        )}
      </div>
      <p className="mt-0.5 text-[11.5px] font-semibold leading-snug text-text-primary">
        {getConfirmationText(profile)}
      </p>
      {isAlternative && alternativeLog && (
        <p
          data-testid="confirmed-alternative-summary"
          className="mt-0.5 text-[11px] font-semibold leading-snug text-text-secondary"
        >
          {alternativeLog.summary}
        </p>
      )}
    </output>
  );
}

interface BriefingNutritionSlideProps {
  variant: "db06a" | "db06b";
  profile: ScenarioProfile;
  gymRoutine: GymRoutine | null;
  alternativeLog: SessionLogEntry | null;
  isRestMode?: boolean;
}

export function BriefingNutritionSlide({
  variant,
  profile,
  gymRoutine,
  alternativeLog,
  isRestMode = false,
}: BriefingNutritionSlideProps) {
  const { nutrition } = profile;
  const today = getTodayPlanItem(profile.week1Days);
  const isGym = variant === "db06b" && !isRestMode;

  const extraKcal = isRestMode
    ? 0
    : (nutrition.trainingExtraKcal ?? Math.max(120, nutrition.kcalTarget - nutrition.kcalRest));
  const bankKcal = isRestMode
    ? 0
    : nutrition.weeklyBankAdjKcal !== undefined
      ? Math.max(0, nutrition.weeklyBankAdjKcal)
      : Math.min(220, Math.max(80, Math.round(extraKcal * 0.35)));
  const workoutKcal = isRestMode
    ? 0
    : nutrition.trainingExtraKcal !== undefined
      ? nutrition.trainingExtraKcal
      : Math.max(40, extraKcal - bankKcal);
  const totalBar = Math.max(1, nutrition.kcalRest + workoutKcal + bankKcal);
  const basePct = isRestMode ? 100 : Math.round((nutrition.kcalRest / totalBar) * 100);
  const workPct = isRestMode ? 0 : Math.max(8, Math.round((workoutKcal / totalBar) * 100));
  const bankPct = isRestMode ? 0 : Math.max(0, 100 - basePct - workPct);

  const subtitle = isRestMode
    ? `Ajustado a ${REACTIVE_REST_TITLE}`
    : isGym && gymRoutine
      ? `Ajustado a ${gymRoutine.name} (${gymRoutine.durationMin} min · ${gymRoutine.totalSets} series)`
      : `Ajustado a ${today?.title ?? profile.briefing.proposedTitle}`;

  const preChoLabel =
    nutrition.preWorkoutChoRangeG && nutrition.preWorkoutChoRangeG[1] > 0
      ? `${formatChoRangeEs(nutrition.preWorkoutChoRangeG)} g CH`
      : isGym
        ? "35 g CH"
        : "45 g CH";
  const postFuelLabel =
    nutrition.postWorkoutProG !== undefined && nutrition.postWorkoutProG > 0
      ? nutrition.postWorkoutChoRangeG && nutrition.postWorkoutChoRangeG[1] > 0
        ? `${nutrition.postWorkoutProG} g P + ${formatChoRangeEs(nutrition.postWorkoutChoRangeG)} g CH`
        : `${nutrition.postWorkoutProG} g P`
      : isGym
        ? "35 g P + 40 g CH"
        : "30 g P + 50 g CH";

  return (
    <div
      className="space-y-1.5"
      data-testid={isGym ? "db06b-nutrition-gym" : "db06a-nutrition-run"}
    >
      <DecisionConfirmationStrip profile={profile} alternativeLog={alternativeLog} />

      {/* Top Hero Row */}
      <div>
        <h2 className="text-[10.5px] font-bold uppercase tracking-[0.04em] text-domain-nutrition-ink">
          Nutrición para hoy
        </h2>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="flex items-baseline gap-1 leading-none tabular-nums">
            <span className="text-[30px] font-bold tracking-tight text-text-primary">
              {formatKcal(nutrition.kcalTarget)}
            </span>
            <span className="text-[14px] font-medium text-text-secondary">kcal</span>
          </p>
          <span className="shrink-0 rounded-full bg-domain-nutrition/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-nutrition-ink">
            {isRestMode ? "Descanso total" : isGym ? "Fuerza · +extra" : "Base + entreno"}
          </span>
        </div>
        <p className="mt-0.5 truncate text-[11.5px] font-medium text-text-secondary">{subtitle}</p>
      </div>

      {/* Card 1: Cálculo automático with segmented formula bar */}
      <section className={`${CARD} space-y-1.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <AppleIcon color="#24A148" />
            <h3 className="text-[13px] font-semibold text-domain-nutrition-ink">
              Cálculo automático
            </h3>
          </div>
          <span
            className={`text-[12px] font-semibold tabular-nums ${
              isGym ? "text-domain-strength-ink" : "text-domain-running-ink"
            }`}
          >
            +{formatKcal(extraKcal)} kcal hoy
          </span>
        </div>

        <div className="flex h-[8px] w-full gap-[2px] overflow-hidden rounded-full">
          <div style={{ width: `${basePct}%`, backgroundColor: "#1C1C1E" }} />
          <div
            style={{
              width: `${workPct}%`,
              backgroundColor: isGym ? "#E06500" : "#007AFF",
            }}
          />
          <div style={{ width: `${bankPct}%`, backgroundColor: "#24A148" }} />
        </div>

        <div className="flex items-center justify-between gap-1 text-[10.5px] font-medium text-text-muted">
          <span className="flex items-center gap-1">
            <span className="h-[6px] w-[6px] rounded-full bg-text-primary" aria-hidden="true" />
            Base{" "}
            <strong className="font-semibold text-text-primary">
              {formatKcal(nutrition.kcalRest)}
            </strong>
          </span>
          <span className="flex items-center gap-1">
            <span
              className="h-[6px] w-[6px] rounded-full"
              style={{ backgroundColor: isGym ? "#E06500" : "#007AFF" }}
              aria-hidden="true"
            />
            Entreno <strong className="font-semibold text-text-primary">+{workoutKcal}</strong>
          </span>
          <span className="flex items-center gap-1">
            <span className="h-[6px] w-[6px] rounded-full bg-domain-nutrition" aria-hidden="true" />
            Banco <strong className="font-semibold text-text-primary">+{bankKcal}</strong>
          </span>
        </div>
      </section>

      {/* Card 2: Macros objetivo */}
      <section className={`${CARD} space-y-1.5`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[13px] font-semibold text-text-primary">Macros objetivo</h3>
          <span
            className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
              isGym
                ? "bg-domain-strength/12 text-domain-strength-ink"
                : "bg-domain-nutrition/12 text-domain-nutrition-ink"
            }`}
          >
            {isRestMode ? "Base de descanso" : isGym ? "Foco proteína" : "Carga de carbos"}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold text-macro-protein">Proteína</p>
            <p className="text-[14.5px] font-bold tabular-nums text-text-primary">
              {nutrition.proteinG} g
            </p>
            <div className="h-[3.5px] w-full rounded-full bg-macro-protein" />
          </div>
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold text-macro-carbs">Carbos</p>
            <p className="text-[14.5px] font-bold tabular-nums text-text-primary">
              {nutrition.carbsG} g
            </p>
            <div className="h-[3.5px] w-full rounded-full bg-domain-nutrition" />
          </div>
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold text-macro-fat-ink">Grasas</p>
            <p className="text-[14.5px] font-bold tabular-nums text-text-primary">
              {nutrition.fatG} g
            </p>
            <div className="h-[3.5px] w-full rounded-full bg-macro-fat" />
          </div>
        </div>
      </section>

      {/* Card 3: Combustible de entreno (Rest vs DB_06a Running vs DB_06b Gym) */}
      {isRestMode ? (
        <section className={`${CARD} space-y-1`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BoltIcon color="#24A148" />
              <h3 className="text-[13px] font-semibold text-domain-nutrition-ink">
                Combustible de entreno
              </h3>
            </div>
            <span className="text-[11px] font-medium text-text-secondary">
              {REACTIVE_REST_TITLE}
            </span>
          </div>
          <p className="text-[12px] font-medium text-text-secondary">
            Día de descanso: sin combustible de entreno.
          </p>
        </section>
      ) : isGym ? (
        <section className={`${CARD} space-y-1.5`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BoltIcon color="#E06500" />
              <h3 className="text-[13px] font-semibold text-domain-strength-ink">
                Combustible de entreno
              </h3>
            </div>
            <span className="text-[11px] font-medium text-text-secondary">
              {gymRoutine?.durationMin ?? 48} min · Sin intra
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[14px] bg-surface-subtle px-2.5 py-1.5">
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold text-text-secondary">Pre · 60 min antes</p>
              <p className="truncate text-[11.5px] font-medium text-text-primary">
                Energía para series pesadas
              </p>
            </div>
            <span className="shrink-0 text-[13.5px] font-bold tabular-nums text-domain-nutrition-ink">
              {preChoLabel}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[14px] border border-domain-strength/40 bg-domain-strength/10 px-2.5 py-1.5">
            <div className="min-w-0">
              <p className="text-[10.5px] font-bold text-domain-strength-ink">
                Post-entreno · &lt; 45 min
              </p>
              <p className="truncate text-[11.5px] font-medium text-text-primary">
                Síntesis muscular óptima
              </p>
            </div>
            <span className="shrink-0 text-[12px] font-bold tabular-nums text-text-primary">
              {postFuelLabel}
            </span>
          </div>

          <p className="truncate text-[10px] font-medium text-text-muted">
            Sin intra (&lt; 1h 30m) · Banco semanal: +{bankKcal} kcal disponibles.
          </p>
        </section>
      ) : (
        <section className={`${CARD} space-y-1.5`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BoltIcon color="#007AFF" />
              <h3 className="text-[13px] font-semibold text-domain-running-ink">
                Combustible de entreno
              </h3>
            </div>
            <span className="rounded-full bg-domain-running/10 px-2 py-0.5 text-[10px] font-semibold text-domain-running-ink">
              Hidratación · {nutrition.hydrationL}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[14px] bg-surface-subtle px-2.5 py-1.5">
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold text-text-secondary">Pre · 90 min antes</p>
              <p className="truncate text-[11px] font-medium text-text-primary">
                Comida ligera rica en CH
              </p>
            </div>
            <span className="shrink-0 text-[13.5px] font-bold tabular-nums text-domain-nutrition-ink">
              {preChoLabel}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[14px] border border-domain-running/35 bg-domain-running/10 px-2.5 py-1.5">
            <div className="min-w-0">
              <p className="text-[10.5px] font-bold text-domain-running-ink">Intra-entreno</p>
              <p className="truncate text-[11px] font-medium text-text-primary">
                Agua + electrolitos cada 25–30 min
              </p>
            </div>
            <span className="shrink-0 text-[13px] font-bold tabular-nums text-domain-running-ink">
              {nutrition.hydrationL}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[14px] bg-surface-subtle px-2.5 py-1.5">
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold text-text-secondary">Post · &lt; 45 min</p>
              <p className="truncate text-[11px] font-medium text-text-primary">
                Reponer glucógeno y músculo
              </p>
            </div>
            <span className="shrink-0 text-[12px] font-bold tabular-nums text-text-primary">
              {postFuelLabel}
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
