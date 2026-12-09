import { useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { MOBILE_AI_NOTICE } from "../types";
import {
  DEFAULT_RUNNING_WORKOUT,
  RUNNING_CATALOG_ITEMS,
  type RunningCatalogItem,
} from "./entrenoData";
import { ChevronRightIcon, DetailBackBar } from "./tabShared";

type MetricDisplayMode = "ritmo" | "fc" | "rpe";

function resolveWorkout(
  selectedPreviewId: string | null,
  hasSafetyVeto: boolean,
  todayTitle: string,
  storedPlanTitle: string,
): { workout: RunningCatalogItem; isVetoOverride: boolean; storedPlanTitle: string } {
  if (selectedPreviewId) {
    const found = RUNNING_CATALOG_ITEMS.find((item) => item.id === selectedPreviewId);
    if (found) {
      return { workout: found, isVetoOverride: false, storedPlanTitle };
    }
  }

  if (hasSafetyVeto) {
    return {
      workout: {
        id: "today-veto-z2",
        filter: "suave_z2",
        badge: "AJUSTADO POR SEGURIDAD · Z2",
        title: "Rodaje suave Z2 · 30 min",
        subtitle: "Límite aeróbico Z2 activo por fatiga crítica",
        durationMin: 30,
        distanceKm: "5,2 km",
        paceLabel: "5:25 /km",
        hrRangeLabel: "FC 134–146 lpm",
        loadDelta: 48,
        warmupLabel: "5 min trote muy suave Z1 · Abierto (botón vuelta)",
        mainBlockTitle: "Bloque principal · Aeróbico suave Z2",
        repsCount: 1,
        repWorkLabel: "20 min · 5:25 /km",
        repRecoveryLabel: "Sin series rápidas · Tope Z2",
        cooldownLabel: "5 min caminar + soltura Z1",
        fuelPreLabel: "Pre 25 g",
        fuelIntraLabel: "Agua + electrolitos · 30m",
        isIntervals: false,
        zoneColor: "blue",
      },
      isVetoOverride: true,
      storedPlanTitle,
    };
  }

  // Default planned interval session matching Detail_Entreno_Running_Previo.png
  const baseVo2 = DEFAULT_RUNNING_WORKOUT;
  if (todayTitle.toLowerCase().includes("rodaje aeróbico z2") && !selectedPreviewId) {
    return {
      workout: {
        ...baseVo2,
        title: todayTitle,
        badge: "AERÓBICO + CALIDAD · RUNNING",
        durationMin: 40,
        distanceKm: "7,4 km",
        loadDelta: 74,
      },
      isVetoOverride: false,
      storedPlanTitle,
    };
  }

  return { workout: baseVo2, isVetoOverride: false, storedPlanTitle };
}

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
      className={`relative inline-flex h-[28px] w-[48px] shrink-0 items-center rounded-full transition-colors ${
        checked ? "bg-[#24B24B]" : "bg-[#D1D1D6]"
      }`}
    >
      <span
        className={`inline-block h-[24px] w-[24px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.2)] transition-transform ${
          checked ? "translate-x-[22px]" : "translate-x-[2px]"
        }`}
      />
    </button>
  );
}

