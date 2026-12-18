import { useState } from "react";
import { resolveWeekChipData } from "../data";
import { formatLongDateNoYearEs } from "../data/chartDateAxis";
import type { DashboardWeekHistory } from "../data/dashboardMapper";
import { CANONICAL_MOCK_DATE_ISO } from "../onboarding/dateUtils";
import {
  ALL_WEEKDAYS,
  type BlockStripStatus,
  type DayPlanItem,
  type GymRoutine,
  MOBILE_AI_NOTICE,
  type ScenarioProfile,
  type WeeklyAdvanceReasonTone,
  type WeekPhase,
} from "../types";
import { useModalA11y } from "../useModalA11y";
import { PlanCalendarLegend, PlanDayCell, usePrefersReducedMotion } from "./PlanCalendarCells";
import {
  buildThirtyDayPlanCells,
  groupThirtyDayCellsByWeek,
  resolveTodayDayKey,
} from "./planCalendar";
import { ChevronRightIcon, DumbbellIcon, RunnerIcon, WarningCircleIcon } from "./tabShared";

interface MonthlyPlanSheetProps {
  profile: ScenarioProfile;
  activeRoutine: GymRoutine | null;
  onClose: () => void;
  onOpenRunningPreview?: () => void;
  onOpenLiveGym?: () => void;
  weeklyHistory?: readonly DashboardWeekHistory[];
  onAdvanceWeek?: () => void | Promise<void>;
  advanceStatus?: "idle" | "submitting" | "error";
  advanceError?: string | null;
}

function getDayStatusBadge(day: DayPlanItem): { label: string; className: string } | null {
  if (day.adjustedBySafety) {
    return { label: "Ajustado por seguridad", className: "bg-macro-protein/10 text-macro-protein" };
  }
  if (day.status === "today") {
    return { label: "Hoy", className: "bg-domain-running/10 text-domain-running-ink" };
  }
  if (day.status === "reallocated") {
    return { label: "Reubicada", className: "bg-domain-nutrition/10 text-domain-nutrition-ink" };
  }
  if (day.status === "completed") {
    return { label: "Completada", className: "bg-domain-nutrition/10 text-domain-nutrition-ink" };
  }
  if (day.status === "missed" || day.status === "rest") {
    return { label: "Descanso", className: "bg-surface-subtle text-text-muted" };
  }
  return { label: "Programada", className: "bg-surface-subtle text-text-secondary" };
}

function getBlockPillClass(status: BlockStripStatus): string {
  switch (status) {
    case "current":
      return "border-[1.5px] border-domain-running-ink bg-domain-running/10 font-bold text-domain-running-ink";
    case "taper":
      return "border border-domain-nutrition bg-domain-nutrition/10 font-semibold text-domain-nutrition-ink";
    case "completed":
    case "upcoming":
      return "bg-surface-canvas font-medium text-text-secondary";
  }
}

function getWeekPhasePillClass(phase: WeekPhase): string {
  switch (phase) {
    case "taper":
      return "border border-domain-nutrition/45 bg-domain-nutrition/10 text-domain-nutrition-ink";
    case "deload":
      return "bg-domain-running/10 text-domain-running-ink";
    case "detailed":
      return "bg-domain-running/10 text-domain-running-ink";
    case "load":
    case "load_plus":
      return "bg-border-hairline text-text-secondary";
  }
}

function getReasonChipClass(tone: WeeklyAdvanceReasonTone): string {
  switch (tone) {
    case "taper":
      return "border border-domain-nutrition/45 bg-domain-nutrition/10 text-domain-nutrition-ink";
    case "caution":
      return "border border-domain-strength/40 bg-domain-strength/10 text-domain-strength-ink";
    case "info":
      return "border border-domain-running-ink/25 bg-domain-running/10 text-domain-running-ink";
    case "neutral":
      return "border border-border-hairline bg-surface-subtle text-text-secondary";
  }
}

