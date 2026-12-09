import { useState } from "react";
import { MUSCLE_GROUP_LABELS } from "../briefing/briefingModel";
import { useMockStore } from "../MockStoreContext";
import {
  CANONICAL_WEEK_RANGE,
  type DayPlanItem,
  MOBILE_AI_NOTICE,
  type WeekdayKey,
} from "../types";
import { LiveGymView } from "./LiveGymView";
import { MonthlyPlanSheet } from "./MonthlyPlanSheet";
import { RoutinePickerSheet } from "./RoutinePickerSheet";
import { ChevronRightIcon, DumbbellIcon, formatNumberEs, RunnerIcon } from "./tabShared";

type EntrenoSegment = "plan" | "progresion";

const FOUR_WEEK_CHIP_LABELS: ReadonlyArray<{ title: string; subtitle: string }> = [
  { title: "S1 · 7 d", subtitle: "Detallada" },
  { title: "Sem 2", subtitle: "Carga" },
  { title: "Sem 3", subtitle: "Umbral" },
  { title: "Sem 4", subtitle: "Descarga" },
];

const WEEKLY_RUNNING_KM = [
  { label: "Sem −3", km: 24.5 },
  { label: "Sem −2", km: 28.0 },
  { label: "Sem −1", km: 31.2 },
  { label: "Actual", km: 34.0, isCurrent: true },
] as const;

const PROGRESSION_PRS = [
  { label: "Press de banca con barra", value: "82,5 kg × 8", date: "Mar 1 dic" },
  { label: "Remo con mancuerna", value: "32 kg × 10", date: "Mar 1 dic" },
  { label: "5K estimado en umbral", value: "21:45", date: "Jue 3 dic" },
] as const;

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

function getRunZoneSummary(day: DayPlanItem, hasSafetyVeto: boolean) {
  if (hasSafetyVeto) {
    return {
      zoneBarLabel: "20 min · Aeróbico suave Z2",
      metricsLine: `${day.durationMin} min · 5,2 km · Carga +48 · Límite Z2`,
    };
  }
  const estKm = (day.durationMin * 0.18 || 5.5).toFixed(1).replace(".", ",");
  const estLoad = Math.max(30, Math.round(day.durationMin * 1.35));
  return {
    zoneBarLabel: `${Math.max(15, day.durationMin - 10)} min · Bloque principal Z2`,
    metricsLine: `${day.durationMin} min · ${estKm} km · Carga +${estLoad} · Zona aeróbica`,
  };
}

