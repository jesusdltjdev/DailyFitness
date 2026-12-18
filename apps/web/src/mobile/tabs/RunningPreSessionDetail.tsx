import { useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { MOBILE_AI_NOTICE, type WeekdayKey } from "../types";
import { resolveTodayDayKey } from "./planCalendar";
import { ChevronRightIcon, DetailBackBar } from "./tabShared";
import { WorkoutStructureBar } from "./WorkoutStructureBar";
import {
  buildSegmentsFromRunConfig,
  resolveRunPrescription,
  type WorkoutZone,
} from "./workoutStructure";

type MetricDisplayMode = "ritmo" | "fc" | "rpe";

const ZONE_ACCENT_BAR_CLASS: Record<WorkoutZone, string> = {
  Z1: "bg-text-tertiary",
  Z2: "bg-domain-running",
  Z3: "bg-domain-nutrition",
  Z4: "bg-domain-strength",
  Z5: "bg-[#E02820]",
  strength: "bg-domain-strength",
};

function ToggleSwitch({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`hit-area relative inline-flex h-[28px] w-[48px] shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink ${
        checked ? "bg-domain-nutrition" : "bg-border-hairline"
      }`}
    >
      <span
        className={`inline-block h-[24px] w-[24px] rounded-full bg-surface-card shadow-[0_1px_3px_rgba(0,0,0,0.2)] transition-transform ${
          checked ? "translate-x-[22px]" : "translate-x-[2px]"
        }`}
      />
    </button>
  );
}