export function MonthlyPlanSheet({
  profile,
  activeRoutine,
  onClose,
  onOpenRunningPreview,
  onOpenLiveGym,
  weeklyHistory = [],
  onAdvanceWeek,
  advanceStatus = "idle",
  advanceError = null,
}: MonthlyPlanSheetProps) {
  const dialogRef = useModalA11y<HTMLDivElement>(onClose);
  const prefersReducedMotion = usePrefersReducedMotion();
  const { planBlocks, lastWeeklyAdvance } = profile;
  const week1 = profile.fourWeekOutline[0];
  const outlineWeeks = profile.fourWeekOutline.slice(1);
  const todayDayKey = resolveTodayDayKey(profile.week1Days);
  const todayItem =
    profile.week1Days.find((day) => day.dayKey === todayDayKey) ??
    profile.week1Days[4] ??
    profile.week1Days[0];

  const thirtyDayCells = buildThirtyDayPlanCells(profile);
  const weekRows = groupThirtyDayCellsByWeek(thirtyDayCells, profile);
  const defaultSelectedCellId =
    thirtyDayCells.find((cell) => cell.isToday)?.id ?? thirtyDayCells[0]?.id ?? "";
  const [selectedCellId, setSelectedCellId] = useState<string>(defaultSelectedCellId);
  const selectedCell =
    thirtyDayCells.find((cell) => cell.id === selectedCellId) ??
    thirtyDayCells.find((cell) => cell.isToday) ??
    thirtyDayCells[0];

  const hasSafetyVeto = Boolean(todayItem?.adjustedBySafety || profile.briefing.hasSafetyVeto);
  const storedPlanTitle = todayItem?.storedPlanTitle ?? profile.briefing.storedPlanTitle;
  const showGymToday = Boolean(profile.hasGymAccess && activeRoutine);
  const todayHeadingPrefix =
    (profile.isColdStart || lastWeeklyAdvance) && todayItem
      ? todayItem.dateLabel
      : formatLongDateNoYearEs(CANONICAL_MOCK_DATE_ISO);
  const outlineHeading =
    outlineWeeks.length === 1
      ? "Siguiente semana · Solo esquema"
      : `Siguientes ${outlineWeeks.length} semanas · Solo esquema`;
  const isFourBlockStrip = planBlocks.blocks.length === 4;
  const canAdvance =
    (profile.weeklyAdvanceContext?.upcomingOutline.length ?? 1) > 0 &&
    (lastWeeklyAdvance?.canAdvanceAgain ?? true);
  const isAdvancing = advanceStatus === "submitting";

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Plan de 4 semanas"
      data-reduced-motion={prefersReducedMotion ? "true" : "false"}
      className="absolute inset-0 z-20 flex flex-col overflow-y-auto overscroll-contain bg-surface-canvas px-2.5 pt-[var(--phone-top-inset,52px)] pb-6 min-[375px]:px-4"
    >
      {/* Top navigation bar */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="hit-area relative inline-flex items-center gap-1 rounded-full border border-border-hairline bg-surface-card px-3 py-1.5 text-[12px] font-semibold text-domain-running-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          ‹ Volver
        </button>
        <span className="text-[11.5px] font-semibold text-text-muted">Plan · 30 días</span>
      </div>

      {/* Main 30-day & 4-week block container */}
      <section className="space-y-3.5 rounded-[22px] border border-border-hairline bg-surface-card p-3 min-[375px]:p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold text-text-primary">
            Bloque {planBlocks.currentBlock} de {planBlocks.totalBlocks} · {profile.goalLabel}
          </h2>
          <span className="shrink-0 rounded-full bg-domain-running/10 px-2.5 py-0.5 text-[10.5px] font-bold text-domain-running-ink">
            {profile.goalLabel}
            {profile.raceDateLabel ? ` · ${profile.raceDateLabel}` : ""}
          </span>
        </div>

        {/* Block strip B1 Base .. BN Taper */}
        <ul
          aria-label="Bloques del plan"
          className={isFourBlockStrip ? "grid grid-cols-4 gap-1.5" : "flex flex-wrap gap-1.5"}
          data-testid="monthly-plan-block-strip"
        >
          {planBlocks.blocks.map((block) => (
            <li
              key={block.code}
              aria-current={block.blockNumber === planBlocks.currentBlock ? "step" : undefined}
              data-block-status={block.status}
              className={`${isFourBlockStrip ? "" : "min-w-[68px] flex-1"} rounded-full px-1.5 py-1 text-center text-[10.5px] leading-tight ${getBlockPillClass(
                block.status,
              )}`}
            >
              {block.code} {block.label}
            </li>
          ))}
        </ul>

        {(profile.planFlags?.shortNotice || profile.planFlags?.fewDays) && (
          <div className="flex flex-wrap gap-1.5">
            {profile.planFlags.shortNotice && (
              <span className="rounded-full border border-domain-strength/40 bg-domain-strength/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-strength-ink">
                Plazo corto · Tope +10 % semanal
              </span>
            )}
            {profile.planFlags.fewDays && (
              <span className="rounded-full border border-domain-running-ink/25 bg-domain-running/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-running-ink">
                Pocos días · Prioridad a constancia
              </span>
            )}
          </div>
        )}

        {/* Unified 30-day calendar grid reusing the single PlanDayCell component */}
        {week1 && (
          <div
            data-testid="monthly-plan-30day-grid"
            className="space-y-2.5 rounded-[18px] border-[1.5px] border-domain-running-ink bg-surface-card p-2 min-[375px]:p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wide text-domain-running-ink">
                Semana 1 · Próximos 7 días
              </span>
              <span className="tabular-nums text-[11px] font-medium text-text-muted">
                {week1.dateRange}
              </span>
            </div>

            <div
              className="grid grid-cols-7 gap-1 text-center text-[10.5px] font-semibold text-text-muted"
              aria-hidden="true"
            >
              {ALL_WEEKDAYS.map((dayKey) => (
                <span key={dayKey}>{dayKey}</span>
              ))}
            </div>

            <div className="space-y-2">
              {weekRows.map((row) => (
                <div
                  key={`week-row-${row.weekNumber}`}
                  data-testid={`thirty-day-week-row-${row.weekNumber}`}
                  className={`rounded-[14px] p-1.5 ${
                    row.isDetailed
                      ? "border border-domain-running-ink/35 bg-domain-running/5"
                      : row.isTaper
                        ? "border border-domain-nutrition/35 bg-domain-nutrition/5"
                        : "bg-surface-canvas/70"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-1 px-1 text-[10px]">
                    <span
                      className={`font-bold ${
                        row.isDetailed
                          ? "text-domain-running-ink"
                          : row.isTaper
                            ? "text-domain-nutrition-ink"
                            : "text-text-secondary"
                      }`}
                    >
                      {row.label} · {row.phaseLabel}
                    </span>
                    <span className="tabular-nums text-text-muted">
                      {row.isDetailed ? "7 días detallados" : row.dateRange}
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {row.cells.map((cell) => (
                      <PlanDayCell
                        key={cell.id}
                        cell={cell}
                        selected={cell.id === selectedCell?.id}
                        onSelect={(picked) => setSelectedCellId(picked.id)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <PlanCalendarLegend className="border-t border-border-hairline pt-2" />

            {selectedCell && (
              <div
                data-testid="thirty-day-selected-summary"
                className="rounded-[14px] border border-border-hairline bg-surface-subtle/70 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-text-primary">
                    {selectedCell.dateLabel}
                    {selectedCell.isToday ? " · Hoy" : ""}
                  </span>
                  <span className="rounded-full bg-surface-card px-2 py-0.5 text-[10px] font-semibold text-domain-running-ink">
                    {selectedCell.isDetailed
                      ? "Semana 1 · Detallada"
                      : `Semana ${selectedCell.weekNumber} · ${selectedCell.weekPhaseLabel}`}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] font-semibold text-text-primary">
                  {selectedCell.title}
                </p>
                <p className="text-[10.5px] text-text-secondary">{selectedCell.subtitle}</p>
              </div>
            )}

            <p className="text-[12px] font-semibold text-domain-running-ink">{week1.focusLabel}</p>
          </div>
        )}

        {/* Weekly advance result summary + reason chips (CU-08) */}
        {lastWeeklyAdvance && (
          <div
            data-testid="weekly-advance-summary"
            className="space-y-2 rounded-[14px] border border-border-hairline bg-surface-subtle/60 p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-text-primary">
                Avance aplicado · {lastWeeklyAdvance.dateRange}
              </span>
              <div className="flex flex-wrap items-center gap-1">
                <span className="tabular-nums rounded-full bg-domain-running/10 px-2 py-0.5 text-[10px] font-bold text-domain-running-ink">
                  Volumen {Math.round(lastWeeklyAdvance.volumeFactor * 100)} %
                </span>
                {lastWeeklyAdvance.keepIntensity && (
                  <span className="rounded-full border border-domain-nutrition/45 bg-domain-nutrition/10 px-2 py-0.5 text-[10px] font-semibold text-domain-nutrition-ink">
                    Intensidad mantenida
                  </span>
                )}
              </div>
            </div>

            <div data-testid="weekly-advance-reasons" className="flex flex-wrap gap-1.5">
              {lastWeeklyAdvance.reasons.length > 0 ? (
                lastWeeklyAdvance.reasons.map((chip) => (
                  <span
                    key={chip.code}
                    data-testid="weekly-advance-reason-chip"
                    data-reason-code={chip.code}
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${getReasonChipClass(
                      chip.tone,
                    )}`}
                  >
                    {chip.label}
                  </span>
                ))
              ) : (
                <span
                  data-testid="weekly-advance-normal-chip"
                  className="rounded-full border border-border-hairline bg-surface-card px-2.5 py-0.5 text-[10.5px] font-semibold text-text-secondary"
                >
                  Progresión normal sin restricciones
                </span>
              )}
            </div>

            <p className="tabular-nums text-[10.5px] text-text-muted">
              {lastWeeklyAdvance.historyWeeksUsed === 0
                ? "Sin historial previo"
                : `Historial usado: ${lastWeeklyAdvance.historyWeeksUsed} ${
                    lastWeeklyAdvance.historyWeeksUsed === 1 ? "semana" : "semanas"
                  }`}{" "}
              · Semana cerrada: {lastWeeklyAdvance.finishedSessionsDone}/
              {lastWeeklyAdvance.finishedSessionsPlanned} sesiones · Sin guardar en base de datos
            </p>
          </div>
        )}

        {weeklyHistory.length > 0 && (
          <div data-testid="weekly-history" className="space-y-1.5">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
              Semanas anteriores
            </p>
            {[...weeklyHistory].reverse().map((week) => (
              <div
                key={week.weekStartIso}
                data-testid="weekly-history-row"
                className="tabular-nums flex items-center justify-between rounded-[12px] bg-surface-subtle px-3 py-2 text-[11.5px] text-text-secondary"
              >
                <span className="font-semibold">{week.rangeLabel}</span>
                <span>
                  {week.sessionsDone}/{week.sessionsPlanned} hechas · {week.sessionsMissed}{" "}
                  {week.sessionsMissed === 1 ? "perdida" : "perdidas"} · {week.loadAu} UA
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Weeks 2-4 outline-only */}
        {outlineWeeks.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-text-muted">
              {outlineHeading}
            </p>

            {outlineWeeks.map((week) => {
              const chip = resolveWeekChipData(week);
              const weekSubtitle =
                week.weekNumber === 4 &&
                !chip.isTaperWeek &&
                !week.focusLabel.toLowerCase().includes("revisión del bloque")
                  ? `${week.focusLabel} · Revisión del bloque`
                  : week.focusLabel;

              return (
                <div
                  key={week.weekNumber}
                  data-week-phase={chip.phase}
                  className={`rounded-[14px] px-3.5 py-2.5 ${
                    chip.isTaperWeek
                      ? "border border-domain-nutrition/45 bg-domain-nutrition/10"
                      : "bg-surface-subtle"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-nums text-[13px] font-bold text-text-primary">
                      Semana {week.weekNumber} · {week.dateRange}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${getWeekPhasePillClass(
                        chip.phase,
                      )}`}
                    >
                      {chip.phaseLabel}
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
        )}

        {/* Marked Taper banner matching Tab_03d_Plan_Mensual */}
        {planBlocks.taper ? (
          <div
            data-testid="monthly-plan-taper-banner"
            className="flex items-center justify-between gap-2 rounded-[14px] border border-domain-nutrition bg-domain-nutrition/10 px-3.5 py-2.5 text-[11.5px]"
          >
            <span className="font-bold text-domain-nutrition-ink">
              Taper marcado · {planBlocks.taper.dateRangeLabel} (Bloque{" "}
              {planBlocks.taper.blockNumber})
            </span>
            <span className="tabular-nums shrink-0 font-semibold text-domain-nutrition-ink">
              {planBlocks.taper.weeksCount} sem · {planBlocks.taper.goalShortLabel}
            </span>
          </div>
        ) : (
          <div
            data-testid="monthly-plan-rolling-banner"
            className="flex items-center justify-between gap-2 rounded-[14px] bg-surface-canvas px-3.5 py-2.5 text-[11px] font-medium text-text-secondary"
          >
            <span>Ciclos rodantes 3+1</span>
            <span>Sin fecha de carrera</span>
          </div>
        )}

        {/* Honest API error state with retry (CU-08 / ADR-011) */}
        {advanceStatus === "error" && advanceError && (
          <div
            role="alert"
            data-testid="weekly-advance-error"
            className="space-y-2 rounded-[14px] border border-macro-protein/30 bg-macro-protein/10 p-3"
          >
            <p className="text-[12px] font-bold text-macro-protein">No se pudo avanzar la semana</p>
            <p className="text-[11px] leading-snug text-text-primary">{advanceError}</p>
            {onAdvanceWeek && (
              <button
                type="button"
                onClick={() => void onAdvanceWeek()}
                disabled={isAdvancing}
                className="min-h-[44px] rounded-full bg-macro-protein px-3.5 py-1.5 text-[11.5px] font-bold text-surface-card transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                Reintentar
              </button>
            )}
          </div>
        )}

        {/* Weekly advance CTA (CU-08 stateless) */}
        {onAdvanceWeek &&
          (canAdvance ? (
            <button
              type="button"
              onClick={() => void onAdvanceWeek()}
              disabled={isAdvancing}
              aria-busy={isAdvancing}
              className="min-h-11 w-full rounded-[14px] bg-domain-running-ink py-2.5 text-[13.5px] font-bold text-surface-card shadow-[0_2px_8px_rgba(0,102,219,0.2)] transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
            >
              {isAdvancing ? "Avanzando semana…" : "Avanzar semana"}
            </button>
          ) : (
            <div className="rounded-[14px] bg-surface-canvas px-3.5 py-2 text-center text-[11px] font-semibold text-text-secondary">
              Semana de carrera alcanzada · No quedan semanas por avanzar
            </div>
          ))}

        <p className="text-[10.5px] text-text-muted">{MOBILE_AI_NOTICE}</p>
      </section>

      {/* Today's detailed highlight matching Tab_03d */}
      <div className="mt-4 space-y-2.5">
        <h3 className="px-1 text-[13px] font-bold text-text-primary">
          {todayHeadingPrefix} · Hoy ({showGymToday ? "2 sesiones" : "1 sesión"})
        </h3>

        {todayItem && (
          <button
            type="button"
            onClick={onOpenRunningPreview}
            className={`w-full rounded-[22px] border bg-surface-card p-3.5 text-left transition-colors hover:bg-surface-subtle/40 ${
              hasSafetyVeto ? "border-macro-protein/35" : "border-border-hairline"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] p-2 ${
                  hasSafetyVeto
                    ? "bg-macro-protein/10 text-macro-protein"
                    : "bg-domain-running/10 text-domain-running-ink"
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
                    <span className="mt-1 inline-block rounded-full bg-macro-protein/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-macro-protein">
                      {todayItem.adjustedBySafety ? "Ajustado por seguridad" : "Veto de seguridad"}
                    </span>
                    <p className="mt-1 text-[11.5px] text-text-secondary">
                      Plan guardado: {storedPlanTitle} (sin cambios)
                    </p>
                  </>
                ) : (
                  <p className="mt-0.5 text-[11.5px] text-text-secondary">{todayItem.subtitle}</p>
                )}
              </div>

              <ChevronRightIcon className="h-4 w-4 shrink-0 text-text-tertiary" />
            </div>
          </button>
        )}

        {showGymToday && activeRoutine && (
          <button
            type="button"
            onClick={onOpenLiveGym}
            className="w-full rounded-[22px] border border-border-hairline bg-surface-card p-3.5 text-left transition-colors hover:bg-surface-subtle/40"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-domain-strength/10 text-domain-strength">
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
                <span className="rounded-full bg-domain-strength/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-strength-ink">
                  Fuerza
                </span>
                <ChevronRightIcon className="h-4 w-4 text-text-tertiary" />
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Full 7-day Week 1 detailed schedule */}
      <section className="mt-4 space-y-2 rounded-[22px] border border-border-hairline bg-surface-card p-3.5">
        <h3 className="text-[12.5px] font-bold text-text-primary">Detalle de los 7 días</h3>
        {profile.week1Days.map((day) => {
          const badge = getDayStatusBadge(day);
          const isMissed = day.status === "missed";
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
              <p className="mt-0.5 text-[12px] font-semibold text-text-primary">
                {isMissed ? "Descanso" : day.title}
              </p>
              <p className="text-[10.5px] text-text-secondary">
                {isMissed ? "Sin sesión registrada · Día libre en la vista del plan" : day.subtitle}
              </p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
