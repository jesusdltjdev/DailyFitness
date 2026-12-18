import { useState } from "react";
import { MuscleMapSvg } from "../briefing/briefingIcons";
import { formatBlockCadenceLine, REACTIVE_REST_TITLE, resolveWeekChipData } from "../data";
import { useMockStore } from "../MockStoreContext";
import { CANONICAL_WEEK_RANGE, type EquipmentTag, type WeekdayKey } from "../types";
import { EntrenoProgresionView } from "./EntrenoProgresionView";
import { MonthlyPlanSheet } from "./MonthlyPlanSheet";
import { PlanWeekBar } from "./PlanCalendarCells";
import { buildWeekPlanCells, resolveTodayDayKey } from "./planCalendar";
import { RoutinePickerSheet } from "./RoutinePickerSheet";
import {
  ChevronRightIcon,
  DumbbellIcon,
  FolderIcon,
  formatNumberEs,
  MiniMuscleThumb,
  RunnerIcon,
  SettingsSunIcon,
} from "./tabShared";
import { WorkoutStructureBar } from "./WorkoutStructureBar";
import { buildGymRoutineSegments, resolveRunPrescription } from "./workoutStructure";

type EntrenoSegment = "plan" | "progresion";

function getPreviewWeightLabel(equipment: EquipmentTag): string {
  switch (equipment) {
    case "barbell":
      return "80 kg";
    case "dumbbell":
      return "28 kg";
    case "cable":
      return "55 kg";
    case "machine":
      return "60 kg";
    case "kettlebell":
      return "20 kg";
    case "bodyweight":
      return "Peso corporal";
  }
}