export function RunningPreSessionDetail() {
  const { state, setDetail } = useMockStore();
  const { profile, detailReturnTo, selectedRunningPreviewId, prescription } = state;

  const todayDayKey = resolveTodayDayKey(profile.week1Days);
  const requestedDayKey: WeekdayKey | null = selectedRunningPreviewId?.startsWith("day:")
    ? (selectedRunningPreviewId.slice(4) as WeekdayKey)
    : null;

  const targetDay =
    (requestedDayKey
      ? profile.week1Days.find((day) => day.dayKey === requestedDayKey)
      : profile.week1Days.find((day) => day.dayKey === todayDayKey)) ??
    profile.week1Days[4] ??
    profile.week1Days[0];

  const isViewingToday = targetDay?.dayKey === todayDayKey;
  const isCatalogPreview = Boolean(
    selectedRunningPreviewId && !selectedRunningPreviewId.startsWith("day:"),
  );
  const hasSafetyVeto =
    !isCatalogPreview &&
    Boolean(targetDay?.adjustedBySafety || (isViewingToday && profile.briefing.hasSafetyVeto));
  const storedPlanTitle = targetDay?.storedPlanTitle ?? profile.briefing.storedPlanTitle;

  const workout = resolveRunPrescription({
    day: targetDay,
    selectedPreviewId: selectedRunningPreviewId ?? null,
    hasSafetyVeto,
    storedPlanTitle,
    prescription: isViewingToday && !isCatalogPreview ? prescription : null,
  });

  const [metricMode, setMetricMode] = useState<MetricDisplayMode>("ritmo");
  const [reps, setReps] = useState<number>(workout.repsCount);
  const [activeBlockIdx, setActiveBlockIdx] = useState<number>(Math.min(3, workout.repsCount));
  const [warmupEnabled, setWarmupEnabled] = useState(true);
  const [cooldownEnabled, setCooldownEnabled] = useState(true);
  const [sentToWatch, setSentToWatch] = useState(false);

  const isVetoOverride = workout.isVetoOverride;
  const activeSegments = buildSegmentsFromRunConfig({
    warmupEnabled,
    warmupMin: workout.warmupMin,
    warmupZone: workout.warmupZone,
    isIntervals: workout.isIntervals && !isVetoOverride,
    repsCount: reps,
    repWorkMin: workout.repWorkMin,
    repWorkDistanceM: workout.repWorkDistanceM,
    repRecoveryMin: workout.repRecoveryMin,
    repRecoveryZone: workout.repRecoveryZone,
    mainZone: workout.mainZone,
    finishMin: workout.finishMin,
    finishZone: workout.finishZone,
    cooldownEnabled,
    cooldownMin: workout.cooldownMin,
    cooldownZone: workout.cooldownZone,
  });

  const computedTotalMin = Math.round(
    activeSegments.reduce((sum, segment) => sum + segment.durationMin, 0),
  );

  const handleBack = () => {
    if (detailReturnTo === "routines_catalog") {
      setDetail("routines_catalog", { returnTo: "entreno" });
      return;
    }
    setDetail(null);
  };

  const backLabel =
    detailReturnTo === "resumen"
      ? "Resumen"
      : detailReturnTo === "routines_catalog"
        ? "Rutinas"
        : "Entreno";

  const targetWorkLabel =
    metricMode === "ritmo"
      ? workout.repWorkLabel
      : metricMode === "fc"
        ? workout.hrRangeLabel
        : workout.rpeLabel;

  const accentBorderColor = isVetoOverride
    ? "bg-domain-running"
    : ZONE_ACCENT_BAR_CLASS[workout.mainZone];

  const intervalCenterLabel = workout.repWorkDistanceM
    ? `${reps}×${workout.repWorkDistanceM} m`
    : `${reps}×${workout.repWorkMin} min`;

  const intervalHeaderLabel = workout.repWorkDistanceM
    ? `Bloque ${Math.min(activeBlockIdx, reps)}/${reps} · ${workout.repWorkDistanceM} m @ ${workout.paceLabel}`
    : `Bloque ${Math.min(activeBlockIdx, reps)}/${reps} · ${workout.repWorkMin} min a ${workout.paceLabel}`;

  return (
    <div data-testid="running-pre-session-detail" className="space-y-3 pb-3">
      <DetailBackBar
        backLabel={backLabel}
        title="Sesión planificada"
        onBack={handleBack}
        rightContent={
          <button
            type="button"
            onClick={handleBack}
            className="text-[14.5px] font-semibold text-domain-running-ink hover:opacity-75"
          >
            Listo
          </button>
        }
      />

      {/* Hero title & badge */}
      <div className="px-0.5">
        <span
          className={`inline-block rounded-full px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider ${
            isVetoOverride
              ? "bg-macro-protein/10 text-macro-protein"
              : "bg-domain-running/10 text-domain-running-ink"
          }`}
        >
          {workout.badge}
        </span>
        <h2 className="mt-1.5 text-[24px] font-extrabold leading-tight tracking-tight text-text-primary">
          {workout.title}
        </h2>
        <p className="tabular-nums mt-0.5 text-[12.5px] font-medium text-text-secondary">
          {computedTotalMin} min · {workout.distanceKm} · Carga estimada +{workout.loadDelta}
        </p>
      </div>

      {/* Honest safety veto comparison card */}
      {isVetoOverride && (
        <section
          data-testid="running-veto-comparison"
          className="space-y-1 rounded-[22px] border border-macro-protein/30 bg-macro-protein/10 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-surface-card px-2.5 py-0.5 text-[10.5px] font-bold text-macro-protein">
              Ajustado por seguridad
            </span>
            <span className="text-[11px] font-semibold text-macro-protein">Límite Z2 activo</span>
          </div>
          <p className="text-[12.5px] font-bold text-text-primary">
            Plan guardado sin cambios: {workout.storedPlanTitle}
          </p>
          <p className="text-[11.5px] leading-snug text-text-secondary">
            Por caída de VHR y sueño insuficiente, hoy se rebaja la sesión a aeróbico suave Z2 sin
            alterar tu plan semanal guardado.
          </p>
        </section>
      )}

      {/* Structured Proportional Zone Bar Chart Card */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2 text-[11.5px]">
          <span className="tabular-nums truncate font-bold text-domain-running-ink">
            {workout.isIntervals && !isVetoOverride
              ? intervalHeaderLabel
              : `Principal · ${workout.repWorkLabel}`}
          </span>
          <span className="tabular-nums shrink-0 whitespace-nowrap font-medium text-text-secondary">
            {workout.hrRangeLabel}
          </span>
        </div>

        <WorkoutStructureBar
          variant="detailed"
          segments={activeSegments}
          activeIntervalIndex={Math.min(activeBlockIdx, reps)}
          onSelectInterval={
            workout.isIntervals && !isVetoOverride
              ? (blockNum) => setActiveBlockIdx(blockNum)
              : undefined
          }
          ariaLabel={`Gráfico de bloques de intensidad para ${workout.title}: ${workout.breakdownSummary}`}
          testId="running-detail-structure-bar"
        />

        {/* Bottom chart axis labels */}
        <div className="mt-2 flex items-center justify-between gap-2 text-[10.5px]">
          <span className="font-medium text-text-muted">
            {warmupEnabled ? `Cal. ${workout.warmupMin} min` : ""}
          </span>
          <span className="tabular-nums text-center font-bold text-domain-running-ink">
            {workout.isIntervals && !isVetoOverride
              ? intervalCenterLabel
              : isVetoOverride
                ? "20 min · Aeróbico suave Z2"
                : workout.finishMin && workout.finishZone
                  ? `${workout.repWorkMin} min ${workout.mainZone} + ${workout.finishMin} min ${workout.finishZone}`
                  : `${workout.repWorkMin} min ${workout.mainZone}`}
          </span>
          <span className="font-medium text-text-muted">
            {cooldownEnabled ? `Calma ${workout.cooldownMin} min` : ""}
          </span>
        </div>
      </section>

      {/* Edición rápida de bloques */}
      <section className="space-y-2.5 rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-text-primary">Edición rápida de bloques</h3>
          <fieldset
            aria-label="Unidad de intensidad"
            className="inline-flex rounded-full border-0 bg-border-hairline/90 p-0.5 text-[11px] font-semibold"
          >
            {(
              [
                { id: "ritmo", label: "Ritmo" },
                { id: "fc", label: "FC" },
                { id: "rpe", label: "RPE" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={metricMode === opt.id}
                onClick={() => setMetricMode(opt.id)}
                className={`rounded-full px-2.5 py-0.5 transition-colors ${
                  metricMode === opt.id
                    ? "bg-surface-card text-text-primary shadow-xs"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </fieldset>
        </div>

        {/* Calentamiento */}
        <div className="flex items-center justify-between gap-2 rounded-[14px] bg-surface-subtle p-3">
          <div className="flex min-w-0 items-stretch gap-2.5">
            <span
              className={`w-1 shrink-0 rounded-full ${ZONE_ACCENT_BAR_CLASS[workout.warmupZone]}`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-text-primary">Calentamiento</p>
              <p className="mt-0.5 text-[11.5px] text-text-secondary">{workout.warmupLabel}</p>
            </div>
          </div>
          <ToggleSwitch
            checked={warmupEnabled}
            label="Activar calentamiento"
            onToggle={() => setWarmupEnabled((prev) => !prev)}
          />
        </div>

        {/* Bloque principal */}
        <div className="rounded-[14px] border border-domain-running/25 bg-domain-running/10 p-3">
          <div className="flex items-stretch gap-2.5">
            <span className={`w-1 shrink-0 rounded-full ${accentBorderColor}`} aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="text-[13.5px] font-bold text-domain-running-ink">
                {workout.mainBlockTitle}
              </p>

              {workout.isIntervals && !isVetoOverride && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-text-primary">Series</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Restar serie"
                      onClick={() => setReps((prev) => Math.max(2, prev - 1))}
                      className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-card text-[14px] font-bold text-text-primary shadow-xs hover:bg-surface-canvas"
                    >
                      −
                    </button>
                    <span className="tabular-nums min-w-[26px] text-center text-[13.5px] font-extrabold text-text-primary">
                      {reps}×
                    </span>
                    <button
                      type="button"
                      aria-label="Sumar serie"
                      onClick={() => setReps((prev) => Math.min(8, prev + 1))}
                      className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-card text-[14px] font-bold text-text-primary shadow-xs hover:bg-surface-canvas"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-text-primary">
                  {workout.isIntervals && !isVetoOverride
                    ? "Tramo rápido"
                    : isVetoOverride
                      ? "Tramo suave"
                      : "Tramo continuo"}
                </span>
                <span className="tabular-nums rounded-[14px] bg-surface-card px-3 py-1 text-[12px] font-bold text-domain-running-ink shadow-2xs">
                  {targetWorkLabel}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-text-primary">Recuperación</span>
                <span className="rounded-[14px] bg-surface-card px-3 py-1 text-[12px] font-medium text-text-secondary shadow-2xs">
                  {workout.repRecoveryLabel}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Vuelta a la calma */}
        <div className="flex items-center justify-between gap-2 rounded-[14px] bg-surface-subtle p-3">
          <div className="flex min-w-0 items-stretch gap-2.5">
            <span
              className={`w-1 shrink-0 rounded-full ${ZONE_ACCENT_BAR_CLASS[workout.cooldownZone]}`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-text-primary">Vuelta a la calma</p>
              <p className="mt-0.5 text-[11.5px] text-text-secondary">{workout.cooldownLabel}</p>
            </div>
          </div>
          <ToggleSwitch
            checked={cooldownEnabled}
            label="Activar vuelta a la calma"
            onToggle={() => setCooldownEnabled((prev) => !prev)}
          />
        </div>

        <p className="border-t border-border-hairline pt-2 text-[10px] text-text-muted">
          {MOBILE_AI_NOTICE}
        </p>
      </section>

      {/* Clima hoy + Combustible mini cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <section className="rounded-[22px] bg-surface-card p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <p className="text-[11.5px] font-bold text-domain-running-ink">Clima hoy</p>
          <p className="tabular-nums mt-1 text-[22px] font-extrabold leading-none text-text-primary">
            14°
          </p>
          <p className="mt-1.5 text-[11px] font-medium text-text-muted">Viento 8 km/h · Óptimo</p>
        </section>

        <button
          type="button"
          onClick={() => setDetail("fueling_detail")}
          className="rounded-[22px] bg-surface-card p-3.5 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-colors hover:bg-surface-subtle"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11.5px] font-bold text-domain-nutrition-ink">Combustible</p>
            <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
          </div>
          <p className="tabular-nums mt-1 text-[21px] font-extrabold leading-none text-text-primary">
            {workout.fuelPreLabel}
          </p>
          <p className="mt-1.5 text-[11px] font-medium text-text-muted">{workout.fuelIntraLabel}</p>
        </button>
      </div>

      {sentToWatch && (
        <div className="rounded-[14px] bg-domain-nutrition/10 px-3.5 py-2.5 text-[12px] font-semibold text-domain-nutrition-ink">
          Sesión enviada al reloj en esta sesión demo · Lista para iniciar.
        </div>
      )}

      {/* Bottom CTAs */}
      <div className="grid grid-cols-[1fr_1.45fr] gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => setDetail("routines_catalog", { returnTo: "entreno" })}
          className="rounded-full bg-border-hairline py-3 text-[13px] font-bold text-text-primary transition-colors hover:bg-surface-subtle"
        >
          Cambiar sesión
        </button>
        <button
          type="button"
          onClick={() => setSentToWatch(true)}
          className="rounded-full bg-domain-running-ink py-3 text-[13.5px] font-bold text-surface-card shadow-[0_4px_12px_rgba(0,102,219,0.25)] transition-opacity hover:opacity-90"
        >
          {sentToWatch ? "Enviado al reloj" : "Enviar al reloj / Iniciar"}
        </button>
      </div>
    </div>
  );
}
