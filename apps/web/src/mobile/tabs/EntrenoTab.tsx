import { useState } from "react";
import { MuscleMapSvg } from "../briefing/briefingIcons";
import { formatBlockCadenceLine, REACTIVE_REST_TITLE, resolveWeekChipData } from "../data";
import { useMockStore } from "../MockStoreContext";
import {
  CANONICAL_WEEK_RANGE,
  type DayPlanItem,
  type EquipmentTag,
  type WeekdayKey,
} from "../types";
import { EntrenoProgresionView } from "./EntrenoProgresionView";
import { MonthlyPlanSheet } from "./MonthlyPlanSheet";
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

type EntrenoSegment = "plan" | "progresion";

function getDayDots(day: DayPlanItem): { run: boolean; strength: boolean; alert: boolean } {
  if (day.status === "missed") {
    return { run: false, strength: false, alert: true };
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

function getRunZoneSummary(day: DayPlanItem, hasSafetyVeto: boolean) {
  if (hasSafetyVeto) {
    return {
      zoneBarLabel: "20 min · Aeróbico suave Z2",
      metricsLine: `${day.durationMin} min · 5,2 km · Carga +48 · Límite Z2`,
      aiLine: "Ajuste con IA · Orientación deportiva, no consejo médico.",
    };
  }
  const runMins = day.sessionType === "hybrid" ? 40 : day.durationMin;
  const estKm = (runMins * 0.18 || 5.5).toFixed(1).replace(".", ",");
  const estLoad = Math.max(30, Math.round(runMins * 1.45));
  return {
    zoneBarLabel: `${Math.max(15, runMins - 10)} min · Aeróbico suave Z2`,
    metricsLine: `${runMins} min · ${estKm} km · Carga +${estLoad} · Zona aeróbica`,
    aiLine: "Ajuste con IA · Orientación deportiva, no consejo médico.",
  };
}

export function EntrenoTab() {
  const { state, selectRoutine, setOverlay, setDetail, advanceWeeklyPlan } = useMockStore();
  const { profile, isRestMode } = state;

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
            <p className="text-[11px] font-medium text-[#6C6C72]">{CANONICAL_WEEK_RANGE}</p>
          </div>
        </header>
        <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <h2 className="text-[15px] font-bold text-text-primary">
            Plan pendiente de alta inicial
          </h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-[#5A5A60]">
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

  const todayDay =
    profile.week1Days.find((day) => day.status === "today" || day.status === "reallocated") ??
    profile.week1Days[4] ??
    profile.week1Days[0];
  const todayDayKey: WeekdayKey = todayDay?.dayKey ?? "V";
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
  const runSummary = selectedDay ? getRunZoneSummary(selectedDay, hasSafetyVeto) : null;

  const isReactiveRestToday = isRestMode && isViewingToday;

  const showGymCard =
    !isReactiveRestToday &&
    profile.hasGymAccess &&
    activeRoutine !== null &&
    (isViewingToday ||
      selectedDay?.sessionType === "strength" ||
      selectedDay?.sessionType === "hybrid");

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

  const canOpenRunningPreview =
    !isReactiveRestToday &&
    selectedDay !== undefined &&
    selectedDay.sessionType !== "rest" &&
    selectedDay.sessionType !== "strength";

  return (
    <div className="space-y-3 pb-2">
      {/* Header matching Tab_03_Entrenamiento_Plan.png */}
      <header className="flex items-start justify-between gap-2 pt-0.5">
        <div className="min-w-0">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-text-primary">
            Entrenamiento
          </h1>
          <p className="truncate text-[11px] font-medium text-[#6C6C72]">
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
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1C1C1E] shadow-[0_2px_8px_rgba(28,28,30,0.06)] transition-colors hover:bg-[#F7F7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
            >
              <FolderIcon className="h-[17px] w-[17px]" />
            </button>
          )}
          <button
            type="button"
            aria-label="Configuración de entrenamiento"
            title="Configuración de entrenamiento"
            onClick={() => setOverlay("config_entrenamiento")}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1C1C1E] shadow-[0_2px_8px_rgba(28,28,30,0.06)] transition-colors hover:bg-[#F7F7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            <SettingsSunIcon className="h-[17px] w-[17px]" />
          </button>
        </div>
      </header>

      {/* Segmented control: Plan | Progresión */}
      <div
        role="tablist"
        aria-label="Vista de entrenamiento"
        className="grid grid-cols-2 rounded-full bg-[#E5E5EA]/90 p-[3px]"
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
              className={`rounded-full py-1.5 text-[13px] font-semibold transition-all ${
                active
                  ? "bg-white text-text-primary shadow-[0_1px_4px_rgba(28,28,30,0.1)]"
                  : "text-[#5A5A60] hover:text-text-primary"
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
          {/* 7-day interactive week strip */}
          <section
            aria-label={`Semana actual ${weekRangeLabel}`}
            className="rounded-[24px] bg-white px-2.5 py-3 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
          >
            <div className="grid grid-cols-7 gap-1">
              {profile.week1Days.map((day) => {
                const isSelected = day.dayKey === selectedDay?.dayKey;
                const isCanonicalToday = day.dayKey === todayDayKey;
                const dots = getDayDots(day);
                return (
                  <button
                    key={day.dayKey}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`${day.dateLabel}, ${day.title}`}
                    onClick={() => setSelectedDayKey(day.dayKey)}
                    className="flex flex-col items-center gap-1 rounded-[14px] py-1 transition-colors hover:bg-[#F2F2F7]/70 focus-visible:outline-2 focus-visible:outline-domain-running-ink"
                  >
                    <span
                      className={`text-[10.5px] font-semibold ${
                        isSelected ? "text-text-primary" : "text-[#6C6C72]"
                      }`}
                    >
                      {day.dayKey}
                    </span>
                    <span
                      className={`tabular-nums flex h-8 w-8 items-center justify-center rounded-full text-[14px] font-bold ${
                        isSelected
                          ? "bg-[#1C1C1E] text-white"
                          : isCanonicalToday
                            ? "border border-[#005EC4] text-[#005EC4]"
                            : "text-text-primary"
                      }`}
                    >
                      {day.dayNumber}
                    </span>
                    <span className="flex h-2 items-center justify-center gap-1">
                      {dots.run && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[#007AFF]"
                          aria-hidden="true"
                        />
                      )}
                      {dots.strength && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[#E06500]"
                          aria-hidden="true"
                        />
                      )}
                      {dots.alert && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[#E0244D]"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mx-auto mt-1.5 h-1 w-8 rounded-full bg-[#D1D1D6]" aria-hidden="true" />
          </section>

          {/* 4-week block outline card matching Tab_03_Entrenamiento_Plan */}
          <section className="rounded-[24px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-bold text-text-primary">
                Bloque {profile.planBlocks.currentBlock} de {profile.planBlocks.totalBlocks} ·{" "}
                {profile.goalLabel}
              </h2>
              <button
                type="button"
                onClick={() => setMonthlyPlanOpen(true)}
                className="inline-flex shrink-0 items-center gap-0.5 text-[12px] font-semibold text-[#005EC4] hover:underline"
              >
                <span>Ver 4 sem</span>
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className={`mt-2.5 grid gap-1.5 ${outlineGridClass}`}>
              {profile.fourWeekOutline.map((week) => {
                const chip = resolveWeekChipData(week);
                const chipToneClass = week.isDetailed
                  ? "border-[1.5px] border-[#0066DB] bg-[#EAF3FF] text-[#005EC4]"
                  : chip.isTaperWeek
                    ? "border-[1.2px] border-[#24A148] bg-[#E9F8EE] text-[#157A34]"
                    : "bg-[#F2F2F7] text-text-primary hover:bg-[#E5E5EA]";
                const subtitleToneClass = week.isDetailed
                  ? "text-[#005EC4]"
                  : chip.isTaperWeek
                    ? "text-[#157A34]"
                    : "text-[#6C6C72]";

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

            <p className="mt-2 text-[10.5px] font-medium text-[#6C6C72]">
              {formatBlockCadenceLine(profile.planBlocks)}
            </p>

            {(profile.planFlags?.shortNotice || profile.planFlags?.fewDays) && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {profile.planFlags.shortNotice && (
                  <span className="rounded-full border border-domain-strength/40 bg-[#FFF8EB] px-2.5 py-0.5 text-[10px] font-semibold text-domain-strength-ink">
                    Plazo corto · Tope +10 % semanal
                  </span>
                )}
                {profile.planFlags.fewDays && (
                  <span className="rounded-full border border-domain-running-ink/25 bg-[#EAF3FF] px-2.5 py-0.5 text-[10px] font-semibold text-domain-running-ink">
                    Pocos días · Prioridad a constancia
                  </span>
                )}
              </div>
            )}
          </section>

          {/* Sesiones de hoy / selected day preview */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[13.5px] font-semibold text-[#5A5A60]">
                {isViewingToday ? "Sesiones de hoy" : `Sesión del ${selectedDay?.dateLabel ?? ""}`}
              </h2>
              {!isViewingToday && (
                <button
                  type="button"
                  onClick={() => setSelectedDayKey(null)}
                  className="text-[11.5px] font-semibold text-[#005EC4] hover:underline"
                >
                  Volver a hoy
                </button>
              )}
            </div>

            {/* Running / Day primary session card -> opens Detail_Entreno_Running_Previo */}
            {selectedDay &&
              (canOpenRunningPreview ? (
                <button
                  type="button"
                  data-testid="entreno-running-today-card"
                  onClick={() =>
                    setDetail("running_pre_session", {
                      returnTo: "entreno",
                      runningPreviewId: null,
                    })
                  }
                  className="w-full space-y-2.5 rounded-[24px] bg-white p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[#005EC4]">
                      <RunnerIcon className="h-4 w-4" />
                      <span className="text-[13px] font-bold">
                        Running · {isViewingToday ? "Hoy" : selectedDay.dateLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {hasSafetyVeto && (
                        <span className="rounded-full bg-[#FDECEC] px-2.5 py-0.5 text-[10.5px] font-bold text-[#C41E16]">
                          Ajustado por seguridad
                        </span>
                      )}
                      {!hasSafetyVeto && selectedDay.reallocatedFrom && (
                        <span className="rounded-full bg-[#E9F8EE] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#157A34]">
                          Reubicada
                        </span>
                      )}
                      {!hasSafetyVeto && selectedDay.status === "completed" && (
                        <span className="rounded-full bg-[#E9F8EE] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#157A34]">
                          Completada
                        </span>
                      )}
                      <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
                    </div>
                  </div>

                  <div>
                    <h3 className="text-[18px] font-extrabold leading-snug tracking-tight text-text-primary">
                      {selectedDay.title}
                    </h3>
                    {hasSafetyVeto ? (
                      <p className="mt-0.5 text-[11.5px] font-medium text-[#5A5A60]">
                        Plan guardado sin cambios: {storedPlanTitle}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-[11.5px] font-medium text-[#5A5A60]">
                        {selectedDay.subtitle}
                      </p>
                    )}
                  </div>

                  {runSummary && (
                    <>
                      <div
                        className="flex items-center gap-1 rounded-[12px] bg-[#F2F2F7] p-1.5"
                        role="img"
                        aria-label={`Bloques de intensidad: ${runSummary.zoneBarLabel}`}
                      >
                        <span className="h-6 w-10 shrink-0 rounded-[8px] bg-[#C4C4CA]" />
                        <span className="flex h-6 flex-1 items-center justify-center rounded-[8px] bg-[#007AFF] px-2 text-[10.5px] font-bold text-white">
                          {runSummary.zoneBarLabel}
                        </span>
                        <span className="h-6 w-9 shrink-0 rounded-[8px] bg-[#C4C4CA]" />
                      </div>

                      <p className="text-[10.5px] text-[#6C6C72]">{runSummary.aiLine}</p>
                      <p className="tabular-nums text-[12px] font-medium text-text-primary">
                        {runSummary.metricsLine}
                      </p>
                    </>
                  )}
                </button>
              ) : (
                <section className="space-y-2 rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[#005EC4]">
                      {selectedDay.sessionType === "strength" ? (
                        <DumbbellIcon className="h-4 w-4 text-[#E06500]" />
                      ) : (
                        <RunnerIcon className="h-4 w-4" />
                      )}
                      <span
                        className={`text-[13px] font-bold ${
                          isReactiveRestToday
                            ? "text-[#157A34]"
                            : selectedDay.sessionType === "strength"
                              ? "text-[#B54708]"
                              : "text-[#005EC4]"
                        }`}
                      >
                        {isReactiveRestToday
                          ? "Descanso · Hoy"
                          : selectedDay.sessionType === "rest"
                            ? `Descanso · ${selectedDay.dateLabel}`
                            : `Fuerza · ${isViewingToday ? "Hoy" : selectedDay.dateLabel}`}
                      </span>
                    </div>
                    {!isReactiveRestToday && selectedDay.status === "completed" && (
                      <span className="rounded-full bg-[#E9F8EE] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#157A34]">
                        Completada
                      </span>
                    )}
                  </div>
                  <h3 className="text-[17px] font-bold leading-snug text-text-primary">
                    {isReactiveRestToday ? REACTIVE_REST_TITLE : selectedDay.title}
                  </h3>
                  <p className="text-[11.5px] text-[#5A5A60]">
                    {isReactiveRestToday
                      ? "Descanso reactivo · Sin sesiones planificadas hoy"
                      : selectedDay.subtitle}
                  </p>
                </section>
              ))}

            {/* Gym card (Gimnasio · Rutina recomendada) with Frontal + Posterior SVG MuscleMap */}
            {showGymCard && activeRoutine && (
              <section className="space-y-3 rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[#B54708]">
                    <DumbbellIcon className="h-4 w-4 text-[#E06500]" />
                    <span className="text-[13px] font-bold">Gimnasio · Rutina recomendada</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums text-[12px] font-medium text-[#6C6C72]">
                      {activeRoutine.durationMin} min
                    </span>
                    <button
                      type="button"
                      aria-label="Opciones de rutina"
                      onClick={() => setDetail("routines_catalog", { returnTo: "entreno" })}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F2F2F7] text-[#5A5A60] hover:bg-[#E5E5EA]"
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
                    <span className="rounded-full bg-[#FFF2E6] px-2 py-0.5 text-[10px] font-semibold text-[#B54708]">
                      Rutina propia
                    </span>
                  )}
                </div>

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
                      <span className="tabular-nums shrink-0 font-bold text-[#C45500]">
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
                    className="w-full rounded-[16px] bg-[#0066DB] py-3 text-[14px] font-bold text-white shadow-[0_2px_8px_rgba(0,102,219,0.22)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
                  >
                    Empezar entrenamiento
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoutinePickerOpen(true)}
                    className="w-full rounded-[16px] bg-[#F2F2F7] py-2.5 text-[13.5px] font-semibold text-[#005EC4] transition-colors hover:bg-[#E5E5EA]"
                  >
                    Elegir otra rutina
                  </button>
                </div>
              </section>
            )}
          </div>

          {/* Última actividad card matching Tab_03_Entrenamiento_Plan.png */}
          <section className="space-y-2.5 rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#B54708]">
                <DumbbellIcon className="h-3.5 w-3.5 text-[#E06500]" />
                <h2 className="text-[13px] font-bold">Última actividad</h2>
              </div>
              <button
                type="button"
                onClick={() => setDetail("activity_history", { returnTo: "entreno" })}
                className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-[#005EC4] hover:underline"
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
                  <p className="truncate text-[11.5px] font-medium text-[#6C6C72]">
                    {profile.lastActivityLabel}
                  </p>
                  <p className="tabular-nums mt-0.5 text-[12px] font-semibold text-text-primary">
                    {lastActivityMetrics}
                  </p>
                </div>
              </div>

              <span className="tabular-nums shrink-0 rounded-full bg-[#FFF2E6] px-2.5 py-1 text-[11px] font-bold text-[#B54708]">
                {lastActivitySrpe}
              </span>
            </button>
          </section>

          {/* Mis rutinas y catálogo row */}
          <button
            type="button"
            onClick={() => setDetail("routines_catalog", { returnTo: "entreno" })}
            className="flex w-full items-center justify-between rounded-[20px] bg-white px-4 py-3.5 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-colors hover:bg-[#F7F7FA]"
          >
            <div className="flex items-center gap-2.5">
              <FolderIcon className="h-[18px] w-[18px] text-[#005EC4]" />
              <span className="text-[14px] font-bold text-text-primary">
                Mis rutinas y catálogo
              </span>
            </div>
            <ChevronRightIcon className="h-4 w-4 text-[#8E8E93]" />
          </button>
        </>
      )}

      {/* Tab_03d Monthly 4-Week Plan Modal */}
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
