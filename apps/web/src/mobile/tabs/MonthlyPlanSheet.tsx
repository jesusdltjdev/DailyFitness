import type { DayPlanItem, GymRoutine, ScenarioProfile } from "../types";
import { ChevronRightIcon, DumbbellIcon, RunnerIcon, WarningCircleIcon } from "./tabShared";

interface MonthlyPlanSheetProps {
  profile: ScenarioProfile;
  activeRoutine: GymRoutine | null;
  onClose: () => void;
  onOpenRunningPreview?: () => void;
  onOpenLiveGym?: () => void;
}

function getDayDots(day: DayPlanItem): { run: boolean; strength: boolean; alert: boolean } {
  if (day.adjustedBySafety || day.status === "missed") {
    return { run: false, strength: day.sessionType === "hybrid", alert: true };
  }
  if (day.sessionType === "hybrid") {
    return { run: true, strength: true, alert: false };
  }
  if (day.sessionType === "run") {
    return { run: true, strength: false, alert: false };
  }
  if (day.sessionType === "strength") {
    return { run: false, strength: true, alert: false };
  }
  return { run: false, strength: false, alert: false };
}

function getDayStatusBadge(day: DayPlanItem): { label: string; className: string } | null {
  if (day.adjustedBySafety) {
    return { label: "Ajustado por seguridad", className: "bg-[#FDECEC] text-[#C41E16]" };
  }
  if (day.status === "today") {
    return { label: "Hoy", className: "bg-[#EAF3FF] text-domain-running-ink" };
  }
  if (day.status === "reallocated") {
    return { label: "Reubicada", className: "bg-[#E9F8EE] text-domain-nutrition-ink" };
  }
  if (day.status === "completed") {
    return { label: "Completada", className: "bg-[#E9F8EE] text-domain-nutrition-ink" };
  }
  if (day.status === "missed") {
    return { label: "No realizada", className: "bg-[#FDECEC] text-[#C41E16]" };
  }
  if (day.status === "rest") {
    return { label: "Descanso", className: "bg-surface-subtle text-text-muted" };
  }
  return { label: "Programada", className: "bg-surface-subtle text-text-secondary" };
}

