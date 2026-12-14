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
  "rounded-[22px] border border-[#3C3C43]/[0.09] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.045),0_1px_2px_rgba(28,28,30,0.03)]";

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
      className="block rounded-[18px] border border-[#BFE6CB] bg-[#E9F8EE] px-3.5 py-2.5"
    >
      <p className="text-[11px] font-bold uppercase tracking-wide text-[#157A34]">
        Decisión guardada
      </p>
      <p className="mt-0.5 text-[12.5px] font-semibold leading-snug text-[#1C1C1E]">
        {getConfirmationText(profile)}
      </p>
      {isAlternative && alternativeLog && (
        <p
          data-testid="confirmed-alternative-summary"
          className="mt-0.5 text-[11.5px] font-semibold text-[#1C1C1E]"
        >
          {alternativeLog.summary}
        </p>
      )}
      {isAgainst && (
        <span className="mt-1.5 inline-block rounded-full bg-[#FDECEC] px-2.5 py-0.5 text-[10.5px] font-bold text-[#C41E16]">
          {AGAINST_RECOMMENDATION_LABEL}
        </span>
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
      className="space-y-2.5"
      data-testid={isGym ? "db06b-nutrition-gym" : "db06a-nutrition-run"}
    >
      <DecisionConfirmationStrip profile={profile} alternativeLog={alternativeLog} />

      {/* Top Hero Row */}
      <div>
        <h2 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#157A34]">
          Nutrición para hoy
        </h2>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="flex items-baseline gap-1.5 leading-none tabular-nums">
            <span className="text-[38px] font-bold tracking-tight text-[#1C1C1E]">
              {formatKcal(nutrition.kcalTarget)}
            </span>
            <span className="text-[16px] font-medium text-[#5A5A60]">kcal</span>
          </p>
          <span className="rounded-full bg-[#E6F7EC] px-3 py-1 text-[11px] font-semibold text-[#157A34]">
            {isRestMode ? "Descanso total" : isGym ? "Fuerza · +extra" : "Base + entreno"}
          </span>
        </div>
        <p className="mt-1 text-[12.5px] font-medium text-[#5A5A60]">{subtitle}</p>
      </div>

      {/* Card 1: Cálculo automático with segmented formula bar */}
      <section className={`${CARD} space-y-2.5 py-3`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <AppleIcon color="#24A148" />
            <h3 className="text-[14px] font-semibold text-[#157A34]">Cálculo automático</h3>
          </div>
          <span
            className={`text-[12.5px] font-semibold tabular-nums ${
              isGym ? "text-[#B54708]" : "text-[#005EC4]"
            }`}
          >
            +{formatKcal(extraKcal)} kcal hoy
          </span>
        </div>

        <div className="flex h-[11px] w-full gap-[2px] overflow-hidden rounded-full">
          <div style={{ width: `${basePct}%`, backgroundColor: "#2C2C2E" }} />
          <div
            style={{
              width: `${workPct}%`,
              backgroundColor: isGym ? "#E06500" : "#007AFF",
            }}
          />
          <div style={{ width: `${bankPct}%`, backgroundColor: "#24A148" }} />
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#6E6E73]">
          <span className="flex items-center gap-1.5">
            <span className="h-[7px] w-[7px] rounded-full bg-[#2C2C2E]" aria-hidden="true" />
            Base{" "}
            <strong className="font-semibold text-[#1C1C1E]">
              {formatKcal(nutrition.kcalRest)}
            </strong>
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="h-[7px] w-[7px] rounded-full"
              style={{ backgroundColor: isGym ? "#E06500" : "#007AFF" }}
              aria-hidden="true"
            />
            Entreno <strong className="font-semibold text-[#1C1C1E]">+{workoutKcal}</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-[7px] w-[7px] rounded-full bg-[#24A148]" aria-hidden="true" />
            Banco <strong className="font-semibold text-[#1C1C1E]">+{bankKcal}</strong>
          </span>
        </div>
      </section>

      {/* Card 2: Macros objetivo */}
      <section className={`${CARD} space-y-2.5 py-3`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-semibold text-[#1C1C1E]">Macros objetivo</h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isGym ? "bg-[#FFF2E6] text-[#B54708]" : "bg-[#E6F7EC] text-[#157A34]"
            }`}
          >
            {isRestMode ? "Base de descanso" : isGym ? "Foco proteína" : "Carga de carbos"}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <p className="text-[12px] font-semibold text-[#C81E1E]">Proteína</p>
            <p className="text-[16px] font-bold tabular-nums text-[#1C1C1E]">
              {nutrition.proteinG} g
            </p>
            <div className="h-[4px] w-full rounded-full bg-[#E02820]" />
          </div>
          <div className="space-y-1">
            <p className="text-[12px] font-semibold text-[#157A34]">Carbos</p>
            <p className="text-[16px] font-bold tabular-nums text-[#1C1C1E]">
              {nutrition.carbsG} g
            </p>
            <div className="h-[4px] w-full rounded-full bg-[#24A148]" />
          </div>
          <div className="space-y-1">
            <p className="text-[12px] font-semibold text-[#B45309]">Grasas</p>
            <p className="text-[16px] font-bold tabular-nums text-[#1C1C1E]">{nutrition.fatG} g</p>
            <div className="h-[4px] w-full rounded-full bg-[#D97706]" />
          </div>
        </div>
      </section>

      {/* Card 3: Combustible de entreno (Rest vs DB_06a Running vs DB_06b Gym) */}
      {isRestMode ? (
        <section className={`${CARD} space-y-1.5 py-3`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BoltIcon color="#24A148" />
              <h3 className="text-[14px] font-semibold text-[#157A34]">Combustible de entreno</h3>
            </div>
            <span className="text-[11.5px] font-medium text-[#5A5A60]">{REACTIVE_REST_TITLE}</span>
          </div>
          <p className="text-[12.5px] font-medium text-[#5A5A60]">
            Día de descanso: sin combustible de entreno.
          </p>
        </section>
      ) : isGym ? (
        <>
          <section className={`${CARD} space-y-2 py-3`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <BoltIcon color="#E06500" />
                <h3 className="text-[14px] font-semibold text-[#B54708]">Combustible de entreno</h3>
              </div>
              <span className="text-[11.5px] font-medium text-[#5A5A60]">
                {gymRoutine?.durationMin ?? 48} min · Sin intra
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-[14px] bg-[#F5F5F9] px-3 py-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#5A5A60]">Pre · 60 min antes</p>
                <p className="truncate text-[12px] font-medium text-[#1C1C1E]">
                  Energía para series pesadas
                </p>
              </div>
              <span className="shrink-0 text-[14.5px] font-bold tabular-nums text-[#157A34]">
                {preChoLabel}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-[14px] border border-[#E06500]/55 bg-[#FFF7ED] px-3 py-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#B54708]">Post-entreno · &lt; 45 min</p>
                <p className="truncate text-[12px] font-medium text-[#1C1C1E]">
                  Síntesis muscular óptima
                </p>
              </div>
              <span className="shrink-0 text-[12.5px] font-bold tabular-nums text-[#1C1C1E]">
                {postFuelLabel}
              </span>
            </div>

            <p className="text-[10.5px] font-medium text-[#6C6C72]">
              Sesiones &lt; 1h 30m no requieren carbohidratos intra-entreno.
            </p>
          </section>

          <div className="rounded-[14px] border border-[#3C3C43]/[0.06] bg-[#F5F5F9] px-3.5 py-2 text-[11.5px] font-medium text-[#5A5A60]">
            Banco semanal activo: +{bankKcal} kcal de reserva disponibles.
          </div>
        </>
      ) : (
        <section className={`${CARD} space-y-2 py-3`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BoltIcon color="#007AFF" />
              <h3 className="text-[14px] font-semibold text-[#005EC4]">Combustible de entreno</h3>
            </div>
            <span className="rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#005EC4]">
              Hidratación · {nutrition.hydrationL}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[14px] bg-[#F5F5F9] px-3 py-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#5A5A60]">Pre · 90 min antes</p>
              <p className="truncate text-[11.5px] font-medium text-[#1C1C1E]">
                Comida ligera rica en CH
              </p>
            </div>
            <span className="shrink-0 text-[14.5px] font-bold tabular-nums text-[#157A34]">
              {preChoLabel}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[14px] border border-[#007AFF]/45 bg-[#EAF3FF] px-3 py-2">
            <div className="min-w-0">
              <p className="text-[11.5px] font-bold text-[#005EC4]">Intra-entreno</p>
              <p className="truncate text-[11.5px] font-medium text-[#1C1C1E]">
                Agua + electrolitos cada 25–30 min
              </p>
            </div>
            <span className="shrink-0 text-[14px] font-bold tabular-nums text-[#005EC4]">
              {nutrition.hydrationL}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[14px] bg-[#F5F5F9] px-3 py-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#5A5A60]">Post · &lt; 45 min</p>
              <p className="text-[11.5px] font-medium text-[#1C1C1E]">
                Reponer glucógeno y músculo
              </p>
            </div>
            <span className="shrink-0 text-[12.5px] font-bold tabular-nums text-[#1C1C1E]">
              {postFuelLabel}
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