function ProgresionSubView({ goalLabel }: { goalLabel: string }) {
  const maxKm = 38;

  return (
    <div className="space-y-3">
      {/* Weekly running volume bars */}
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-domain-running-ink">
            <RunnerIcon className="h-4 w-4" />
            <h2 className="text-[14px] font-bold text-text-primary">Volumen semanal de carrera</h2>
          </div>
          <span className="rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-running-ink">
            Objetivo {goalLabel}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-4 items-end gap-3 h-[118px] pt-2">
          {WEEKLY_RUNNING_KM.map((item) => {
            const heightPct = Math.round((item.km / maxKm) * 100);
            const isCurrent = "isCurrent" in item && item.isCurrent;
            return (
              <div
                key={item.label}
                className="flex h-full flex-col items-center justify-end gap-1.5"
              >
                <span
                  className={`tabular-nums text-[11px] font-bold ${
                    isCurrent ? "text-domain-running-ink" : "text-text-secondary"
                  }`}
                >
                  {item.km.toFixed(1).replace(".", ",")} km
                </span>
                <div className="flex w-full flex-1 items-end justify-center">
                  <div
                    className={`w-9 rounded-t-[10px] ${
                      isCurrent ? "bg-domain-running" : "bg-[#CFE2FF]"
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span
                  className={`text-[10.5px] font-semibold ${
                    isCurrent ? "text-text-primary" : "text-text-muted"
                  }`}
                >
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Strength volume summary */}
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-domain-strength">
            <DumbbellIcon className="h-4 w-4" />
            <h2 className="text-[14px] font-bold text-text-primary">Volumen de fuerza</h2>
          </div>
          <span className="rounded-full bg-[#E9F8EE] px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-nutrition-ink">
            +4,2 % vs sem. anterior
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <p className="text-[10.5px] font-medium text-text-secondary">Tonelaje</p>
            <p className="tabular-nums mt-0.5 text-[15px] font-bold text-text-primary">6.949 kg</p>
          </div>
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <p className="text-[10.5px] font-medium text-text-secondary">Series/sem</p>
            <p className="tabular-nums mt-0.5 text-[15px] font-bold text-text-primary">31</p>
          </div>
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <p className="text-[10.5px] font-medium text-text-secondary">sRPE medio</p>
            <p className="tabular-nums mt-0.5 text-[15px] font-bold text-domain-strength-ink">
              7,0
            </p>
          </div>
        </div>
      </section>

      {/* PR badges */}
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-2.5">
        <h2 className="text-[14px] font-bold text-text-primary">Récords recientes (PR)</h2>
        {PROGRESSION_PRS.map((pr) => (
          <div
            key={pr.label}
            className="flex items-center justify-between gap-2 rounded-[14px] bg-surface-subtle/75 px-3 py-2"
          >
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-semibold text-text-primary">{pr.label}</p>
              <p className="text-[10.5px] text-text-muted">{pr.date}</p>
            </div>
            <span className="tabular-nums shrink-0 rounded-full bg-[#FFF2E6] px-2.5 py-0.5 text-[11.5px] font-bold text-domain-strength-ink">
              {pr.value}
            </span>
          </div>
        ))}
        <p className="border-t border-border-hairline pt-2 text-[10px] text-text-muted">
          {MOBILE_AI_NOTICE}
        </p>
      </section>
    </div>
  );
}

export function EntrenoTab() {
  const { state, selectRoutine, setOverlay, logGymSession } = useMockStore();
  const { profile } = state;

  const [segment, setSegment] = useState<EntrenoSegment>("plan");
  const [selectedDayKey, setSelectedDayKey] = useState<WeekdayKey>("V");
  const [monthlyPlanOpen, setMonthlyPlanOpen] = useState(false);
  const [routinePickerOpen, setRoutinePickerOpen] = useState(false);
  const [liveGymOpen, setLiveGymOpen] = useState(false);

  if (profile.isColdStart && !profile.onboardingCompleted) {
    return (
      <div className="space-y-3">
        <header className="flex items-start justify-between gap-2 pt-1">
          <div>
            <h1 className="text-[26px] font-bold leading-tight tracking-tight text-text-primary">
              Entrenamiento
            </h1>
            <p className="text-[11.5px] font-medium text-text-muted">{CANONICAL_WEEK_RANGE}</p>
          </div>
        </header>
        <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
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

  if (liveGymOpen && activeRoutine) {
    return (
      <LiveGymView
        routine={activeRoutine}
        savedRoutines={profile.savedRoutines}
        onSelectRoutine={selectRoutine}
        onBack={() => setLiveGymOpen(false)}
        onFinish={(payload) => {
          logGymSession(payload);
          setLiveGymOpen(false);
        }}
      />
    );
  }

  const selectedDay =
    profile.week1Days.find((day) => day.dayKey === selectedDayKey) ?? profile.week1Days[4];
  const isViewingToday = selectedDay?.dayKey === "V";
  const hasSafetyVeto = Boolean(
    selectedDay?.adjustedBySafety || (isViewingToday && profile.briefing.hasSafetyVeto),
  );
  const storedPlanTitle = selectedDay?.storedPlanTitle ?? profile.briefing.storedPlanTitle;
  const runSummary = selectedDay ? getRunZoneSummary(selectedDay, hasSafetyVeto) : null;

  const showGymCard =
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

  return (
    <div className="space-y-3">
      {/* Header */}
      <header className="flex items-start justify-between gap-2 pt-1">
        <div className="min-w-0">
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-text-primary">
            Entrenamiento
          </h1>
          <p className="truncate text-[11px] font-medium text-text-muted">
            Objetivo {profile.goalLabel}
            {profile.raceDateLabel ? ` · ${profile.raceDateLabel}` : ""} · {CANONICAL_WEEK_RANGE}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
          {profile.hasGymAccess && profile.savedRoutines.length > 0 && (
            <button
              type="button"
              aria-label="Mis rutinas"
              title="Mis rutinas"
              onClick={() => setRoutinePickerOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border-hairline bg-surface-card text-text-primary shadow-[0_1px_4px_rgba(28,28,30,0.06)] hover:bg-surface-subtle"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M3.5 7.5C3.5 6.4 4.4 5.5 5.5 5.5H9.6L11.4 7.5H18.5C19.6 7.5 20.5 8.4 20.5 9.5V17.5C20.5 18.6 19.6 19.5 18.5 19.5H5.5C4.4 19.5 3.5 18.6 3.5 17.5V7.5Z"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}
          <button
            type="button"
            aria-label="Configuración de entrenamiento"
            title="Configuración de entrenamiento"
            onClick={() => setOverlay("config_entrenamiento")}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border-hairline bg-surface-card text-text-primary shadow-[0_1px_4px_rgba(28,28,30,0.06)] hover:bg-surface-subtle"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.9" />
              <path
                d="M12 4.5V6.5M12 17.5V19.5M4.5 12H6.5M17.5 12H19.5M6.7 6.7L8.1 8.1M15.9 15.9L17.3 17.3M17.3 6.7L15.9 8.1M8.1 15.9L6.7 17.3"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </header>

      {/* Segmented control: Plan | Progresión */}
      <div
        role="tablist"
        aria-label="Vista de entrenamiento"
        className="grid grid-cols-2 rounded-full bg-[#E5E5EA]/90 p-1"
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
              className={`rounded-full py-1.5 text-[12.5px] font-semibold transition-all ${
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
        <ProgresionSubView goalLabel={profile.goalLabel} />
      ) : (
        <>
          {/* 7-day interactive week strip */}
          <section
            aria-label="Semana actual 30 nov – 6 dic"
            className="rounded-[22px] border border-border-hairline bg-surface-card px-2.5 py-3"
          >
            <div className="grid grid-cols-7 gap-1">
              {profile.week1Days.map((day) => {
                const isSelected = day.dayKey === selectedDayKey;
                const isCanonicalToday = day.dayKey === "V";
                const dots = getDayDots(day);
                return (
                  <button
                    key={day.dayKey}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`${day.dateLabel}, ${day.title}`}
                    onClick={() => setSelectedDayKey(day.dayKey)}
                    className="flex flex-col items-center gap-1 rounded-[14px] py-1 transition-colors hover:bg-surface-subtle/60 focus-visible:outline-2 focus-visible:outline-domain-running-ink"
                  >
                    <span
                      className={`text-[10.5px] font-semibold ${
                        isSelected ? "text-text-primary" : "text-text-muted"
                      }`}
                    >
                      {day.dayKey}
                    </span>
                    <span
                      className={`tabular-nums flex h-8 w-8 items-center justify-center rounded-full text-[13.5px] font-bold ${
                        isSelected
                          ? "bg-[#1C1C1E] text-white"
                          : isCanonicalToday
                            ? "border border-domain-running-ink text-domain-running-ink"
                            : "text-text-primary"
                      }`}
                    >
                      {day.dayNumber}
                    </span>
                    <span className="flex h-2 items-center justify-center gap-1">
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
                      {dots.alert && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-domain-hr"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <div
              className="mx-auto mt-1.5 h-1 w-8 rounded-full bg-border-hairline"
              aria-hidden="true"
            />
          </section>

          {/* 4-week rolling outline card */}
          <section className="rounded-[22px] border border-border-hairline bg-surface-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-bold text-text-primary">
                Plan de 4 semanas · {profile.goalLabel}
              </h2>
              <button
                type="button"
                onClick={() => setMonthlyPlanOpen(true)}
                className="inline-flex shrink-0 items-center gap-0.5 text-[12px] font-semibold text-domain-running-ink hover:underline"
              >
                <span>Ver 4 sem</span>
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-4 gap-1.5">
              {FOUR_WEEK_CHIP_LABELS.map((chip, index) => {
                const isWeekOne = index === 0;
                return (
                  <button
                    key={chip.title}
                    type="button"
                    onClick={() => setMonthlyPlanOpen(true)}
                    className={`rounded-[14px] px-1.5 py-2 text-center transition-colors ${
                      isWeekOne
                        ? "border-[1.5px] border-domain-running-ink bg-[#EAF3FF] text-domain-running-ink"
                        : "bg-surface-subtle text-text-primary hover:bg-border-hairline/60"
                    }`}
                  >
                    <p className="text-[11px] font-bold leading-tight">{chip.title}</p>
                    <p
                      className={`mt-0.5 text-[10px] font-medium ${
                        isWeekOne ? "text-domain-running-ink" : "text-text-secondary"
                      }`}
                    >
                      {chip.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            <p className="mt-2 text-[10.5px] text-text-muted">
              Solo los próximos 7 días detallados · Se recalcula cada semana
            </p>
          </section>

          {/* Sesiones de hoy / selected day preview */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[13px] font-semibold text-text-secondary">
                {isViewingToday ? "Sesiones de hoy" : `Sesión del ${selectedDay?.dateLabel ?? ""}`}
              </h2>
              {!isViewingToday && (
                <button
                  type="button"
                  onClick={() => setSelectedDayKey("V")}
                  className="text-[11.5px] font-semibold text-domain-running-ink hover:underline"
                >
                  Volver a hoy
                </button>
              )}
            </div>

            {/* Running / Day primary session card */}
            {selectedDay && (
              <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-domain-running-ink">
                    {selectedDay.sessionType === "strength" ? (
                      <DumbbellIcon className="h-4 w-4 text-domain-strength" />
                    ) : (
                      <RunnerIcon className="h-4 w-4" />
                    )}
                    <span
                      className={`text-[12.5px] font-bold ${
                        selectedDay.sessionType === "strength"
                          ? "text-domain-strength-ink"
                          : "text-domain-running-ink"
                      }`}
                    >
                      {selectedDay.sessionType === "rest"
                        ? `Descanso · ${selectedDay.dateLabel}`
                        : selectedDay.sessionType === "strength"
                          ? `Fuerza · ${isViewingToday ? "Hoy" : selectedDay.dateLabel}`
                          : `Running · ${isViewingToday ? "Hoy" : selectedDay.dateLabel}`}
                    </span>
                  </div>

                  {hasSafetyVeto && (
                    <span className="rounded-full bg-[#FDECEC] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#C41E16]">
                      Ajustado por seguridad
                    </span>
                  )}
                  {!hasSafetyVeto && selectedDay.reallocatedFrom && (
                    <span className="rounded-full bg-[#E9F8EE] px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-nutrition-ink">
                      Reubicada
                    </span>
                  )}
                  {!hasSafetyVeto && selectedDay.status === "completed" && (
                    <span className="rounded-full bg-[#E9F8EE] px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-nutrition-ink">
                      Completada
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-[17px] font-bold leading-snug text-text-primary">
                    {selectedDay.title}
                  </h3>
                  {hasSafetyVeto ? (
                    <p className="mt-1 text-[11.5px] font-medium text-text-secondary">
                      Plan guardado sin cambios: {storedPlanTitle}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-[11.5px] text-text-secondary">
                      {selectedDay.subtitle}
                    </p>
                  )}
                </div>

                {/* Visual zone block bar for run / hybrid days */}
                {selectedDay.sessionType !== "rest" &&
                  selectedDay.sessionType !== "strength" &&
                  runSummary && (
                    <>
                      <div
                        className="flex items-center gap-1 rounded-[12px] bg-surface-subtle p-1.5"
                        role="img"
                        aria-label={`Bloques de intensidad: ${runSummary.zoneBarLabel}`}
                      >
                        <span className="h-6 w-9 shrink-0 rounded-[8px] bg-[#C7C7CC]" />
                        <span className="flex h-6 flex-1 items-center justify-center rounded-[8px] bg-domain-running px-2 text-[10.5px] font-bold text-white">
                          {runSummary.zoneBarLabel}
                        </span>
                        <span className="h-6 w-8 shrink-0 rounded-[8px] bg-[#C7C7CC]" />
                      </div>

                      <p className="tabular-nums text-[11.5px] font-medium text-text-secondary">
                        {runSummary.metricsLine}
                      </p>
                    </>
                  )}

                <p className="border-t border-border-hairline pt-2 text-[10px] text-text-muted">
                  {MOBILE_AI_NOTICE}
                </p>
              </section>
            )}

            {/* Gym card (Gimnasio · Rutina recomendada) */}
            {showGymCard && activeRoutine && (
              <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-domain-strength">
                    <DumbbellIcon className="h-4 w-4" />
                    <span className="text-[12.5px] font-bold text-domain-strength-ink">
                      Gimnasio · Rutina recomendada
                    </span>
                  </div>
                  <span className="tabular-nums text-[11.5px] font-semibold text-text-muted">
                    {activeRoutine.durationMin} min
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[17px] font-bold text-text-primary">
                      {activeRoutine.name}
                    </h3>
                    {activeRoutine.isCustom && (
                      <span className="rounded-full bg-[#FFF2E6] px-2 py-0.5 text-[10px] font-semibold text-domain-strength-ink">
                        Rutina propia
                      </span>
                    )}
                  </div>

                  {/* Closed muscle-group tags */}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activeRoutine.muscleGroups.map((group) => (
                      <span
                        key={group}
                        className="rounded-full bg-[#FFF2E6] px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-strength-ink"
                      >
                        {MUSCLE_GROUP_LABELS[group]}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Exercise preview list */}
                <ul className="divide-y divide-border-hairline border-y border-border-hairline">
                  {activeRoutine.exercises.slice(0, 4).map((exercise) => (
                    <li
                      key={exercise.id}
                      className="flex items-center justify-between gap-2 py-2 text-[12px]"
                    >
                      <span className="truncate font-semibold text-text-primary">
                        {exercise.name}
                      </span>
                      <span className="tabular-nums shrink-0 font-bold text-domain-strength-ink">
                        {exercise.sets}×{exercise.reps}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setLiveGymOpen(true)}
                    className="w-full rounded-[15px] bg-domain-running-ink py-2.5 text-[13.5px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
                  >
                    Empezar entrenamiento
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoutinePickerOpen(true)}
                    className="w-full rounded-[15px] border border-border-hairline bg-surface-subtle py-2.5 text-[13px] font-semibold text-domain-running-ink transition-colors hover:bg-border-hairline/60"
                  >
                    Elegir otra rutina
                  </button>
                </div>
              </section>
            )}
          </div>

          {/* Última actividad card */}
          <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-domain-strength">
                <DumbbellIcon className="h-3.5 w-3.5" />
                <h2 className="text-[12.5px] font-bold text-domain-strength-ink">
                  Última actividad
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-text-muted">Historial reciente</span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-surface-subtle text-domain-strength">
                  <DumbbellIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-bold text-text-primary">
                    {lastActivityTitle}
                  </p>
                  <p className="truncate text-[11px] font-medium text-text-secondary">
                    {profile.lastActivityLabel}
                  </p>
                  <p className="tabular-nums mt-0.5 text-[11.5px] font-semibold text-text-primary">
                    {lastActivityMetrics}
                  </p>
                </div>
              </div>

              <span className="tabular-nums shrink-0 rounded-full bg-[#FFF2E6] px-2.5 py-1 text-[11px] font-bold text-domain-strength-ink">
                {lastActivitySrpe}
              </span>
            </div>
          </section>

          {/* Mis rutinas y catálogo row */}
          {profile.hasGymAccess && profile.savedRoutines.length > 0 && (
            <button
              type="button"
              onClick={() => setRoutinePickerOpen(true)}
              className="flex w-full items-center justify-between rounded-[18px] border border-border-hairline bg-surface-card px-4 py-3 text-left transition-colors hover:bg-surface-subtle/50"
            >
              <span className="text-[13px] font-semibold text-text-primary">
                Mis rutinas y catálogo ({profile.savedRoutines.length})
              </span>
              <ChevronRightIcon className="h-4 w-4 text-text-muted" />
            </button>
          )}
        </>
      )}

      {/* Tab_03d Monthly 4-Week Plan Modal */}
      {monthlyPlanOpen && (
        <MonthlyPlanSheet
          profile={profile}
          activeRoutine={activeRoutine}
          onClose={() => setMonthlyPlanOpen(false)}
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