export function MonthlyPlanSheet({
  profile,
  activeRoutine,
  onClose,
  onOpenRunningPreview,
  onOpenLiveGym,
}: MonthlyPlanSheetProps) {
  const week1 = profile.fourWeekOutline[0];
  const outlineWeeks = profile.fourWeekOutline.slice(1);
  const todayItem =
    profile.week1Days.find((day) => day.status === "today" || day.status === "reallocated") ??
    profile.week1Days[4];
  const hasSafetyVeto = Boolean(todayItem?.adjustedBySafety || profile.briefing.hasSafetyVeto);
  const storedPlanTitle = todayItem?.storedPlanTitle ?? profile.briefing.storedPlanTitle;
  const showGymToday = Boolean(profile.hasGymAccess && activeRoutine);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Plan de 4 semanas"
      className="absolute inset-0 z-30 flex flex-col overflow-y-auto bg-surface-canvas px-4 pt-3 pb-6"
    >
      {/* Top navigation bar */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-full bg-surface-card px-3 py-1.5 text-[12px] font-semibold text-domain-running-ink border border-border-hairline"
        >
          ‹ Volver
        </button>
        <span className="rounded-full bg-[#EAF3FF] px-3 py-1 text-[11px] font-bold text-domain-running-ink">
          {profile.goalLabel}
          {profile.raceDateLabel ? ` · ${profile.raceDateLabel}` : ""}
        </span>
      </div>

      {/* Main 4-week rolling outline container */}
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold text-text-primary">Plan de 4 semanas</h2>
          <span className="text-[11px] font-medium text-text-muted">Plan móvil</span>
        </div>

        {/* Highlighted Week 1 detailed box */}
        {week1 && (
          <div className="rounded-[18px] border-[1.5px] border-domain-running-ink bg-surface-card p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wide text-domain-running-ink">
                Semana 1 · Próximos 7 días
              </span>
              <span className="tabular-nums text-[11px] font-medium text-text-muted">
                {week1.dateRange}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-7 gap-1 text-center">
              {profile.week1Days.map((day) => {
                const isToday = day.dayKey === "V";
                const dots = getDayDots(day);
                return (
                  <div key={day.dayKey} className="flex flex-col items-center gap-1">
                    <span className="text-[10px] font-semibold text-text-muted">{day.dayKey}</span>
                    <span
                      className={`tabular-nums flex h-8 w-8 items-center justify-center rounded-full text-[12.5px] font-bold ${
                        isToday
                          ? "bg-domain-running-ink text-white"
                          : day.sessionType === "rest"
                            ? "text-text-muted"
                            : "bg-surface-subtle text-text-primary"
                      }`}
                    >
                      {day.dayNumber}
                    </span>
                    <span className="flex h-2 items-center justify-center gap-0.5">
                      {dots.alert && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-domain-hr"
                          aria-hidden="true"
                        />
                      )}
                      {dots.run && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-domain-running"
                          aria-hidden="true"
                        />
                      )}
                      {dots.strength && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-domain-strength"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="mt-2.5 text-[12px] font-semibold text-domain-running-ink">
              {week1.focusLabel}
            </p>
          </div>
        )}

        {/* Weeks 2-4 outline-only */}
        <div className="space-y-2">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
            Siguientes 3 semanas · Solo esquema
          </p>

          {outlineWeeks.map((week) => {
            const weekSubtitle =
              week.weekNumber === 4 &&
              !week.focusLabel.toLowerCase().includes("revisión del bloque")
                ? `${week.focusLabel} · Revisión del bloque`
                : week.focusLabel;

            return (
              <div key={week.weekNumber} className="rounded-[16px] bg-surface-subtle px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="tabular-nums text-[13px] font-bold text-text-primary">
                    Semana {week.weekNumber} · {week.dateRange}
                  </span>
                  <span className="rounded-full bg-[#E5E5EA] px-2.5 py-0.5 text-[10px] font-semibold text-text-secondary">
                    Esquema
                  </span>
                </div>
                <p className="mt-0.5 text-[11.5px] font-medium text-text-secondary">
                  {weekSubtitle}
                </p>
                <p className="mt-0.5 text-[10.5px] text-text-muted">{week.summary}</p>
              </div>
            );
          })}
        </div>

        <p className="text-[10.5px] text-text-muted">
          Plan generado con IA · Orientación deportiva, no consejo médico.
        </p>
      </section>

      {/* Today's detailed highlight matching Tab_03d */}
      <div className="mt-4 space-y-2.5">
        <h3 className="px-1 text-[13px] font-bold text-text-primary">
          Viernes, 4 de diciembre · Hoy ({showGymToday ? "2 sesiones" : "1 sesión"})
        </h3>

        {todayItem && (
          <button
            type="button"
            onClick={onOpenRunningPreview}
            className={`w-full rounded-[20px] border bg-surface-card p-3.5 text-left transition-colors hover:bg-surface-subtle/40 ${
              hasSafetyVeto ? "border-[#F3B6BE]" : "border-border-hairline"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] p-2 ${
                  hasSafetyVeto
                    ? "bg-[#FDECEC] text-[#C41E16]"
                    : "bg-[#EAF3FF] text-domain-running-ink"
                }`}
              >
                {hasSafetyVeto ? (
                  <WarningCircleIcon className="h-5 w-5" />
                ) : (
                  <RunnerIcon className="h-5 w-5" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold leading-snug text-text-primary">
                  {todayItem.title}
                </p>
                {hasSafetyVeto ? (
                  <>
                    <span className="mt-1 inline-block rounded-full bg-[#FDECEC] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#C41E16]">
                      Ajustado por seguridad
                    </span>
                    <p className="mt-1 text-[11.5px] text-text-secondary">
                      Plan guardado: {storedPlanTitle} (sin cambios)
                    </p>
                  </>
                ) : (
                  <p className="mt-0.5 text-[11.5px] text-text-secondary">{todayItem.subtitle}</p>
                )}
              </div>

              <ChevronRightIcon className="h-4 w-4 shrink-0 text-[#8E8E93]" />
            </div>
          </button>
        )}

        {showGymToday && activeRoutine && (
          <button
            type="button"
            onClick={onOpenLiveGym}
            className="w-full rounded-[20px] border border-border-hairline bg-surface-card p-3.5 text-left transition-colors hover:bg-surface-subtle/40"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#FFF2E6] text-domain-strength">
                  <DumbbellIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-bold text-text-primary">
                    {activeRoutine.name}
                  </p>
                  <p className="tabular-nums text-[11.5px] text-text-secondary">
                    Fuerza · {activeRoutine.durationMin} min · {activeRoutine.exercises.length}{" "}
                    ejercicios · {activeRoutine.totalSets} series
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="rounded-full bg-[#FFF2E6] px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-strength-ink">
                  Fuerza
                </span>
                <ChevronRightIcon className="h-4 w-4 text-[#8E8E93]" />
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Full 7-day Week 1 detailed schedule */}
      <section className="mt-4 rounded-[22px] border border-border-hairline bg-surface-card p-3.5 space-y-2">
        <h3 className="text-[12.5px] font-bold text-text-primary">Detalle de los 7 días</h3>
        {profile.week1Days.map((day) => {
          const badge = getDayStatusBadge(day);
          return (
            <div
              key={day.dayKey}
              className="rounded-[14px] border border-border-hairline bg-surface-subtle/50 px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-text-primary">{day.dateLabel}</span>
                {badge && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[12px] font-semibold text-text-primary">{day.title}</p>
              <p className="text-[10.5px] text-text-secondary">{day.subtitle}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
