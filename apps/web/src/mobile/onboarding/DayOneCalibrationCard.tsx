import { getTodayPlanItem } from "../briefing/briefingModel";
import { ChevronRightIcon } from "../tabs/tabShared";
import { MOBILE_AI_NOTICE, type ScenarioProfile, WEEKDAY_NAMES } from "../types";

interface DayOneCalibrationCardProps {
  profile: ScenarioProfile;
  /** False on rest or missed days: the primary action then opens the briefing. */
  canStartSession: boolean;
  onStartSession: () => void;
  onOpenBriefing: () => void;
  onViewPlan: () => void;
  onOpenHealthConnect: () => void;
  onOpenSleep?: () => void;
  onOpenHrv?: () => void;
  onRestartOnboarding: () => void;
}

export function DayOneCalibrationCard({
  profile,
  canStartSession,
  onStartSession,
  onOpenBriefing,
  onViewPlan,
  onOpenHealthConnect,
  onOpenSleep,
  onOpenHrv,
  onRestartOnboarding,
}: DayOneCalibrationCardProps) {
  const gymLabel = profile.hasGymAccess ? "Con gimnasio" : "Sin gimnasio";
  const raceLabel = profile.raceDateLabel ? ` · ${profile.raceDateLabel}` : "";
  const todayItem = getTodayPlanItem(profile.week1Days);
  const todaySessionTitle = todayItem?.title ?? profile.briefing.proposedTitle;
  const fitnessScoreDisplay = profile.fitness.total > 0 ? String(profile.fitness.total) : "—";
  const fitnessStatusLabel = profile.fitness.total > 0 ? profile.fitness.statusLabel : "Calibrando";
  const fitnessRows: ReadonlyArray<{ label: string; value: string }> = [
    { label: "Descanso", value: profile.fitness.rest > 0 ? String(profile.fitness.rest) : "—" },
    {
      label: "Actividad",
      value: profile.fitness.activity > 0 ? String(profile.fitness.activity) : "—",
    },
    {
      label: "Nutrición",
      value: profile.fitness.nutrition > 0 ? String(profile.fitness.nutrition) : "—",
    },
  ];
  const sleepValue = profile.health.sleepScore > 0 ? profile.health.sleepDurationLabel : "—";
  const hrvValue = profile.health.hrvMs > 0 ? `${profile.health.hrvMs} ms` : "—";
  const daysUnit = profile.availableDays.length === 1 ? "día" : "días";
  const planFlags = profile.planFlags;

  return (
    <div className="space-y-3" data-testid="state-01-calibration">
      {/* Top Day-1 Calibration Banner */}
      <section className="rounded-[22px] border border-domain-running-ink/20 bg-[#EAF3FF] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-surface-card text-domain-running-ink"
              aria-hidden="true"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle
                  cx="12"
                  cy="12"
                  r="7.5"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeDasharray="2.5 3.5"
                  strokeLinecap="round"
                />
                <circle cx="12" cy="12" r="2.2" fill="currentColor" />
              </svg>
            </span>
            <h2 className="truncate text-[14.5px] font-bold text-text-primary">
              Plan inicial · Calibrando
            </h2>
          </div>

          <span className="shrink-0 rounded-full bg-domain-running-ink px-2.5 py-0.5 text-[11px] font-semibold text-white">
            Día 1 de 7
          </span>
        </div>

        {/* 1/7 progress track */}
        <div
          className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#D6E7FF]"
          aria-hidden="true"
        >
          <div className="h-full w-[15%] rounded-full bg-domain-running-ink" />
        </div>

        <p className="mt-2.5 text-[12px] leading-snug text-text-secondary">
          Creado con tus respuestas. Se ajustará con tus datos cada mañana.
        </p>

        <p className="mt-2 text-[11px] font-semibold text-domain-running-ink">
          Bloque {profile.planBlocks.currentBlock} de {profile.planBlocks.totalBlocks} ·{" "}
          {profile.goalLabel}
          {raceLabel} · {profile.availableDays.length} {daysUnit}/sem · Tirada larga{" "}
          {WEEKDAY_NAMES[profile.longRunDay]} · {gymLabel}
        </p>
      </section>

      {planFlags?.shortNotice && (
        <section
          role="status"
          className="space-y-1 rounded-[18px] border border-domain-strength bg-[#FFF8EB] px-3.5 py-2.5"
        >
          <p className="text-[12.5px] font-bold text-domain-strength-ink">
            Plazo corto hasta la carrera
          </p>
          <p className="text-[11.5px] leading-snug text-text-secondary">
            Plan adaptado al tiempo disponible. Ninguna semana supera el +10 % de volumen.
          </p>
        </section>
      )}

      {planFlags?.fewDays && (
        <section
          role="status"
          className="space-y-1 rounded-[18px] border border-domain-running-ink/25 bg-[#EAF3FF] px-3.5 py-2.5"
        >
          <p className="text-[12.5px] font-bold text-domain-running-ink">Pocos días disponibles</p>
          <p className="text-[11.5px] leading-snug text-text-secondary">
            Con menos de 3 días por semana priorizamos constancia y sesiones clave sin sobrecargar
            la semana.
          </p>
        </section>
      )}

      {/* Cold-start Estado físico card matching State_01_Calibracion_Dia1.png */}
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <div className="relative flex h-[78px] w-[78px] items-center justify-center">
              <svg
                width="78"
                height="78"
                viewBox="0 0 86 86"
                className="-rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="43"
                  cy="43"
                  r="35"
                  fill="none"
                  stroke="var(--color-border-hairline)"
                  strokeWidth="7"
                  strokeDasharray="62 12"
                  strokeLinecap="round"
                />
                <circle
                  cx="43"
                  cy="43"
                  r="25"
                  fill="none"
                  stroke="var(--color-border-hairline)"
                  strokeWidth="3"
                  strokeDasharray="3 5"
                  strokeLinecap="round"
                />
              </svg>
              <span className="absolute text-[22px] font-bold text-text-primary">
                {fitnessScoreDisplay}
              </span>
            </div>
            <span className="rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-running-ink">
              {fitnessStatusLabel}
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <h3 className="text-[14.5px] font-bold text-text-primary">Estado físico</h3>
            {fitnessRows.map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-text-secondary">{row.label}</span>
                  <span className="font-semibold text-text-muted tabular-nums">{row.value}</span>
                </div>
                <div className="h-[5px] w-full rounded-full bg-border-hairline" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Day-1 Session Card matching State_01_Calibracion_Dia1.png */}
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-domain-strength" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M6.5 8.5V15.5M17.5 8.5V15.5M3.5 10.2V13.8M20.5 10.2V13.8M6.5 12H17.5"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <h3 className="text-[14px] font-bold text-text-primary">Plan de hoy</h3>
          </div>
          <button
            type="button"
            onClick={onViewPlan}
            aria-label={
              planFlags?.safetyAdjustedToday
                ? "Detalle del ajuste por seguridad"
                : "Detalle del plan inicial"
            }
            className="flex items-center gap-1 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                planFlags?.safetyAdjustedToday
                  ? "bg-[#FDECEC] text-macro-protein"
                  : "bg-[#EAF3FF] text-domain-running-ink"
              }`}
            >
              {planFlags?.safetyAdjustedToday ? "Ajustado por seguridad" : "Plan inicial"}
            </span>
            <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
          </button>
        </div>

        <div>
          <p className="text-[16px] font-bold leading-snug text-text-primary">
            {todaySessionTitle}
          </p>
          <p className="mt-1 text-[12px] text-text-secondary">
            Hecho con tus respuestas · Se ajustará con tus datos.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={canStartSession ? onStartSession : onOpenBriefing}
            className={
              canStartSession
                ? "rounded-[14px] bg-domain-running-ink py-2.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
                : "rounded-[14px] bg-surface-subtle py-2.5 text-[13px] font-semibold text-text-primary transition-colors hover:bg-border-hairline/70"
            }
          >
            {canStartSession ? "Empezar sesión" : "Ver briefing"}
          </button>
          <button
            type="button"
            onClick={onViewPlan}
            className="rounded-[14px] bg-surface-subtle py-2.5 text-[13px] font-semibold text-text-primary transition-colors hover:bg-border-hairline/70"
          >
            Ver plan
          </button>
        </div>

        <p className="border-t border-border-hairline pt-2 text-[10.5px] text-text-muted">
          {MOBILE_AI_NOTICE}
        </p>
      </section>

      {/* Cold-start Sueño & VHR tiles matching State_01_Calibracion_Dia1.png */}
      <div className="grid grid-cols-2 gap-2.5">
        <section className="rounded-[22px] border border-border-hairline bg-surface-card p-3.5 space-y-2.5">
          <button
            type="button"
            onClick={onOpenSleep ?? onOpenHealthConnect}
            aria-label="Detalle de Sueño"
            className="flex w-full items-center justify-between gap-1 text-left"
          >
            <span className="flex items-center gap-1.5 text-domain-sleep">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M19 14.8A7.5 7.5 0 0 1 9.2 5a7.5 7.5 0 1 0 9.8 9.8Z" fill="currentColor" />
              </svg>
              <span className="text-[13px] font-bold text-text-primary">Sueño</span>
            </span>
            <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
          </button>
          <p className="text-[22px] font-bold text-text-primary tabular-nums">{sleepValue}</p>
          <button
            type="button"
            onClick={onOpenHealthConnect}
            className="w-full rounded-full bg-[#EAF3FF] py-1.5 text-[11px] font-semibold text-domain-running-ink hover:bg-[#DCEBFF]"
          >
            Conectar Salud
          </button>
        </section>

        <section className="rounded-[22px] border border-border-hairline bg-surface-card p-3.5 space-y-2.5">
          <button
            type="button"
            onClick={onOpenHrv ?? onOpenHealthConnect}
            aria-label="Detalle de VHR"
            className="flex w-full items-center justify-between gap-1 text-left"
          >
            <span className="flex items-center gap-1.5 text-domain-hr">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M3.5 12H7.5L10 6.5L13.5 17.5L16 12H20.5"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-[13px] font-bold text-text-primary">VHR</span>
            </span>
            <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
          </button>
          <p className="text-[22px] font-bold text-text-primary tabular-nums">{hrvValue}</p>
          <button
            type="button"
            onClick={onOpenHealthConnect}
            className="w-full rounded-full bg-[#EAF3FF] py-1.5 text-[11px] font-semibold text-domain-running-ink hover:bg-[#DCEBFF]"
          >
            Conectar Salud
          </button>
        </section>
      </div>

      {/* Footer note & replay onboarding */}
      <div className="space-y-2 pt-0.5 text-center">
        <p className="px-2 text-[11.5px] leading-relaxed text-text-secondary">
          Tu plan de 4 semanas ya está activo. Con tus noches y sesiones se ajustará
          automáticamente.
        </p>
        <button
          type="button"
          onClick={onRestartOnboarding}
          className="text-[12px] font-semibold text-domain-running-ink hover:underline"
        >
          Repetir configuración inicial
        </button>
      </div>
    </div>
  );
}
