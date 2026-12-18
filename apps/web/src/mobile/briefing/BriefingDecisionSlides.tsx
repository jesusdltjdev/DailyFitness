import type { GymRoutine, ScenarioProfile } from "../types";
import { DumbbellIcon, LeafIcon, MuscleMapSvg, RunIcon } from "./briefingIcons";
import { formatKcal, getMuscleSummaryText, getTodayPlanItem } from "./briefingModel";

const CARD =
  "rounded-[22px] border border-border-hairline bg-surface-card p-3 shadow-[0_2px_10px_rgba(28,28,30,0.045),0_1px_2px_rgba(28,28,30,0.03)]";

function getRunningTitle(profile: ScenarioProfile): string {
  return getTodayPlanItem(profile.week1Days)?.title ?? profile.briefing.proposedTitle;
}

/** Structured workout zone bar chart matching Penpot DB05a_IntervalChart. */
function WorkoutZoneChart({
  isIntervals,
  durationMin,
}: {
  isIntervals: boolean;
  durationMin: number;
}) {
  const bars = isIntervals
    ? [
        { x: 0, y: 76, w: 52, h: 42, fill: "#007AFF", opacity: 0.55 },
        { x: 56, y: 18, w: 26, h: 100, fill: "#E02820", opacity: 1 },
        { x: 85, y: 92, w: 12, h: 26, fill: "#8E8E93", opacity: 0.45 },
        { x: 100, y: 18, w: 26, h: 100, fill: "#E02820", opacity: 1 },
        { x: 129, y: 92, w: 12, h: 26, fill: "#8E8E93", opacity: 0.45 },
        { x: 144, y: 18, w: 26, h: 100, fill: "#E02820", opacity: 1 },
        { x: 173, y: 92, w: 12, h: 26, fill: "#8E8E93", opacity: 0.45 },
        { x: 188, y: 18, w: 26, h: 100, fill: "#E02820", opacity: 1 },
        { x: 217, y: 92, w: 12, h: 26, fill: "#8E8E93", opacity: 0.45 },
        { x: 232, y: 18, w: 26, h: 100, fill: "#E02820", opacity: 1 },
        { x: 262, y: 90, w: 32, h: 28, fill: "#8E8E93", opacity: 0.45 },
      ]
    : [
        { x: 0, y: 84, w: 58, h: 34, fill: "#007AFF", opacity: 0.45 },
        { x: 63, y: 54, w: 66, h: 64, fill: "#007AFF", opacity: 0.85 },
        { x: 133, y: 48, w: 66, h: 70, fill: "#007AFF", opacity: 0.95 },
        { x: 203, y: 54, w: 50, h: 64, fill: "#007AFF", opacity: 0.85 },
        { x: 258, y: 90, w: 36, h: 28, fill: "#8E8E93", opacity: 0.45 },
      ];

  const totalLabel = `${Math.max(25, durationMin)}'`;
  const mid1 = `${Math.round(Math.max(25, durationMin) * 0.35)}'`;
  const mid2 = `${Math.round(Math.max(25, durationMin) * 0.72)}'`;

  return (
    <svg
      viewBox="0 0 326 136"
      className="h-[104px] w-full"
      role="img"
      aria-label="Perfil de zonas de la sesión"
    >
      {/* Horizontal zone gridlines */}
      {[16, 50, 84].map((y) => (
        <line
          key={y}
          x1={0}
          y1={y}
          x2={294}
          y2={y}
          stroke="var(--color-border-hairline)"
          strokeWidth="0.6"
        />
      ))}
      <line
        x1={0}
        y1={118}
        x2={294}
        y2={118}
        stroke="var(--color-border-hairline)"
        strokeWidth="0.8"
      />

      {/* Right zone axis */}
      <text x={304} y={20} fill="var(--color-text-muted)" fontSize="10" fontWeight="500">
        Z5
      </text>
      <text x={304} y={54} fill="var(--color-text-muted)" fontSize="10" fontWeight="500">
        Z3
      </text>
      <text x={304} y={88} fill="var(--color-text-muted)" fontSize="10" fontWeight="500">
        Z2
      </text>
      <text x={304} y={120} fill="var(--color-text-muted)" fontSize="10" fontWeight="500">
        Z1
      </text>

      {/* Zone bars */}
      {bars.map((bar) => (
        <rect
          key={`${bar.x}-${bar.y}`}
          x={bar.x}
          y={bar.y}
          width={bar.w}
          height={bar.h}
          rx={4}
          fill={bar.fill}
          fillOpacity={bar.opacity}
        />
      ))}

      {/* X-axis duration ticks */}
      <text x={0} y={133} fill="var(--color-text-muted)" fontSize="10" fontWeight="500">
        0'
      </text>
      <text
        x={96}
        y={133}
        textAnchor="middle"
        fill="var(--color-text-muted)"
        fontSize="10"
        fontWeight="500"
      >
        {mid1}
      </text>
      <text
        x={198}
        y={133}
        textAnchor="middle"
        fill="var(--color-text-muted)"
        fontSize="10"
        fontWeight="500"
      >
        {mid2}
      </text>
      <text
        x={294}
        y={133}
        textAnchor="end"
        fill="var(--color-text-muted)"
        fontSize="10"
        fontWeight="500"
      >
        {totalLabel}
      </text>
    </svg>
  );
}