export function EntrenoTab() {
  const { state, selectRoutine, setOverlay, setDetail, advanceWeeklyPlan } = useMockStore();
  const { profile, isRestMode, prescription } = state;

  const [segment, setSegment] = useState<EntrenoSegment>("plan");
  const [selectedDayKey, setSelectedDayKey] = useState<WeekdayKey | null>(null);
  const [monthlyPlanOpen, setMonthlyPlanOpen] = useState(false);
  const [routinePickerOpen, setRoutinePickerOpen] = useState(false);

  if (profile.isColdStart && !profile.onboardingCompleted) {
    return (
      <div className="space-y-3">
        <header className="flex items-start justify-between gap-2 pt-0.5">
          <div>
            <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-text-primary">
              Entrenamiento
            </h1>
            <p className="text-[11px] font-medium text-text-muted">{CANONICAL_WEEK_RANGE}</p>
          </div>
        </header>
        <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <h2 className="text-[15px] font-bold text-text-primary">
            Plan pendiente de alta inicial
          </h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-text-secondary">
            Tu plan móvil de 4 semanas se generará al completar el cuestionario cerrado de 8 pasos
            (enfoque, objetivo, disponibilidad y nivel).
          </p>
        </section>
      </div>
    );
  }

  const activeRoutine =
    profile.savedRoutines.find((r) => r.id === profile.activeRoutineId) ??
    profile.savedRoutines[0] ??
    null;

  const weekCells = buildWeekPlanCells(profile);
  const todayDayKey: WeekdayKey = resolveTodayDayKey(profile.week1Days);
  const todayDay =
    profile.week1Days.find((day) => day.dayKey === todayDayKey) ??
    profile.week1Days[4] ??
    profile.week1Days[0];
  const resolvedSelectedDayKey = selectedDayKey ?? todayDayKey;
  const selectedDay =
    profile.week1Days.find((day) => day.dayKey === resolvedSelectedDayKey) ?? todayDay;
  const isViewingToday = selectedDay?.dayKey === todayDayKey;
  const weekRangeLabel =
    (profile.isColdStart || profile.lastWeeklyAdvance) && profile.fourWeekOutline[0]?.dateRange
      ? profile.fourWeekOutline[0].dateRange
      : CANONICAL_WEEK_RANGE;
  const outlineGridClass =
    profile.fourWeekOutline.length === 4
      ? "grid-cols-4"
      : profile.fourWeekOutline.length === 3
        ? "grid-cols-3"
        : profile.fourWeekOutline.length === 2
          ? "grid-cols-2"
          : "grid-cols-1";
  const hasSafetyVeto = Boolean(
    selectedDay?.adjustedBySafety || (isViewingToday && profile.briefing.hasSafetyVeto),
  );
  const storedPlanTitle = selectedDay?.storedPlanTitle ?? profile.briefing.storedPlanTitle;

  const isReactiveRestToday = isRestMode && isViewingToday;
  const isSelectedDayMissedOrRest =
    selectedDay?.status === "missed" ||
    selectedDay?.status === "rest" ||
    selectedDay?.sessionType === "rest";

  const canOpenRunningPreview =
    !isReactiveRestToday &&
    selectedDay !== undefined &&
    !isSelectedDayMissedOrRest &&
    selectedDay.sessionType !== "strength";

  const runPrescription =
    canOpenRunningPreview && selectedDay
      ? resolveRunPrescription({
          day: selectedDay,
          hasSafetyVeto,
          storedPlanTitle,
          prescription: isViewingToday ? prescription : null,
        })
      : null;

  const showGymCard =
    !isReactiveRestToday &&
    !isSelectedDayMissedOrRest &&
    profile.hasGymAccess &&
    activeRoutine !== null &&
    (isViewingToday ||
      selectedDay?.sessionType === "strength" ||
      selectedDay?.sessionType === "hybrid");

  const gymSegments = showGymCard && activeRoutine ? buildGymRoutineSegments(activeRoutine) : [];

  const lastGym = profile.lastGymSession;
  const lastActivityTitle = lastGym
    ? lastGym.routineName
    : profile.id === "hybrid_optimal"
      ? "Tren Superior A"
      : (activeRoutine?.name ?? "Sesión registrada");
  const lastActivityMetrics = lastGym
    ? `${formatNumberEs(lastGym.volumeKg)} kg · ${lastGym.durationMin} min · ${lastGym.completedSets}/${lastGym.totalSets} series`
    : profile.id === "hybrid_optimal"
      ? "6.949 kg · 48 min · 16 series"
      : `${activeRoutine?.durationMin ?? 42} min · ${activeRoutine?.totalSets ?? 14} series`;
  const lastActivitySrpe = lastGym ? `sRPE ${lastGym.srpe}` : "sRPE 7";

  return (
    <div className="space-y-3 pb-2">
      {/* Header matching Tab_03_Entrenamiento_Plan.png */}
      <header className="flex items-start justify-between gap-2 pt-0.5">
        <div className="min-w-0">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-text-primary">
            Entrenamiento
          </h1>
          <p className="line-clamp-2 text-[11px] font-medium text-text-muted">
            Objetivo {profile.goalLabel}
            {profile.raceDateLabel ? ` · ${profile.raceDateLabel}` : ""} · {weekRangeLabel}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
          {segment === "plan" && (
            <button
              type="button"
              aria-label="Mis rutinas"
              title="Mis rutinas y catálogo"
              onClick={() => setDetail("routines_catalog", { returnTo: "entreno" })}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-card text-text-primary shadow-[0_2px_8px_rgba(28,28,30,0.06)] transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
            >
              <FolderIcon className="h-[17px] w-[17px]" />
            </button>
          )}
          <button
            type="button"
            aria-label="Configuración de entrenamiento"
            title="Configuración de entrenamiento"
            onClick={() => setOverlay("config_entrenamiento")}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-card text-text-primary shadow-[0_2px_8px_rgba(28,28,30,0.06)] transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            <SettingsSunIcon className="h-[17px] w-[17px]" />
          </button>
        </div>
      </header>

      {/* Segmented control: Plan | Progresión */}
      <div
        role="tablist"
        aria-label="Vista de entrenamiento"
        className="grid grid-cols-2 rounded-full bg-border-hairline/90 p-[3px]"
      >
        {(
          [
            { id: "plan", label: "Plan" },
            { id: "progresion", label: "Progresión" },
          ] as const
        ).map((item) => {
          const active = segment === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSegment(item.id)}
              className={`min-h-11 rounded-full py-1.5 text-[13px] font-semibold transition-all ${
                active
                  ? "bg-surface-card text-text-primary shadow-[0_1px_4px_rgba(28,28,30,0.1)]"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {segment === "progresion" ? (
        <EntrenoProgresionView
          profile={profile}
          onOpenRoutines={() => setDetail("routines_catalog", { returnTo: "entreno" })}
        />
      ) : (
        <>
          {/* 7-day interactive week strip — drag down or press handle to open 30-day view */}
          <PlanWeekBar
            weekRangeLabel={weekRangeLabel}
            cells={weekCells}
            selectedDayKey={resolvedSelectedDayKey}
            isThirtyDayOpen={monthlyPlanOpen}
            onSelectDay={(cell) => setSelectedDayKey(cell.dayKey)}
            onOpenThirtyDayView={() => setMonthlyPlanOpen(true)}
          />

          {/* 4-week block outline card matching Tab_03_Entrenamiento_Plan */}
          <section className="rounded-[22px] bg-surface-card p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-bold text-text-primary">
                Bloque {profile.planBlocks.currentBlock} de {profile.planBlocks.totalBlocks} ·{" "}
                {profile.goalLabel}
              </h2>
              <button
                type="button"
                onClick={() => setMonthlyPlanOpen(true)}
                className="relative inline-flex after:absolute after:-inset-y-3.5 after:inset-x-0 after:content-[''] shrink-0 items-center gap-0.5 text-[12px] font-semibold text-domain-running-ink hover:underline"
              >
                <span>Ver 4 sem</span>
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className={`mt-2.5 grid gap-1.5 ${outlineGridClass}`}>
              {profile.fourWeekOutline.map((week) => {
                const chip = resolveWeekChipData(week);
                const chipToneClass = week.isDetailed
                  ? "border-[1.5px] border-domain-running-ink bg-domain-running/10 text-domain-running-ink"
                  : chip.isTaperWeek
                    ? "border-[1.2px] border-domain-nutrition bg-domain-nutrition/10 text-domain-nutrition-ink"
                    : "bg-surface-canvas text-text-primary hover:bg-border-hairline";
                const subtitleToneClass = week.isDetailed
                  ? "text-domain-running-ink"
                  : chip.isTaperWeek
                    ? "text-domain-nutrition-ink"
                    : "text-text-muted";

                return (
                  <button
                    key={week.weekNumber}
                    type="button"
                    data-week-phase={chip.phase}
                    onClick={() => setMonthlyPlanOpen(true)}
                    className={`rounded-[14px] px-1.5 py-2 text-center transition-colors ${chipToneClass}`}
                  >
                    <p className="text-[11px] font-bold leading-tight">{chip.chipTitle}</p>
                    <p className={`mt-0.5 text-[10px] font-medium ${subtitleToneClass}`}>
                      {chip.phaseLabel}
                    </p>
                  </button>
                );
              })}
            </div>

            <p className="mt-2 text-[10.5px] font-medium text-text-muted">
              {formatBlockCadenceLine(profile.planBlocks)}
            </p>

            {(profile.planFlags?.shortNotice || profile.planFlags?.fewDays) && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {profile.planFlags.shortNotice && (
                  <span className="rounded-full border border-domain-strength/40 bg-domain-strength/10 px-2.5 py-0.5 text-[10px] font-semibold text-domain-strength-ink">
                    Plazo corto · Tope +10 % semanal
                  </span>
                )}
                {profile.planFlags.fewDays && (
                  <span className="rounded-full border border-domain-running-ink/25 bg-domain-running/10 px-2.5 py-0.5 text-[10px] font-semibold text-domain-running-ink">
                    Pocos días · Prioridad a constancia
                  </span>
                )}
              </div>
            )}
          </section>

          {/* Sesiones de hoy / selected day preview */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[13.5px] font-semibold text-text-secondary">
                {isViewingToday ? "Sesiones de hoy" : `Sesión del ${selectedDay?.dateLabel ?? ""}`}
              </h2>
              {!isViewingToday && (
                <button
                  type="button"
                  onClick={() => setSelectedDayKey(null)}
                  className="text-[11.5px] font-semibold text-domain-running-ink hover:underline"
                >
                  Volver a hoy
                </button>
              )}
            </div>

            {/* Running / Day primary session card -> opens Detail_Entreno_Running_Previo */}
            {selectedDay &&
              (canOpenRunningPreview && runPrescription ? (
                <button
                  type="button"
                  data-testid="entreno-running-today-card"
                  onClick={() =>
                    setDetail("running_pre_session", {
                      returnTo: "entreno",
                      runningPreviewId: isViewingToday ? null : `day:${selectedDay.dayKey}`,
                    })
                  }
                  className="w-full space-y-2.5 rounded-[22px] bg-surface-card p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-domain-running-ink">
                      <RunnerIcon className="h-4 w-4" />
                      <span className="text-[13px] font-bold">
                        Running · {isViewingToday ? "Hoy" : selectedDay.dateLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {hasSafetyVeto && (
                        <span className="rounded-full bg-macro-protein/10 px-2.5 py-0.5 text-[10.5px] font-bold text-macro-protein">
                          Ajustado por seguridad
                        </span>
                      )}
                      {!hasSafetyVeto && selectedDay.reallocatedFrom && (
                        <span className="rounded-full bg-domain-nutrition/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-nutrition-ink">
                          Reubicada
                        </span>
                      )}
                      {!hasSafetyVeto && selectedDay.status === "completed" && (
                        <span className="rounded-full bg-domain-nutrition/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-nutrition-ink">
                          Completada
                        </span>
                      )}
                      <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
                    </div>
                  </div>

                  <div>
                    <h3 className="text-[18px] font-extrabold leading-snug tracking-tight text-text-primary">
                      {selectedDay.title}
                    </h3>
                    {hasSafetyVeto ? (
                      <p className="mt-0.5 text-[11.5px] font-medium text-text-secondary">
                        Plan guardado sin cambios: {storedPlanTitle}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-[11.5px] font-medium text-text-secondary">
                        {selectedDay.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <WorkoutStructureBar
                      segments={runPrescription.segments}
                      ariaLabel={`Estructura de ${runPrescription.title}: ${runPrescription.breakdownSummary}`}
                      testId="entreno-running-structure-bar"
                    />
                    <p
                      data-testid="entreno-running-breakdown"
                      className="tabular-nums text-[11px] font-semibold text-text-secondary"
                    >
                      {runPrescription.breakdownSummary}
                    </p>
                  </div>

                  <p className="text-[10.5px] text-text-muted">{runPrescription.aiLine}</p>
                  <p className="tabular-nums text-[12px] font-medium text-text-primary">
                    {runPrescription.metricsLine}
                  </p>
                </button>
              ) : (
                <section className="space-y-2 rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-domain-running-ink">
                      {selectedDay.sessionType === "strength" && !isSelectedDayMissedOrRest ? (
                        <DumbbellIcon className="h-4 w-4 text-domain-strength" />
                      ) : (
                        <RunnerIcon className="h-4 w-4" />
                      )}
                      <span
                        className={`text-[13px] font-bold ${
                          isReactiveRestToday
                            ? "text-domain-nutrition-ink"
                            : selectedDay.sessionType === "strength" && !isSelectedDayMissedOrRest
                              ? "text-domain-strength-ink"
                              : "text-domain-running-ink"
                        }`}
                      >
                        {isReactiveRestToday
                          ? "Descanso · Hoy"
                          : isSelectedDayMissedOrRest
                            ? `Descanso · ${selectedDay.dateLabel}`
                            : `Fuerza · ${isViewingToday ? "Hoy" : selectedDay.dateLabel}`}
                      </span>
                    </div>
                    {!isReactiveRestToday &&
                      !isSelectedDayMissedOrRest &&
                      selectedDay.status === "completed" && (
                        <span className="rounded-full bg-domain-nutrition/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-nutrition-ink">
                          Completada
                        </span>
                      )}
                  </div>
                  <h3 className="text-[17px] font-bold leading-snug text-text-primary">
                    {isReactiveRestToday
                      ? REACTIVE_REST_TITLE
                      : selectedDay.status === "missed"
                        ? "Descanso"
                        : selectedDay.title}
                  </h3>
                  <p className="text-[11.5px] text-text-secondary">
                    {isReactiveRestToday
                      ? "Descanso reactivo · Sin sesiones planificadas hoy"
                      : selectedDay.status === "missed"
                        ? "Sin sesión registrada · Día libre en la vista del plan"
                        : selectedDay.subtitle}
                  </p>
                </section>
              ))}

            {/* Gym card (Gimnasio · Rutina recomendada) with Frontal + Posterior SVG MuscleMap */}
            {showGymCard && activeRoutine && (
              <section className="space-y-3 rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-domain-strength-ink">
                    <DumbbellIcon className="h-4 w-4 text-domain-strength" />
                    <span className="text-[13px] font-bold">Gimnasio · Rutina recomendada</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums text-[12px] font-medium text-text-muted">
                      {activeRoutine.durationMin} min
                    </span>
                    <button
                      type="button"
                      aria-label="Opciones de rutina"
                      onClick={() => setDetail("routines_catalog", { returnTo: "entreno" })}
                      className="relative flex h-6 w-6 items-center justify-center rounded-full bg-surface-canvas text-text-secondary after:absolute after:-inset-3 after:content-[''] hover:bg-border-hairline"
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 12 12"
                        fill="none"
                        aria-hidden="true"
                      >
                        <circle cx="2.5" cy="6" r="1.1" fill="currentColor" />
                        <circle cx="6" cy="6" r="1.1" fill="currentColor" />
                        <circle cx="9.5" cy="6" r="1.1" fill="currentColor" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[19px] font-extrabold tracking-tight text-text-primary">
                    {activeRoutine.name}
                  </h3>
                  {activeRoutine.isCustom && (
                    <span className="rounded-full bg-domain-strength/10 px-2 py-0.5 text-[10px] font-semibold text-domain-strength-ink">
                      Rutina propia
                    </span>
                  )}
                </div>

                {/* Proportional gym workout structure bar */}
                {gymSegments.length > 0 && (
                  <div className="space-y-1">
                    <WorkoutStructureBar
                      segments={gymSegments}
                      ariaLabel={`Estructura de fuerza para ${activeRoutine.name}: activación, ${activeRoutine.exercises.length} ejercicios y movilidad final`}
                      testId="entreno-gym-structure-bar"
                    />
                    <p className="tabular-nums text-[10.5px] font-medium text-text-muted">
                      Activación Z1 · {activeRoutine.exercises.length} ejercicios (
                      {activeRoutine.totalSets} series) · Movilidad final Z1
                    </p>
                  </div>
                )}

                {/* Penpot Frontal + Posterior SVG Muscle Map */}
                <div className="py-0.5" data-testid="entreno-gym-muscle-map">
                  <MuscleMapSvg muscleGroups={activeRoutine.muscleGroups} />
                </div>

                {/* Exercise preview list */}
                <ul className="divide-y divide-border-hairline border-t border-border-hairline">
                  {activeRoutine.exercises.slice(0, 3).map((exercise) => (
                    <li
                      key={exercise.id}
                      className="flex items-center justify-between gap-2 py-2 text-[12.5px]"
                    >
                      <span className="truncate font-semibold text-text-primary">
                        {exercise.name}
                      </span>
                      <span className="tabular-nums shrink-0 font-bold text-domain-strength-ink">
                        {exercise.sets}×{exercise.reps} ·{" "}
                        {getPreviewWeightLabel(exercise.equipment)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setDetail("live_gym", { returnTo: "entreno" })}
                    className="w-full rounded-[14px] bg-domain-running-ink py-3 text-[14px] font-bold text-surface-card shadow-[0_2px_8px_rgba(0,102,219,0.22)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
                  >
                    Empezar entrenamiento
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoutinePickerOpen(true)}
                    className="min-h-11 w-full rounded-[14px] bg-surface-canvas py-2.5 text-[13.5px] font-semibold text-domain-running-ink transition-colors hover:bg-border-hairline"
                  >
                    Elegir otra rutina
                  </button>
                </div>
              </section>
            )}
          </div>

          {/* Última actividad card matching Tab_03_Entrenamiento_Plan.png */}
          <section className="space-y-2.5 rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-domain-strength-ink">
                <DumbbellIcon className="h-3.5 w-3.5 text-domain-strength" />
                <h2 className="text-[13px] font-bold">Última actividad</h2>
              </div>
              <button
                type="button"
                onClick={() => setDetail("activity_history", { returnTo: "entreno" })}
                className="relative inline-flex after:absolute after:-inset-y-3.5 after:inset-x-0 after:content-[''] items-center gap-0.5 text-[12px] font-semibold text-domain-running-ink hover:underline"
              >
                <span>Ver historial</span>
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setDetail("post_gym_summary", {
                  returnTo: "entreno",
                  gymHistoryId: lastGym ? "latest_live" : "hist-gym-upper-a",
                })
              }
              className="flex w-full items-center justify-between gap-3 rounded-[14px] text-left transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-domain-running-ink"
            >
              <div className="flex min-w-0 items-center gap-3">
                <MiniMuscleThumb focus="upper" />
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-bold text-text-primary">
                    {lastActivityTitle}
                  </p>
                  <p className="truncate text-[11.5px] font-medium text-text-muted">
                    {profile.lastActivityLabel}
                  </p>
                  <p className="tabular-nums mt-0.5 text-[12px] font-semibold text-text-primary">
                    {lastActivityMetrics}
                  </p>
                </div>
              </div>

              <span className="tabular-nums shrink-0 rounded-full bg-domain-strength/10 px-2.5 py-1 text-[11px] font-bold text-domain-strength-ink">
                {lastActivitySrpe}
              </span>
            </button>
          </section>

          {/* Mis rutinas y catálogo row */}
          <button
            type="button"
            onClick={() => setDetail("routines_catalog", { returnTo: "entreno" })}
            className="flex w-full items-center justify-between rounded-[22px] bg-surface-card px-4 py-3.5 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-colors hover:bg-surface-subtle"
          >
            <div className="flex items-center gap-2.5">
              <FolderIcon className="h-[18px] w-[18px] text-domain-running-ink" />
              <span className="text-[14px] font-bold text-text-primary">
                Mis rutinas y catálogo
              </span>
            </div>
            <ChevronRightIcon className="h-4 w-4 text-text-tertiary" />
          </button>
        </>
      )}

      {/* Tab_03d Monthly 30-day & 4-Week Plan Modal */}
      {monthlyPlanOpen && (
        <MonthlyPlanSheet
          profile={profile}
          activeRoutine={activeRoutine}
          onClose={() => setMonthlyPlanOpen(false)}
          onOpenRunningPreview={() => {
            setMonthlyPlanOpen(false);
            setDetail("running_pre_session", { returnTo: "entreno", runningPreviewId: null });
          }}
          onOpenLiveGym={() => {
            setMonthlyPlanOpen(false);
            setDetail("live_gym", { returnTo: "entreno" });
          }}
          weeklyHistory={state.dashboard?.weeklyHistory.value}
          onAdvanceWeek={advanceWeeklyPlan}
          advanceStatus={state.weeklyAdvanceStatus ?? "idle"}
          advanceError={state.weeklyAdvanceError ?? null}
        />
      )}

      {/* Routine Picker Bottom Sheet */}
      {routinePickerOpen && profile.savedRoutines.length > 0 && (
        <RoutinePickerSheet
          routines={profile.savedRoutines}
          activeRoutineId={activeRoutine?.id ?? null}
          onSelect={selectRoutine}
          onClose={() => setRoutinePickerOpen(false)}
        />
      )}
    </div>
  );
}
