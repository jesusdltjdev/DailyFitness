import type { GymRoutine, ScenarioProfile } from "../types";
import { DumbbellIcon, LeafIcon, MuscleMapSvg, RunIcon } from "./briefingIcons";
import { formatKcal, getMuscleSummaryText, getTodayPlanItem } from "./briefingModel";

const CARD =
  "rounded-[22px] border border-[#3C3C43]/[0.09] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.045),0_1px_2px_rgba(28,28,30,0.03)]";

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
        { x: 85, y: 92, w: 12, h: 26, fill: "#D1D1D6", opacity: 1 },
        { x: 100, y: 18, w: 26, h: 100, fill: "#E02820", opacity: 1 },
        { x: 129, y: 92, w: 12, h: 26, fill: "#D1D1D6", opacity: 1 },
        { x: 144, y: 18, w: 26, h: 100, fill: "#E02820", opacity: 1 },
        { x: 173, y: 92, w: 12, h: 26, fill: "#D1D1D6", opacity: 1 },
        { x: 188, y: 18, w: 26, h: 100, fill: "#E02820", opacity: 1 },
        { x: 217, y: 92, w: 12, h: 26, fill: "#D1D1D6", opacity: 1 },
        { x: 232, y: 18, w: 26, h: 100, fill: "#E02820", opacity: 1 },
        { x: 262, y: 90, w: 32, h: 28, fill: "#D1D1D6", opacity: 1 },
      ]
    : [
        { x: 0, y: 84, w: 58, h: 34, fill: "#007AFF", opacity: 0.45 },
        { x: 63, y: 54, w: 66, h: 64, fill: "#007AFF", opacity: 0.85 },
        { x: 133, y: 48, w: 66, h: 70, fill: "#007AFF", opacity: 0.95 },
        { x: 203, y: 54, w: 50, h: 64, fill: "#007AFF", opacity: 0.85 },
        { x: 258, y: 90, w: 36, h: 28, fill: "#D1D1D6", opacity: 1 },
      ];

  const totalLabel = `${Math.max(25, durationMin)}'`;
  const mid1 = `${Math.round(Math.max(25, durationMin) * 0.35)}'`;
  const mid2 = `${Math.round(Math.max(25, durationMin) * 0.72)}'`;

  return (
    <svg
      viewBox="0 0 326 136"
      className="h-[132px] w-full"
      role="img"
      aria-label="Perfil de zonas de la sesión"
    >
      {/* Horizontal zone gridlines */}
      {[16, 50, 84].map((y) => (
        <line key={y} x1={0} y1={y} x2={294} y2={y} stroke="#E5E5EA" strokeWidth="0.6" />
      ))}
      <line x1={0} y1={118} x2={294} y2={118} stroke="#D1D1D6" strokeWidth="0.8" />

      {/* Right zone axis */}
      <text x={304} y={20} fill="#6C6C72" fontSize="10" fontWeight="500">
        Z5
      </text>
      <text x={304} y={54} fill="#6C6C72" fontSize="10" fontWeight="500">
        Z3
      </text>
      <text x={304} y={88} fill="#6C6C72" fontSize="10" fontWeight="500">
        Z2
      </text>
      <text x={304} y={120} fill="#6C6C72" fontSize="10" fontWeight="500">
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
      <text x={0} y={133} fill="#6C6C72" fontSize="10" fontWeight="500">
        0'
      </text>
      <text x={96} y={133} textAnchor="middle" fill="#6C6C72" fontSize="10" fontWeight="500">
        {mid1}
      </text>
      <text x={198} y={133} textAnchor="middle" fill="#6C6C72" fontSize="10" fontWeight="500">
        {mid2}
      </text>
      <text x={294} y={133} textAnchor="end" fill="#6C6C72" fontSize="10" fontWeight="500">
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
    <div className="space-y-3">
      <div>
        <span className="inline-block rounded-full bg-[#EAF3FF] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.03em] text-[#005EC4]">
          {isIntervals ? "VO2 MAX · RUNNING" : "BASE AERÓBICA · RUNNING"}
        </span>
        <h2 className="mt-1.5 text-[24px] font-bold leading-[1.15] tracking-[-0.02em] text-[#1C1C1E]">
          {title}
        </h2>
        <p className="mt-1 text-[14px] font-medium text-[#5A5A60]">
          {durationMin} min · 7,4 km · Carga +{isIntervals ? 118 : 64}
        </p>
      </div>

      {/* Card 1: Zone / Interval Profile Chart */}
      <section className={`${CARD} space-y-2.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <RunIcon color="#007AFF" />
            <h3 className="text-[14.5px] font-semibold text-[#005EC4]">
              {isIntervals ? "Perfil de intervalos" : "Perfil de la sesión"}
            </h3>
          </div>
          <span className="text-[12px] font-medium text-[#6C6C72]">
            {isIntervals ? "Objetivo 3:55 /km" : "Objetivo 5:25 /km"}
          </span>
        </div>
        <WorkoutZoneChart isIntervals={isIntervals} durationMin={durationMin} />
      </section>

      {/* Card 2: Structured Blocks */}
      <section className={`${CARD} divide-y divide-[#3C3C43]/[0.12] py-1`}>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">Calentamiento</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#005EC4]">10 min · 5:45 /km · Z1–Z2</p>
        </div>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">Bloque principal</p>
          <p
            className={`mt-0.5 text-[13px] font-medium ${
              isIntervals ? "text-[#C41C16]" : "text-[#005EC4]"
            }`}
          >
            {isIntervals
              ? "5×800 m @ 3:55 /km · Rec. 2 min"
              : `${Math.max(15, durationMin - 18)} min · 5:25 /km · Z2 estable`}
          </p>
        </div>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">Vuelta a la calma</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#5A5A60]">8 min · Suave · Z1</p>
        </div>
      </section>

      {/* Context Banner */}
      <div className="rounded-[18px] border border-[#3C3C43]/[0.08] bg-[#EAF3FF] px-4 py-3 text-[12.5px] font-semibold leading-snug text-[#005EC4]">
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
    <div className="space-y-3">
      <div>
        <span className="inline-block rounded-full bg-[#FFF2E6] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.03em] text-[#B54708]">
          FUERZA · GIMNASIO
        </span>
        <h2 className="mt-1.5 text-[30px] font-bold leading-[1.12] tracking-[-0.02em] text-[#000000]">
          {routine.name}
        </h2>
        <p className="mt-1 text-[14.5px] font-medium text-[#5A5A60]">
          {routine.durationMin} min · {routine.exercises.length} ejercicios · {routine.totalSets}{" "}
          series
        </p>
      </div>

      {/* Card 1: Target Muscle Groups with exact Penpot Frontal + Posterior SVG */}
      <section className={`${CARD} space-y-2 py-3.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <DumbbellIcon color="#E06500" />
            <h3 className="text-[14.5px] font-semibold text-[#B54708]">
              Grupos musculares objetivo
            </h3>
          </div>
          <span className="text-[12px] font-medium text-[#6C6C72]">Fuerza</span>
        </div>

        <MuscleMapSvg muscleGroups={routine.muscleGroups} />

        <p className="text-center text-[11px] font-medium text-[#6C6C72]">
          {getMuscleSummaryText(routine.muscleGroups)}
        </p>
      </section>

      {/* Card 2: Main Exercises — clean empty space below card (NO extra subtitle) */}
      <section className={`${CARD} space-y-1.5 py-3.5`} data-testid="db05b-exercises-card">
        <div className="flex items-center justify-between gap-2 pb-1">
          <div className="flex items-center gap-1.5">
            <DumbbellIcon color="#E06500" />
            <h3 className="text-[14.5px] font-semibold text-[#B54708]">Ejercicios principales</h3>
          </div>
          <span className="text-[12px] font-medium text-[#6C6C72]">
            {routine.exercises.length} en rutina
          </span>
        </div>

        <ul className="divide-y divide-[#3C3C43]/[0.12]">
          {topExercises.map((exercise) => (
            <li
              key={exercise.id}
              className="flex items-center justify-between gap-2 py-2.5 last:pb-0.5"
            >
              <span className="min-w-0 truncate text-[13px] font-medium text-[#1C1C1E]">
                {exercise.name}
              </span>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[#B54708]">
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

  return (
    <div className="space-y-3">
      <div>
        <span className="inline-block rounded-full bg-[#E6F7EC] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-[#157A34]">
          RECUPERACIÓN · DESCANSO
        </span>
        <h2 className="mt-1.5 text-[30px] font-bold leading-[1.12] tracking-[-0.02em] text-[#1C1C1E]">
          Día de descanso
        </h2>
        <p className="mt-1 text-[14px] font-medium text-[#5A5A60]">
          Sin sesiones planificadas · Asimilando carga
        </p>
      </div>

      <section className={`${CARD} space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <LeafIcon color="#24A148" />
            <h3 className="text-[15px] font-semibold text-[#157A34]">Plan de hoy</h3>
          </div>
          <span className="text-[13px] font-medium text-[#5A5A60]">Descanso</span>
        </div>

        <div>
          <p className="text-[15px] font-semibold text-[#1C1C1E]">Recuperación activa</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#5A5A60]">
            8.000 pasos · Paseo o movilidad 20–30 min (Z1)
          </p>
        </div>

        <div className="h-px bg-[#E5E5EA]" />

        <div className="space-y-1.5">
          <p className="text-[12px] font-medium text-[#5A5A60]">
            Nutrición base (sin extra de entreno)
          </p>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[22px] font-bold tabular-nums text-[#1C1C1E]">
              {formatKcal(nutrition.kcalRest)} kcal
            </p>
            <span className="rounded-full bg-[#E6F7EC] px-2.5 py-1 text-[11px] font-semibold text-[#157A34]">
              Base de descanso
            </span>
          </div>
          <p className="text-[12px] font-semibold tabular-nums">
            <span className="text-[#C81E1E]">{nutrition.proteinG} g P</span>
            <span className="mx-1.5 text-[#8E8E93]">·</span>
            <span className="text-[#157A34]">{nutrition.carbsG} g CH</span>
            <span className="mx-1.5 text-[#8E8E93]">·</span>
            <span className="text-[#B45309]">{nutrition.fatG} g G</span>
          </p>
        </div>
      </section>

      <section className={`${CARD} space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold text-[#1C1C1E]">Próxima sesión</h3>
          <span className="text-[13px] font-medium text-[#5A5A60]">Sáb, 5 dic</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#EAF3FF]">
            <RunIcon color="#007AFF" size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14.5px] font-bold text-[#1C1C1E]">
              {nextSession?.title ?? "Tirada larga · Z2"}
            </p>
            <p className="truncate text-[12px] font-medium text-[#5A5A60]">
              {nextSession?.subtitle ?? "70 min · 12–13 km"}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[#EAF3FF] px-2.5 py-1 text-[11px] font-semibold text-[#005EC4]">
            Running
          </span>
        </div>
      </section>

      <div className="rounded-[16px] border border-[#24A148]/35 bg-[#E6F7EC] px-3.5 py-3 text-center text-[12px] font-semibold text-[#157A34]">
        Descansar hoy consolida adaptaciones para tu tirada larga.
      </div>
    </div>
  );
}

/** DB_05d: Safety Veto slide matching Penpot DB_05d_Cambio_Propuesto.png. Never offers Mantener plan. */
function SafetyVetoSlide({ profile }: { profile: ScenarioProfile }) {
  const { briefing, health } = profile;

  return (
    <div className="space-y-3">
      <div>
        <span className="inline-block rounded-full bg-[#EAF3FF] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.03em] text-[#005EC4]">
          Cambio propuesto · Seguridad
        </span>
        <h2 className="mt-1.5 text-[30px] font-bold leading-[1.12] tracking-[-0.02em] text-[#1C1C1E]">
          Hoy, mejor suave
        </h2>
        <p className="mt-1 text-[14.5px] font-medium text-[#5A5A60]">
          {briefing.proposedTitle} · Carga +48
        </p>
      </div>

      {/* Card 1: Stored Plan vs Today's Downgraded Proposal */}
      <section className={`${CARD} space-y-2.5`}>
        <div className="flex items-center gap-1.5">
          <RunIcon color="#007AFF" />
          <h3 className="text-[14.5px] font-semibold text-[#005EC4]">Plan de hoy y propuesta</h3>
        </div>

        <div className="divide-y divide-[#3C3C43]/[0.12]">
          <div className="pb-2.5">
            <p className="text-[13px] font-semibold text-[#1C1C1E]">Plan original</p>
            <p className="mt-0.5 text-[13px] font-medium text-[#5A5A60] line-through">
              {briefing.storedPlanTitle} · 42 min
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#6C6C72]">
              Plan guardado sin cambios: {briefing.storedPlanTitle}
            </p>
          </div>
          <div className="pt-2.5">
            <p className="text-[13px] font-semibold text-[#1C1C1E]">Propuesta de hoy</p>
            <p className="mt-0.5 text-[13px] font-semibold text-[#005EC4]">
              {briefing.proposedTitle}
            </p>
          </div>
        </div>
      </section>

      {/* Card 2: Biometric Veto Signals */}
      <section className={`${CARD} divide-y divide-[#3C3C43]/[0.12] py-1`}>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">Sueño</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#C41C16]">
            {health.sleepDurationLabel} · por debajo de 5 h
          </p>
        </div>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">VHR</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#C41C16]">
            {health.hrvMs} ms · {health.hrvStatusLabel}
          </p>
        </div>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">Límite de seguridad</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#005EC4]">
            Hoy solo hasta Z2 (veto de intensidad)
          </p>
        </div>
      </section>

      {/* Blue Info Banner */}
      <div className="rounded-[18px] border border-[#3C3C43]/[0.08] bg-[#EAF3FF] px-4 py-3 text-[12.5px] font-semibold leading-snug text-[#005EC4]">
        Hoy no se propone nada por encima de Z2. Puedes hacer otra cosa y registrarla.
      </div>
    </div>
  );
}

/** DB_05e: Moderate Change slide matching Penpot DB_05e_Cambio_Moderado.png. */
function ModerateChangeSlide({ profile }: { profile: ScenarioProfile }) {
  const { briefing, health } = profile;

  return (
    <div className="space-y-3">
      <div>
        <span className="inline-block rounded-full bg-[#EAF3FF] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.03em] text-[#0066DB]">
          Cambio sugerido · Fatiga moderada
        </span>
        <h2 className="mt-1.5 text-[30px] font-bold leading-[1.12] tracking-[-0.02em] text-[#1C1C1E]">
          Hoy, algo más suave
        </h2>
        <p className="mt-1 text-[14.5px] font-medium text-[#5A5A60]">
          {briefing.proposedTitle} · Carga +64
        </p>
      </div>

      {/* Card 1: Non-strikethrough original plan + proposed adjustment */}
      <section className={`${CARD} space-y-2.5`}>
        <div className="flex items-center gap-1.5">
          <RunIcon color="#007AFF" />
          <h3 className="text-[14.5px] font-semibold text-[#0066DB]">Plan de hoy y propuesta</h3>
        </div>

        <div className="divide-y divide-[#3C3C43]/[0.12]">
          <div className="pb-2.5">
            <p className="text-[13px] font-semibold text-[#1C1C1E]">Plan original</p>
            <p className="mt-0.5 text-[13px] font-medium text-[#5A5A60]">
              {briefing.storedPlanTitle}
            </p>
          </div>
          <div className="pt-2.5">
            <p className="text-[13px] font-semibold text-[#1C1C1E]">Propuesta de hoy</p>
            <p className="mt-0.5 text-[13px] font-semibold text-[#0066DB]">
              {briefing.proposedTitle}
            </p>
          </div>
        </div>
      </section>

      {/* Card 2: Amber Signals + Green No-Veto Guarantee */}
      <section className={`${CARD} divide-y divide-[#3C3C43]/[0.12] py-1`}>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">Sueño</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#B54708]">
            {health.sleepDurationLabel} · algo corto ({health.sleepDeltaLabel})
          </p>
        </div>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">VHR</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#B54708]">
            {health.hrvMs} ms · {health.hrvStatusLabel}
          </p>
        </div>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">Estado del ajuste</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#157A34]">
            <span>Sin veto de seguridad</span> · Puedes mantener tu plan
          </p>
        </div>
      </section>

      {/* Blue Info Banner */}
      <div className="rounded-[18px] border border-[#3C3C43]/[0.08] bg-[#EAF3FF] px-4 py-3 text-[12.5px] font-semibold leading-snug text-[#0066DB]">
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
      <div className="space-y-3" data-testid="missed-session-error">
        <div>
          <span className="inline-block rounded-full bg-[#FDECEC] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.03em] text-[#C41E16]">
            Ajuste semanal · Sin conexión
          </span>
          <h2 className="mt-1.5 text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-[#1C1C1E]">
            No se pudo calcular el reajuste
          </h2>
          <p className="mt-1 text-[14px] font-medium text-[#5A5A60]">
            Necesitamos respuesta del servicio para comprobar tu semana.
          </p>
        </div>

        <section
          role="alert"
          className="space-y-3 rounded-[22px] border border-[#F3B6BE] bg-[#FDECEC] p-4 shadow-[0_2px_10px_rgba(28,28,30,0.045)]"
        >
          <p className="text-[14px] font-bold text-[#C41E16]">Error al consultar el reajuste</p>
          <p className="text-[13px] leading-snug text-[#1C1C1E]">
            {errorMessage ??
              "No pudimos calcular el reajuste de la sesión perdida. Comprueba que la API esté disponible e inténtalo de nuevo."}
          </p>
          <p className="text-[12px] leading-snug text-[#5A5A60]">
            No se ha mostrado ningún reajuste provisional sin respuesta del servidor.
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="w-full rounded-full bg-[#C41E16] py-2.5 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 active:scale-[0.99]"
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
      <div className="space-y-3" data-testid="missed-session-loading" aria-busy="true">
        <div>
          <span className="inline-block rounded-full bg-[#EAF3FF] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.03em] text-[#0066DB]">
            Ajuste semanal · Calculando
          </span>
          <h2 className="mt-1.5 text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-[#1C1C1E]">
            Calculando reajuste semanal…
          </h2>
          <p className="mt-1 text-[14px] font-medium text-[#5A5A60]">
            Comprobando días disponibles, descanso entre sesiones exigentes y tope semanal.
          </p>
        </div>

        <section className={`${CARD} space-y-2.5`}>
          <div className="h-4 w-44 animate-pulse rounded-full bg-[#E5E5EA]" />
          <div className="h-3.5 w-full animate-pulse rounded-full bg-[#F0F0F5]" />
          <div className="h-3.5 w-3/4 animate-pulse rounded-full bg-[#F0F0F5]" />
        </section>
      </div>
    );
  }

  if (adjustment.outcome === "discarded") {
    const missedDayLower = adjustment.missedDayLabel.toLowerCase();
    return (
      <div className="space-y-3" data-testid="missed-session-discarded">
        <div>
          <span className="inline-block rounded-full bg-[#FFF2E6] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.03em] text-[#B54708]">
            Ajuste semanal · Sesión descartada
          </span>
          <h2 className="mt-1.5 text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-[#1C1C1E]">
            Descartada, no se acumula
          </h2>
          <p className="mt-1 text-[14.5px] font-medium text-[#5A5A60]">
            Sesión del {missedDayLower} omitida · El plan sigue igual
          </p>
        </div>

        {/* Card 1: Discarded session & no compensation */}
        <section className={`${CARD} space-y-2.5`}>
          <div className="flex items-center gap-1.5">
            <RunIcon color="#007AFF" />
            <h3 className="text-[14.5px] font-semibold text-[#B54708]">Sesión descartada</h3>
          </div>

          <div className="divide-y divide-[#3C3C43]/[0.12]">
            <div className="pb-2.5">
              <p className="text-[13px] font-semibold text-[#B54708]">Descartada · No se acumula</p>
              <p className="mt-0.5 text-[13px] font-medium text-[#1C1C1E]">
                {adjustment.missedSessionTitle} ({adjustment.missedDayLabel})
              </p>
            </div>
            <div className="pt-2.5">
              <p className="text-[13px] font-semibold text-[#1C1C1E]">Sin compensación</p>
              <p className="mt-0.5 text-[13px] font-medium text-[#5A5A60]">
                {adjustment.noCompensationReason}
              </p>
            </div>
          </div>
        </section>

        {/* Card 2: Non-cramming, no payback, gym untouched */}
        <section className={`${CARD} divide-y divide-[#3C3C43]/[0.12] py-1`}>
          <div className="py-2.5">
            <p className="text-[13px] font-semibold text-[#1C1C1E]">Sin apretar la semana</p>
            <p className="mt-0.5 text-[13px] font-medium text-[#1C1C1E]">
              No comprimimos sesiones en los días restantes
            </p>
          </div>
          <div className="py-2.5">
            <p className="text-[13px] font-semibold text-[#1C1C1E]">Sin pagar volumen atrasado</p>
            <p className="mt-0.5 text-[13px] font-medium text-[#5A5A60]">
              Nunca juntamos dos sesiones para compensar. El volumen perdido no se recupera.
            </p>
          </div>
          <div className="py-2.5">
            <p className="text-[13px] font-semibold text-[#1C1C1E]">Gimnasio sin cambios</p>
            <p className="mt-0.5 text-[13px] font-medium text-[#B54708]">
              {adjustment.gymUntouchedNote}
            </p>
          </div>
        </section>

        {/* Blue Info Banner (reworded per decision B6: manual move comes later) */}
        <div className="rounded-[18px] border border-[#3C3C43]/[0.08] bg-[#EAF3FF] px-4 py-3 text-[12.5px] font-semibold leading-snug text-[#0066DB]">
          {adjustment.manualMoveLaterNote}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3" data-testid="missed-session-reallocated">
      <div>
        <span className="inline-block rounded-full bg-[#EAF3FF] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.03em] text-[#0066DB]">
          Ajuste semanal · Sesión pendiente
        </span>
        <h2 className="mt-1.5 text-[30px] font-bold leading-[1.12] tracking-[-0.02em] text-[#1C1C1E]">
          Semana reorganizada
        </h2>
        <p className="mt-1 text-[14.5px] font-medium text-[#5A5A60]">
          Sin sesión ayer · Sin acumular volumen
        </p>
      </div>

      {/* Card 1: Re-placed & optional discarded minor summary */}
      <section className={`${CARD} space-y-2.5`}>
        <div className="flex items-center gap-1.5">
          <RunIcon color="#007AFF" />
          <h3 className="text-[14.5px] font-semibold text-[#0066DB]">Reajuste de esta semana</h3>
        </div>

        <div className="divide-y divide-[#3C3C43]/[0.12]">
          <div className={adjustment.discardedMinorSession ? "pb-2.5" : undefined}>
            <p className="text-[13px] font-semibold text-[#157A34]">
              Recolocada · {adjustment.missedDayLabel} → {adjustment.targetDayLabel}
            </p>
            <p className="mt-0.5 text-[13px] font-medium text-[#1C1C1E]">
              {adjustment.reallocatedSummary}
            </p>
          </div>
          {adjustment.discardedMinorSession && (
            <div className="pt-2.5">
              <p className="text-[13px] font-semibold text-[#B54708]">Descartada · No se acumula</p>
              <p className="mt-0.5 text-[13px] font-medium text-[#5A5A60]">
                {adjustment.discardedMinorSession.reason}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Card 2: Non-cramming rules (plain Spanish, zero jargon) */}
      <section className={`${CARD} divide-y divide-[#3C3C43]/[0.12] py-1`}>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">Dentro de tus días</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#1C1C1E]">
            Solo en tu disponibilidad elegida ({profile.availableDays.join(", ")})
          </p>
        </div>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">Sin pagar volumen atrasado</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#5A5A60]">
            Nunca juntamos dos sesiones para compensar. El volumen perdido no se recupera.
          </p>
        </div>
        <div className="py-2.5">
          <p className="text-[13px] font-semibold text-[#1C1C1E]">Gimnasio sin cambios</p>
          <p className="mt-0.5 text-[13px] font-medium text-[#B54708]">
            {adjustment.gymUntouchedNote}
          </p>
        </div>
      </section>

      {/* Blue Info Banner (reworded per decision B6: manual move comes later) */}
      <div className="rounded-[18px] border border-[#3C3C43]/[0.08] bg-[#EAF3FF] px-4 py-3 text-[12.5px] font-semibold leading-snug text-[#0066DB]">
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