export function RunningPreSessionDetail() {
  const { state, setDetail } = useMockStore();
  const { profile, detailReturnTo, selectedRunningPreviewId } = state;

  const todayItem =
    profile.week1Days.find((day) => day.status === "today" || day.status === "reallocated") ??
    profile.week1Days[4];
  const hasSafetyVeto = Boolean(todayItem?.adjustedBySafety || profile.briefing.hasSafetyVeto);
  const storedPlanTitle = todayItem?.storedPlanTitle ?? profile.briefing.storedPlanTitle;

  const { workout, isVetoOverride } = resolveWorkout(
    selectedRunningPreviewId ?? null,
    hasSafetyVeto,
    todayItem?.title ?? "Series 5×800 m",
    storedPlanTitle,
  );

  const [metricMode, setMetricMode] = useState<MetricDisplayMode>("ritmo");
  const [reps, setReps] = useState<number>(workout.repsCount);
  const [activeBlockIdx, setActiveBlockIdx] = useState<number>(Math.min(3, workout.repsCount));
  const [warmupEnabled, setWarmupEnabled] = useState(true);
  const [cooldownEnabled, setCooldownEnabled] = useState(true);
  const [sentToWatch, setSentToWatch] = useState(false);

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
        : isVetoOverride
          ? "RPE 4–5 · Suave controlado"
          : "RPE 8 · Exigente";

  const barColor = isVetoOverride
    ? "bg-[#007AFF]"
    : workout.zoneColor === "red"
      ? "bg-[#E02820]"
      : workout.zoneColor === "amber"
        ? "bg-[#E06500]"
        : "bg-[#007AFF]";

  const accentBorderColor = isVetoOverride
    ? "bg-[#007AFF]"
    : workout.zoneColor === "red"
      ? "bg-[#E02820]"
      : "bg-[#007AFF]";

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
            className="text-[14.5px] font-semibold text-[#005EC4] hover:opacity-75"
          >
            Listo
          </button>
        }
      />

      {/* Hero title & badge */}
      <div className="px-0.5">
        <span
          className={`inline-block rounded-full px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider ${
            isVetoOverride ? "bg-[#FDECEC] text-[#C41E16]" : "bg-[#EAF3FF] text-[#005EC4]"
          }`}
        >
          {workout.badge}
        </span>
        <h2 className="mt-1.5 text-[24px] font-extrabold leading-tight tracking-tight text-text-primary">
          {workout.title}
        </h2>
        <p className="tabular-nums mt-0.5 text-[12.5px] font-medium text-[#5A5A60]">
          {workout.durationMin} min · {workout.distanceKm} · Carga estimada +{workout.loadDelta}
        </p>
      </div>

      {/* Honest safety veto comparison card */}
      {isVetoOverride && (
        <section
          data-testid="running-veto-comparison"
          className="rounded-[20px] border border-[#F5C2C7] bg-[#FEF2F2] p-3.5 space-y-1"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#FDECEC] px-2.5 py-0.5 text-[10.5px] font-bold text-[#C41E16]">
              Ajustado por seguridad
            </span>
            <span className="text-[11px] font-semibold text-[#9B1C1C]">Límite Z2 activo</span>
          </div>
          <p className="text-[12.5px] font-bold text-text-primary">
            Plan guardado sin cambios: {storedPlanTitle}
          </p>
          <p className="text-[11.5px] leading-snug text-[#5A5A60]">
            Por caída de VHR y sueño insuficiente, hoy se rebaja la sesión a aeróbico suave Z2 sin
            alterar tu plan semanal guardado.
          </p>
        </section>
      )}

      {/* Structured Interval Zone Bar Chart Card */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2 text-[12px]">
          <span className="tabular-nums font-bold text-[#005EC4]">
            {workout.isIntervals && !isVetoOverride
              ? `Bloque ${Math.min(activeBlockIdx, reps)}/${reps} · 800 m @ ${workout.paceLabel}`
              : `Bloque principal · ${workout.repWorkLabel}`}
          </span>
          <span className="tabular-nums font-medium text-[#5A5A60]">{workout.hrRangeLabel}</span>
        </div>

        {/* Visual interval bars matching Detail_Entreno_Running_Previo.png */}
        <div
          className="mt-4 flex h-[96px] items-end gap-1.5"
          role="img"
          aria-label={`Gráfico de bloques de intensidad para ${workout.title}`}
        >
          {warmupEnabled && (
            <div className="flex h-full w-[44px] shrink-0 flex-col items-center justify-end gap-1">
              <div className="h-[46px] w-full rounded-[7px] bg-[#85BEFF]" />
            </div>
          )}

          {workout.isIntervals && !isVetoOverride ? (
            <div className="flex h-full flex-1 items-end gap-1">
              {Array.from({ length: reps }, (_, idx) => {
                const blockNum = idx + 1;
                const isSelected = blockNum === Math.min(activeBlockIdx, reps);
                return [
                  <button
                    key={`interval-work-${blockNum}`}
                    type="button"
                    aria-label={`Seleccionar bloque ${blockNum}`}
                    onClick={() => setActiveBlockIdx(blockNum)}
                    className={`h-[88px] flex-1 rounded-[7px] transition-opacity ${barColor} ${
                      isSelected
                        ? "ring-2 ring-[#005EC4] ring-offset-1"
                        : "opacity-90 hover:opacity-100"
                    }`}
                  />,
                  blockNum < reps ? (
                    <span
                      key={`interval-rest-${blockNum}`}
                      className="h-[34px] w-2.5 shrink-0 rounded-[5px] bg-[#D1D1D6]"
                      aria-hidden="true"
                    />
                  ) : null,
                ];
              })}
            </div>
          ) : (
            <div className="flex h-full flex-1 items-end">
              <div
                className={`flex h-[62px] w-full items-center justify-center rounded-[9px] px-2 text-[11px] font-bold text-white ${barColor}`}
              >
                {isVetoOverride ? "20 min · Aeróbico suave Z2" : workout.repWorkLabel}
              </div>
            </div>
          )}

          {cooldownEnabled && (
            <div className="flex h-full w-[44px] shrink-0 flex-col items-center justify-end gap-1">
              <div className="h-[42px] w-full rounded-[7px] bg-[#C7C7CC]" />
            </div>
          )}
        </div>

        {/* Bottom chart axis labels */}
        <div className="mt-1.5 flex items-center justify-between text-[10.5px]">
          <span className="w-[44px] text-center font-medium text-[#6C6C72]">
            {warmupEnabled ? "Cal." : ""}
          </span>
          <span className="tabular-nums font-bold text-[#005EC4]">
            {workout.isIntervals && !isVetoOverride
              ? `${reps}×800 m`
              : isVetoOverride
                ? "Zona Z2 protegida"
                : `${workout.durationMin} min Z2`}
          </span>
          <span className="w-[44px] text-center font-medium text-[#6C6C72]">
            {cooldownEnabled ? "Calma" : ""}
          </span>
        </div>
      </section>

      {/* Edición rápida de bloques */}
      <section className="space-y-2.5 rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-text-primary">Edición rápida de bloques</h3>
          <fieldset
            aria-label="Unidad de intensidad"
            className="inline-flex rounded-full border-0 bg-[#E5E5EA]/90 p-0.5 text-[11px] font-semibold"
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
                    ? "bg-white text-text-primary shadow-xs"
                    : "text-[#5A5A60] hover:text-text-primary"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </fieldset>
        </div>

        {/* Calentamiento */}
        <div className="flex items-center justify-between gap-2 rounded-[16px] bg-[#F7F7FA] p-3">
          <div className="flex min-w-0 items-stretch gap-2.5">
            <span className="w-1 shrink-0 rounded-full bg-[#85BEFF]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-text-primary">Calentamiento</p>
              <p className="mt-0.5 text-[11.5px] text-[#5A5A60]">{workout.warmupLabel}</p>
            </div>
          </div>
          <ToggleSwitch
            checked={warmupEnabled}
            label="Activar calentamiento"
            onToggle={() => setWarmupEnabled((prev) => !prev)}
          />
        </div>

        {/* Bloque principal */}
        <div className="rounded-[18px] border border-[#BBD9FF] bg-[#F0F7FF] p-3">
          <div className="flex items-stretch gap-2.5">
            <span className={`w-1 shrink-0 rounded-full ${accentBorderColor}`} aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="text-[13.5px] font-bold text-[#005EC4]">{workout.mainBlockTitle}</p>

              {workout.isIntervals && !isVetoOverride && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-text-primary">Series</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Restar serie"
                      onClick={() => setReps((prev) => Math.max(2, prev - 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[14px] font-bold text-text-primary shadow-xs hover:bg-[#F2F2F7]"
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
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[14px] font-bold text-text-primary shadow-xs hover:bg-[#F2F2F7]"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-text-primary">
                  {isVetoOverride ? "Tramo suave" : "Tramo rápido"}
                </span>
                <span className="tabular-nums rounded-[10px] bg-white px-3 py-1 text-[12px] font-bold text-[#005EC4] shadow-2xs">
                  {targetWorkLabel}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-text-primary">Recuperación</span>
                <span className="rounded-[10px] bg-white px-3 py-1 text-[12px] font-medium text-[#5A5A60] shadow-2xs">
                  {workout.repRecoveryLabel}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Vuelta a la calma */}
        <div className="flex items-center justify-between gap-2 rounded-[16px] bg-[#F7F7FA] p-3">
          <div className="flex min-w-0 items-stretch gap-2.5">
            <span className="w-1 shrink-0 rounded-full bg-[#C7C7CC]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-text-primary">Vuelta a la calma</p>
              <p className="mt-0.5 text-[11.5px] text-[#5A5A60]">{workout.cooldownLabel}</p>
            </div>
          </div>
          <ToggleSwitch
            checked={cooldownEnabled}
            label="Activar vuelta a la calma"
            onToggle={() => setCooldownEnabled((prev) => !prev)}
          />
        </div>

        <p className="border-t border-border-hairline pt-2 text-[10px] text-[#6C6C72]">
          {MOBILE_AI_NOTICE}
        </p>
      </section>

      {/* Clima hoy + Combustible mini cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <p className="text-[11.5px] font-bold text-[#005EC4]">Clima hoy</p>
          <p className="tabular-nums mt-1 text-[22px] font-extrabold leading-none text-text-primary">
            14°
          </p>
          <p className="mt-1.5 text-[11px] font-medium text-[#6C6C72]">Viento 8 km/h · Óptimo</p>
        </section>

        <button
          type="button"
          onClick={() => setDetail("fueling_detail")}
          className="rounded-[20px] bg-white p-3.5 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-colors hover:bg-[#F7F7FA]"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11.5px] font-bold text-[#157A34]">Combustible</p>
            <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
          </div>
          <p className="tabular-nums mt-1 text-[21px] font-extrabold leading-none text-text-primary">
            {workout.fuelPreLabel}
          </p>
          <p className="mt-1.5 text-[11px] font-medium text-[#6C6C72]">{workout.fuelIntraLabel}</p>
        </button>
      </div>

      {sentToWatch && (
        <div className="rounded-[16px] bg-[#E8F8EE] px-3.5 py-2.5 text-[12px] font-semibold text-[#157A34]">
          Sesión enviada al reloj en esta sesión demo · Lista para iniciar.
        </div>
      )}

      {/* Bottom CTAs */}
      <div className="grid grid-cols-[1fr_1.45fr] gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => setDetail("routines_catalog", { returnTo: "entreno" })}
          className="rounded-full bg-[#E5E5EA] py-3 text-[13px] font-bold text-text-primary transition-colors hover:bg-[#D8D8DF]"
        >
          Cambiar sesión
        </button>
        <button
          type="button"
          onClick={() => setSentToWatch(true)}
          className="rounded-full bg-[#0066DB] py-3 text-[13.5px] font-bold text-white shadow-[0_4px_12px_rgba(0,102,219,0.25)] transition-opacity hover:opacity-90"
        >
          {sentToWatch ? "Enviado al reloj" : "Enviar al reloj / Iniciar"}
        </button>
      </div>
    </div>
  );
}