/** DB_05a: Structured Running proposal (optimal / cold-start). */
function SessionProposalSlide({ profile }: { profile: ScenarioProfile }) {
  const { health } = profile;
  const today = getTodayPlanItem(profile.week1Days);
  const title = getRunningTitle(profile);
  const isIntervals = /series|interval|vo2/i.test(title);
  const durationMin = today?.durationMin && today.durationMin <= 65 ? today.durationMin : 40;

  return (
    <div className="space-y-2">
      <div>
        <span className="inline-block rounded-full bg-domain-running/10 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-domain-running-ink">
          {isIntervals ? "VO2 MAX · RUNNING" : "BASE AERÓBICA · RUNNING"}
        </span>
        <h2 className="mt-1 text-[21px] font-bold leading-[1.15] tracking-[-0.02em] text-text-primary">
          {title}
        </h2>
        <p className="mt-0.5 text-[13px] font-medium text-text-secondary">
          {durationMin} min · 7,4 km · Carga +{isIntervals ? 118 : 64}
        </p>
      </div>

      {/* Card 1: Zone / Interval Profile Chart */}
      <section className={`${CARD} space-y-1.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <RunIcon color="#007AFF" />
            <h3 className="text-[13.5px] font-semibold text-domain-running-ink">
              {isIntervals ? "Perfil de intervalos" : "Perfil de la sesión"}
            </h3>
          </div>
          <span className="text-[11.5px] font-medium text-text-muted">
            {isIntervals ? "Objetivo 3:55 /km" : "Objetivo 5:25 /km"}
          </span>
        </div>
        <WorkoutZoneChart isIntervals={isIntervals} durationMin={durationMin} />
      </section>

      {/* Card 2: Structured Blocks */}
      <section className={`${CARD} divide-y divide-border-hairline px-3.5 py-0.5`}>
        <div className="py-2">
          <p className="text-[12.5px] font-semibold text-text-primary">Calentamiento</p>
          <p className="mt-0.5 text-[12px] font-medium text-domain-running-ink">
            10 min · 5:45 /km · Z1–Z2
          </p>
        </div>
        <div className="py-2">
          <p className="text-[12.5px] font-semibold text-text-primary">Bloque principal</p>
          <p
            className={`mt-0.5 text-[12px] font-medium ${
              isIntervals ? "text-macro-protein" : "text-domain-running-ink"
            }`}
          >
            {isIntervals
              ? "5×800 m a 3:55 /km · Rec. 2 min"
              : `${Math.max(15, durationMin - 18)} min · 5:25 /km · Z2 estable`}
          </p>
        </div>
        <div className="py-2">
          <p className="text-[12.5px] font-semibold text-text-primary">Vuelta a la calma</p>
          <p className="mt-0.5 text-[12px] font-medium text-text-secondary">8 min · Suave · Z1</p>
        </div>
      </section>

      {/* Context Banner */}
      <div className="rounded-[14px] border border-domain-running/20 bg-surface-card px-3.5 py-2 text-[11.5px] font-semibold leading-snug text-domain-running-ink">
        {profile.isColdStart
          ? "Primera sesión calibrada a tu nivel inicial. Ajustaremos el ritmo tras registrarla."
          : `Tu VHR (${health.hrvMs} ms) y sueño (${health.sleepScore}) respaldan la sesión prevista hoy.`}
      </div>
    </div>
  );
}

/** DB_05b: Gym routine slide matching Penpot DB_05b_Entreno_Gimnasio.png. */
export function GymSessionSlide({ routine }: { routine: GymRoutine }) {
  const topExercises = routine.exercises.slice(0, 4);

  return (
    <div className="space-y-2">
      <div>
        <span className="inline-block rounded-full bg-domain-strength/8 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-domain-strength-ink">
          FUERZA · GIMNASIO
        </span>
        <h2 className="mt-1 text-[24px] font-bold leading-[1.12] tracking-[-0.02em] text-text-primary">
          {routine.name}
        </h2>
        <p className="mt-0.5 text-[13px] font-medium text-text-secondary">
          {routine.durationMin} min · {routine.exercises.length} ejercicios · {routine.totalSets}{" "}
          series
        </p>
      </div>

      {/* Card 1: Target Muscle Groups with exact Penpot Frontal + Posterior SVG */}
      <section className={`${CARD} space-y-1.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <DumbbellIcon color="#E06500" />
            <h3 className="text-[13.5px] font-semibold text-domain-strength-ink">
              Grupos musculares objetivo
            </h3>
          </div>
          <span className="text-[11.5px] font-medium text-text-muted">Fuerza</span>
        </div>

        <MuscleMapSvg muscleGroups={routine.muscleGroups} />

        <p className="truncate text-center text-[10.5px] font-medium text-text-muted">
          {getMuscleSummaryText(routine.muscleGroups)}
        </p>
      </section>

      {/* Card 2: Main Exercises — clean empty space below card (NO extra subtitle) */}
      <section className={`${CARD} space-y-1`} data-testid="db05b-exercises-card">
        <div className="flex items-center justify-between gap-2 pb-0.5">
          <div className="flex items-center gap-1.5">
            <DumbbellIcon color="#E06500" />
            <h3 className="text-[13.5px] font-semibold text-domain-strength-ink">
              Ejercicios principales
            </h3>
          </div>
          <span className="text-[11.5px] font-medium text-text-muted">
            {routine.exercises.length} en rutina
          </span>
        </div>

        <ul className="divide-y divide-border-hairline">
          {topExercises.map((exercise) => (
            <li
              key={exercise.id}
              className="flex items-center justify-between gap-2 py-1.5 last:pb-0"
            >
              <span className="min-w-0 truncate text-[12.5px] font-medium text-text-primary">
                {exercise.name}
              </span>
              <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-domain-strength-ink">
                {exercise.sets}×{exercise.reps}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** DB_05c: Rest Day slide matching Penpot DB_05c_Dia_Descanso.png. */
export function RestDaySlide({ profile }: { profile: ScenarioProfile }) {
  const { nutrition } = profile;
  const nextSession = profile.week1Days.find((day) => day.status === "planned");
  const { hasSafetyVeto, rationale } = profile.briefing;

  return (
    <div className="space-y-2.5">
      <div>
        <span className="inline-block rounded-full bg-domain-nutrition/8 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-domain-nutrition-ink">
          {hasSafetyVeto ? "VETO DE SEGURIDAD · DESCANSO" : "RECUPERACIÓN · DESCANSO"}
        </span>
        <h2 className="mt-1 text-[24px] font-bold leading-[1.12] tracking-[-0.02em] text-text-primary">
          {hasSafetyVeto ? "Descanso obligatorio" : "Día de descanso"}
        </h2>
        <p className="mt-0.5 text-[13px] font-medium text-text-secondary">
          {hasSafetyVeto ? rationale : "Sin sesiones planificadas · Asimilando carga"}
        </p>
      </div>

      <section className={`${CARD} space-y-2`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <LeafIcon color="#24A148" />
            <h3 className="text-[14px] font-semibold text-domain-nutrition-ink">Plan de hoy</h3>
          </div>
          <span className="text-[12px] font-medium text-text-secondary">Descanso</span>
        </div>

        <div>
          <p className="text-[14px] font-semibold text-text-primary">Recuperación activa</p>
          <p className="mt-0.5 text-[12px] font-medium text-text-secondary">
            8.000 pasos · Paseo o movilidad 20–30 min (Z1)
          </p>
          {hasSafetyVeto && (
            <p className="mt-0.5 text-[11px] font-medium text-text-muted">
              Plan guardado sin cambios: {profile.briefing.storedPlanTitle}
            </p>
          )}
        </div>

        <div className="h-px bg-border-hairline" />

        <div className="space-y-1">
          <p className="text-[11.5px] font-medium text-text-secondary">
            Nutrición base (sin extra de entreno)
          </p>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[20px] font-bold tabular-nums text-text-primary">
              {formatKcal(nutrition.kcalRest)} kcal
            </p>
            <span className="rounded-full bg-domain-nutrition/8 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-nutrition-ink">
              Base de descanso
            </span>
          </div>
          <p className="text-[11.5px] font-semibold tabular-nums">
            <span className="text-macro-protein">{nutrition.proteinG} g P</span>
            <span className="mx-1.5 text-text-muted">·</span>
            <span className="text-macro-carbs">{nutrition.carbsG} g CH</span>
            <span className="mx-1.5 text-text-muted">·</span>
            <span className="text-macro-fat-ink">{nutrition.fatG} g G</span>
          </p>
        </div>
      </section>

      {nextSession && (
        <section className={`${CARD} space-y-2`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-semibold text-text-primary">Próxima sesión</h3>
            <span className="text-[12px] font-medium text-text-secondary">
              {nextSession.dateLabel}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-domain-running/10">
              <RunIcon color="#007AFF" size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-text-primary">
                {nextSession.title}
              </p>
              <p className="line-clamp-2 text-[11.5px] font-medium text-text-secondary">
                {nextSession.subtitle}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-domain-running/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-running-ink">
              Running
            </span>
          </div>
        </section>
      )}

      <div className="rounded-[14px] border border-domain-nutrition/30 bg-domain-nutrition/8 px-3.5 py-2 text-center text-[11.5px] font-semibold text-domain-nutrition-ink">
        Descansar hoy consolida las adaptaciones de tu entrenamiento.
      </div>
    </div>
  );
}

/** DB_05d: Safety Veto slide matching Penpot DB_05d_Cambio_Propuesto.png. Never offers Mantener plan. */
function SafetyVetoSlide({ profile }: { profile: ScenarioProfile }) {
  const { briefing, health } = profile;

  return (
    <div className="space-y-2">
      <div>
        <span className="inline-block rounded-full bg-domain-running/10 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-domain-running-ink">
          Cambio propuesto · Seguridad
        </span>
        <h2 className="mt-1 text-[24px] font-bold leading-[1.12] tracking-[-0.02em] text-text-primary">
          Hoy, mejor suave
        </h2>
        <p className="mt-0.5 text-[13px] font-medium text-text-secondary">
          {briefing.proposedTitle} · Carga +48
        </p>
      </div>

      {/* Card 1: Stored Plan vs Today's Downgraded Proposal */}
      <section className={`${CARD} space-y-2`}>
        <div className="flex items-center gap-1.5">
          <RunIcon color="#007AFF" />
          <h3 className="text-[13.5px] font-semibold text-domain-running-ink">
            Plan de hoy y propuesta
          </h3>
        </div>

        <div className="divide-y divide-border-hairline">
          <div className="pb-2">
            <p className="text-[12.5px] font-semibold text-text-primary">Plan original</p>
            <p className="mt-0.5 text-[12.5px] font-medium text-text-secondary line-through">
              {briefing.storedPlanTitle} · 42 min
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-text-muted">
              Plan guardado sin cambios: {briefing.storedPlanTitle}
            </p>
          </div>
          <div className="pt-2">
            <p className="text-[12.5px] font-semibold text-text-primary">Propuesta de hoy</p>
            <p className="mt-0.5 text-[12.5px] font-semibold text-domain-running-ink">
              {briefing.proposedTitle}
            </p>
          </div>
        </div>
      </section>

      {/* Card 2: Biometric Veto Signals */}
      <section className={`${CARD} divide-y divide-border-hairline px-3.5 py-0.5`}>
        <div className="py-2">
          <p className="text-[12.5px] font-semibold text-text-primary">Sueño</p>
          <p className="mt-0.5 text-[12px] font-medium text-macro-protein">
            {health.sleepDurationLabel} · por debajo de 5 h
          </p>
        </div>
        <div className="py-2">
          <p className="text-[12.5px] font-semibold text-text-primary">VHR</p>
          <p className="mt-0.5 text-[12px] font-medium text-macro-protein">
            {health.hrvMs} ms · {health.hrvStatusLabel}
          </p>
        </div>
        <div className="py-2">
          <p className="text-[12.5px] font-semibold text-text-primary">Límite de seguridad</p>
          <p className="mt-0.5 text-[12px] font-medium text-domain-running-ink">
            Hoy solo hasta Z2 (veto de intensidad)
          </p>
        </div>
      </section>

      {/* Blue Info Banner */}
      <div className="rounded-[14px] border border-domain-running/20 bg-surface-card px-3.5 py-2 text-[11.5px] font-semibold leading-snug text-domain-running-ink">
        Hoy no se propone nada por encima de Z2. Puedes hacer otra cosa y registrarla.
      </div>
    </div>
  );
}

/** DB_05e: Moderate Change slide matching Penpot DB_05e_Cambio_Moderado.png. */
function ModerateChangeSlide({ profile }: { profile: ScenarioProfile }) {
  const { briefing, health } = profile;

  return (
    <div className="space-y-2">
      <div>
        <span className="inline-block rounded-full bg-domain-running/10 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-domain-running-ink">
          Cambio sugerido · Fatiga moderada
        </span>
        <h2 className="mt-1 text-[24px] font-bold leading-[1.12] tracking-[-0.02em] text-text-primary">
          Hoy, algo más suave
        </h2>
        <p className="mt-0.5 text-[13px] font-medium text-text-secondary">
          {briefing.proposedTitle} · Carga +64
        </p>
      </div>

      {/* Card 1: Non-strikethrough original plan + proposed adjustment */}
      <section className={`${CARD} space-y-1.5`}>
        <div className="flex items-center gap-1.5">
          <RunIcon color="#007AFF" />
          <h3 className="text-[13.5px] font-semibold text-domain-running-ink">
            Plan de hoy y propuesta
          </h3>
        </div>

        <div className="divide-y divide-border-hairline">
          <div className="pb-1.5">
            <p className="text-[12.5px] font-semibold text-text-primary">Plan original</p>
            <p className="mt-0.5 text-[12px] font-medium text-text-secondary">
              {briefing.storedPlanTitle}
            </p>
          </div>
          <div className="pt-1.5">
            <p className="text-[12.5px] font-semibold text-text-primary">Propuesta de hoy</p>
            <p className="mt-0.5 text-[12px] font-semibold text-domain-running-ink">
              {briefing.proposedTitle}
            </p>
          </div>
        </div>
      </section>

      {/* Card 2: Amber Signals + Green No-Veto Guarantee */}
      <section className={`${CARD} divide-y divide-border-hairline px-3.5 py-0.5`}>
        <div className="py-1.5">
          <p className="text-[12.5px] font-semibold text-text-primary">Sueño</p>
          <p className="mt-0.5 text-[12px] font-medium text-domain-strength-ink">
            {health.sleepDurationLabel} · algo corto ({health.sleepDeltaLabel})
          </p>
        </div>
        <div className="py-1.5">
          <p className="text-[12.5px] font-semibold text-text-primary">VHR</p>
          <p className="mt-0.5 text-[12px] font-medium text-domain-strength-ink">
            {health.hrvMs} ms · {health.hrvStatusLabel}
          </p>
        </div>
        <div className="py-1.5">
          <p className="text-[12.5px] font-semibold text-text-primary">Estado del ajuste</p>
          <p className="mt-0.5 text-[12px] font-medium text-domain-nutrition-ink">
            <span>Sin veto de seguridad</span> · Puedes mantener tu plan
          </p>
        </div>
      </section>

      {/* Blue Info Banner */}
      <div className="rounded-[14px] border border-domain-running/20 bg-surface-card px-3.5 py-2 text-[11.5px] font-semibold leading-snug text-domain-running-ink">
        Sugerencia opcional para controlar la fatiga. Puedes mantener tu plan de hoy.
      </div>
    </div>
  );
}

export interface MissedSessionSlideProps {
  profile: ScenarioProfile;
  status?: "idle" | "loading" | "ready" | "error";
  errorMessage?: string | null;
  onRetry?: () => void;
}

/**
 * DB_05f: Missed Session slide supporting both Penpot variants from the discriminated union
 * returned by POST /api/v1/plans/replace-missed, plus loading and honest API error states:
 * - DB_05f_Sesion_No_Realizada ("reallocated")
 * - DB_05f_Sesion_No_Realizada_Descartada ("discarded")
 */
export function MissedSessionSlide({
  profile,
  status,
  errorMessage,
  onRetry,
}: MissedSessionSlideProps) {
  const adjustment = profile.briefing.missedSessionAdjustment;
  const effectiveStatus = status ?? (adjustment ? "ready" : "loading");

  if (effectiveStatus === "error") {
    return (
      <div className="space-y-2.5" data-testid="missed-session-error">
        <div>
          <span className="inline-block rounded-full bg-macro-protein/10 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-macro-protein">
            Ajuste semanal · Sin conexión
          </span>
          <h2 className="mt-1 text-[23px] font-bold leading-[1.15] tracking-[-0.02em] text-text-primary">
            No se pudo calcular el reajuste
          </h2>
          <p className="mt-0.5 text-[13px] font-medium text-text-secondary">
            Necesitamos respuesta del servicio para comprobar tu semana.
          </p>
        </div>

        <section
          role="alert"
          className="space-y-2.5 rounded-[22px] border border-macro-protein/30 bg-macro-protein/10 p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.045)]"
        >
          <p className="text-[13.5px] font-bold text-macro-protein">
            Error al consultar el reajuste
          </p>
          <p className="text-[12.5px] leading-snug text-text-primary">
            {errorMessage ??
              "No pudimos calcular el reajuste de la sesión perdida. Comprueba que la API esté disponible e inténtalo de nuevo."}
          </p>
          <p className="text-[11.5px] leading-snug text-text-secondary">
            No se ha mostrado ningún reajuste provisional sin respuesta del servidor.
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[44px] w-full rounded-full bg-macro-protein py-2 text-[13.5px] font-semibold text-surface-card transition-opacity hover:opacity-90 active:scale-[0.99]"
            >
              Reintentar
            </button>
          )}
        </section>
      </div>
    );
  }

  if (effectiveStatus === "loading" || !adjustment) {
    return (
      <div className="space-y-2.5" data-testid="missed-session-loading" aria-busy="true">
        <div>
          <span className="inline-block rounded-full bg-domain-running/10 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-domain-running-ink">
            Ajuste semanal · Calculando
          </span>
          <h2 className="mt-1 text-[23px] font-bold leading-[1.15] tracking-[-0.02em] text-text-primary">
            Calculando reajuste semanal…
          </h2>
          <p className="mt-0.5 text-[13px] font-medium text-text-secondary">
            Comprobando días disponibles, descanso entre sesiones exigentes y tope semanal.
          </p>
        </div>

        <section className={`${CARD} space-y-2`}>
          <div className="h-4 w-44 animate-pulse rounded-full bg-border-hairline" />
          <div className="h-3.5 w-full animate-pulse rounded-full bg-surface-subtle" />
          <div className="h-3.5 w-3/4 animate-pulse rounded-full bg-surface-subtle" />
        </section>
      </div>
    );
  }

  if (adjustment.outcome === "discarded") {
    const missedDayLower = adjustment.missedDayLabel.toLowerCase();
    return (
      <div className="space-y-2" data-testid="missed-session-discarded">
        <div>
          <span className="inline-block rounded-full bg-domain-strength/8 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-domain-strength-ink">
            Ajuste semanal · Sesión descartada
          </span>
          <h2 className="mt-1 text-[23px] font-bold leading-[1.15] tracking-[-0.02em] text-text-primary">
            Descartada, no se acumula
          </h2>
          <p className="mt-0.5 text-[13px] font-medium text-text-secondary">
            Sesión del {missedDayLower} omitida · El plan sigue igual
          </p>
        </div>

        {/* Card 1: Discarded session & no compensation */}
        <section className={`${CARD} space-y-1.5`}>
          <div className="flex items-center gap-1.5">
            <RunIcon color="#007AFF" />
            <h3 className="text-[13.5px] font-semibold text-domain-strength-ink">
              Sesión descartada
            </h3>
          </div>

          <div className="divide-y divide-border-hairline">
            <div className="pb-1.5">
              <p className="text-[12.5px] font-semibold text-domain-strength-ink">
                Descartada · No se acumula
              </p>
              <p className="mt-0.5 text-[12px] font-medium text-text-primary">
                {adjustment.missedSessionTitle} ({adjustment.missedDayLabel})
              </p>
            </div>
            <div className="pt-1.5">
              <p className="text-[12.5px] font-semibold text-text-primary">Sin compensación</p>
              <p className="mt-0.5 text-[12px] font-medium leading-snug text-text-secondary">
                {adjustment.noCompensationReason}
              </p>
            </div>
          </div>
        </section>

        {/* Card 2: Non-cramming, no payback, gym untouched */}
        <section className={`${CARD} divide-y divide-border-hairline px-3.5 py-0.5`}>
          <div className="py-1.5">
            <p className="text-[12.5px] font-semibold text-text-primary">Sin apretar la semana</p>
            <p className="mt-0.5 text-[12px] font-medium text-text-primary">
              No comprimimos sesiones en los días restantes
            </p>
          </div>
          <div className="py-1.5">
            <p className="text-[12.5px] font-semibold text-text-primary">
              Sin pagar volumen atrasado
            </p>
            <p className="mt-0.5 text-[12px] font-medium leading-snug text-text-secondary">
              Nunca juntamos dos sesiones para compensar. El volumen perdido no se recupera.
            </p>
          </div>
          <div className="py-1.5">
            <p className="text-[12.5px] font-semibold text-text-primary">Gimnasio sin cambios</p>
            <p className="mt-0.5 text-[12px] font-medium text-domain-strength-ink">
              {adjustment.gymUntouchedNote}
            </p>
          </div>
        </section>

        {/* Blue Info Banner (reworded per decision B6: manual move comes later) */}
        <div className="rounded-[14px] border border-domain-running/20 bg-surface-card px-3.5 py-2 text-[11.5px] font-semibold leading-snug text-domain-running-ink">
          {adjustment.manualMoveLaterNote}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2" data-testid="missed-session-reallocated">
      <div>
        <span className="inline-block rounded-full bg-domain-running/10 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-domain-running-ink">
          Ajuste semanal · Sesión pendiente
        </span>
        <h2 className="mt-1 text-[23px] font-bold leading-[1.15] tracking-[-0.02em] text-text-primary">
          Semana reorganizada
        </h2>
        <p className="mt-0.5 text-[13px] font-medium text-text-secondary">
          Sin sesión ayer · Sin acumular volumen
        </p>
      </div>

      {/* Card 1: Re-placed & optional discarded minor summary */}
      <section className={`${CARD} space-y-1.5`}>
        <div className="flex items-center gap-1.5">
          <RunIcon color="#007AFF" />
          <h3 className="text-[13.5px] font-semibold text-domain-running-ink">
            Reajuste de esta semana
          </h3>
        </div>

        <div className="divide-y divide-border-hairline">
          <div className={adjustment.discardedMinorSession ? "pb-1.5" : undefined}>
            <p className="text-[12.5px] font-semibold text-domain-nutrition-ink">
              Recolocada · {adjustment.missedDayLabel} → {adjustment.targetDayLabel}
            </p>
            <p className="mt-0.5 text-[12px] font-medium text-text-primary">
              {adjustment.reallocatedSummary}
            </p>
          </div>
          {adjustment.discardedMinorSession && (
            <div className="pt-1.5">
              <p className="text-[12.5px] font-semibold text-domain-strength-ink">
                Descartada · No se acumula
              </p>
              <p className="mt-0.5 text-[12px] font-medium text-text-secondary">
                {adjustment.discardedMinorSession.reason}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Card 2: Non-cramming rules (plain Spanish, zero jargon) */}
      <section className={`${CARD} divide-y divide-border-hairline px-3.5 py-0.5`}>
        <div className="py-1.5">
          <p className="text-[12.5px] font-semibold text-text-primary">Dentro de tus días</p>
          <p className="mt-0.5 text-[12px] font-medium text-text-primary">
            Solo en tu disponibilidad elegida ({profile.availableDays.join(", ")})
          </p>
        </div>
        <div className="py-1.5">
          <p className="text-[12.5px] font-semibold text-text-primary">
            Sin pagar volumen atrasado
          </p>
          <p className="mt-0.5 text-[12px] font-medium leading-snug text-text-secondary">
            Nunca juntamos dos sesiones para compensar. El volumen perdido no se recupera.
          </p>
        </div>
        <div className="py-1.5">
          <p className="text-[12.5px] font-semibold text-text-primary">Gimnasio sin cambios</p>
          <p className="mt-0.5 text-[12px] font-medium text-domain-strength-ink">
            {adjustment.gymUntouchedNote}
          </p>
        </div>
      </section>

      {/* Blue Info Banner (reworded per decision B6: manual move comes later) */}
      <div className="rounded-[14px] border border-domain-running/20 bg-surface-card px-3.5 py-2 text-[11.5px] font-semibold leading-snug text-domain-running-ink">
        {adjustment.manualMoveLaterNote}
      </div>
    </div>
  );
}

export interface DecisionSlideProps {
  profile: ScenarioProfile;
  missedSessionStatus?: "idle" | "loading" | "ready" | "error";
  missedSessionError?: string | null;
  onRetryMissedSession?: () => void;
}

export function DecisionSlide({
  profile,
  missedSessionStatus,
  missedSessionError,
  onRetryMissedSession,
}: DecisionSlideProps) {
  if (profile.briefing.kind === "missed_session") {
    return (
      <MissedSessionSlide
        profile={profile}
        status={missedSessionStatus}
        errorMessage={missedSessionError}
        onRetry={onRetryMissedSession}
      />
    );
  }

  const today = getTodayPlanItem(profile.week1Days);
  if (today?.sessionType === "rest") {
    return <RestDaySlide profile={profile} />;
  }

  switch (profile.briefing.kind) {
    case "safety_veto":
      return <SafetyVetoSlide profile={profile} />;
    case "moderate_change":
      return <ModerateChangeSlide profile={profile} />;
    case "optimal":
    case "cold_start":
      return <SessionProposalSlide profile={profile} />;
  }
}
