import { useState } from "react";
import {
  columnCenterPct,
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  getTodayIsoMadrid,
  lastNDays,
} from "../data";
import { NUTRITION_GOAL_CONFIG, useMockStore } from "../MockStoreContext";
import { isDemoScenario, MOBILE_AI_NOTICE } from "../types";
import { NutritionGoalModal } from "./NutritionGoalModal";
import {
  ChevronRightIcon,
  DashboardErrorCard,
  DashboardLoadingCard,
  DetailBackBar,
  ExpandArrowsIcon,
} from "./tabShared";
import { WeightLogModal } from "./WeightLogModal";

function formatEsOneDecimal(value: number): string {
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

export function WeightDetailView() {
  const { state, setDetail, deleteWeightEntry, reloadDashboard } = useMockStore();
  const {
    activeTab,
    activeScenarioId,
    weightEntries,
    nutritionGoalMode,
    dashboard,
    dashboardStatus,
    dashboardError,
  } = state;
  const [range, setRange] = useState<"30D" | "90D" | "Etapa">("30D");
  const [showLogModal, setShowLogModal] = useState(false);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const isDemo = isDemoScenario(activeScenarioId);

  const backLabel = activeTab === "salud" ? "Salud" : "Nutrición";

  if (isDemo && dashboardStatus === "error") {
    return (
      <div data-testid="weight-detail-view" className="space-y-3 pb-2">
        <DetailBackBar
          backLabel={backLabel}
          title="Peso y composición"
          onBack={() => setDetail(null)}
        />
        <DashboardErrorCard
          errorMessage={dashboardError ?? DASHBOARD_NETWORK_ERROR_MESSAGE}
          onRetry={() => {
            void reloadDashboard();
          }}
        />
      </div>
    );
  }

  if (isDemo && (dashboardStatus !== "ready" || !dashboard)) {
    return (
      <div data-testid="weight-detail-view" className="space-y-3 pb-2">
        <DetailBackBar
          backLabel={backLabel}
          title="Peso y composición"
          onBack={() => setDetail(null)}
        />
        <DashboardLoadingCard sectionLabel="Peso y composición" />
      </div>
    );
  }

  // Weight & body composition are not returned by GET /users/{id}/dashboard (explicitly illustrative).
  const asOfIso = dashboard?.asOf.value ?? getTodayIsoMadrid();
  const weightIllustrative = dashboard?.illustrativeHealthExtras.weight.value ?? {
    startKg: 76.2,
    goalKg: 72.0,
    weeklyRateLabel: "−0,30 kg/sem",
    heightM: 1.78,
    bodyWaterPct: 61.4,
    bodyWaterKg: 45.1,
  };
  const latest = weightEntries[0] ?? {
    id: "fallback",
    weightKg: 73.2,
    bodyFatPct: 14.8,
    source: "Apple Salud",
    dateLabel: "Hoy 07:30",
  };
  const trendKg = Math.round((latest.weightKg + 0.2) * 10) / 10;
  const startKg = weightIllustrative.startKg;
  const goalKg = weightIllustrative.goalKg;
  const lostKg = Math.round((startKg - trendKg) * 10) / 10;
  const progressPct = Math.min(
    100,
    Math.max(5, Math.round(((startKg - trendKg) / (startKg - goalKg)) * 100)),
  );
  const fatMassKg = Math.round(trendKg * (latest.bodyFatPct / 100) * 10) / 10;
  const leanMassKg = Math.round((trendKg - fatMassKg) * 10) / 10;
  const bmi =
    Math.round((trendKg / (weightIllustrative.heightM * weightIllustrative.heightM)) * 10) / 10;
  const goalCfg = NUTRITION_GOAL_CONFIG[nutritionGoalMode];

  // Real calendar window derived from shared lastNDays(today, n) helper
  const rangeDays = range === "30D" ? 30 : range === "90D" ? 90 : 120;
  const axisSlots = lastNDays(asOfIso, rangeDays);
  const startSlot = axisSlots[0];
  const midSlot = axisSlots[Math.floor((axisSlots.length - 1) / 2)];
  const endSlot = axisSlots.at(-1);

  // Illustrative series points anchored onto evenly sampled slots ending today
  const sampleValues =
    range === "30D"
      ? [
          { trend: 74.6, raw: 74.5 },
          { trend: 74.4, raw: 74.3 },
          { trend: 74.2, raw: 74.5 },
          { trend: 74.0, raw: 73.9 },
          { trend: 73.8, raw: 73.7 },
          { trend: 73.6, raw: 73.9 },
          { trend: 73.45, raw: 73.4 },
          { trend: trendKg, raw: latest.weightKg },
        ]
      : range === "90D"
        ? [
            { trend: 75.8, raw: 76.0 },
            { trend: 75.4, raw: 75.2 },
            { trend: 75.0, raw: 75.1 },
            { trend: 74.6, raw: 74.7 },
            { trend: 74.2, raw: 74.1 },
            { trend: 73.9, raw: 74.0 },
            { trend: 73.6, raw: 73.5 },
            { trend: trendKg, raw: latest.weightKg },
          ]
        : [
            { trend: 76.2, raw: 76.2 },
            { trend: 75.6, raw: 75.8 },
            { trend: 75.1, raw: 75.0 },
            { trend: 74.7, raw: 74.8 },
            { trend: 74.3, raw: 74.2 },
            { trend: 73.9, raw: 73.8 },
            { trend: 73.6, raw: 73.5 },
            { trend: trendKg, raw: latest.weightKg },
          ];

  const chartPoints = sampleValues.map((val, idx) => {
    const slotIdx = Math.round((idx / (sampleValues.length - 1)) * (axisSlots.length - 1));
    const slot = axisSlots[slotIdx] ?? endSlot;
    return {
      isoDate: slot?.isoDate ?? asOfIso,
      shortDateLabel: slot?.shortDateLabel ?? "Hoy",
      xPct: columnCenterPct(idx, sampleValues.length),
      trend: val.trend,
      raw: val.raw,
      isToday: idx === sampleValues.length - 1,
    };
  });

  const minVal = 71.5;
  const maxVal = 76.4;
  const chartHeight = 114;
  const padTopPct = 9;
  const padBottomPct = 9;
  const usablePct = 100 - padTopPct - padBottomPct;
  const toYPct = (v: number) =>
    padTopPct + ((maxVal - Math.min(maxVal, Math.max(minVal, v))) / (maxVal - minVal)) * usablePct;

  const trendPolyline = chartPoints
    .map((p) => `${p.xPct.toFixed(2)},${toYPct(p.trend).toFixed(2)}`)
    .join(" ");
  const goalLineYPct = toYPct(goalKg);

  return (
    <div data-testid="weight-detail-view" className="space-y-3 pb-2">
      <DetailBackBar
        backLabel={backLabel}
        title="Peso y composición"
        rightContent={
          <button
            type="button"
            onClick={() => setShowLogModal(true)}
            className="text-[14px] font-semibold text-domain-running-ink transition-opacity hover:opacity-75"
          >
            + Registrar
          </button>
        }
        onBack={() => setDetail(null)}
      />

      {/* Explicit illustrative notice (weight is not returned by Dashboard API) */}
      <div
        data-testid="weight-illustrative-notice"
        className="flex items-center justify-between gap-2 rounded-[14px] bg-surface-subtle px-3 py-2 text-[11px] font-medium text-text-secondary"
      >
        <span>Serie de peso y composición corporal sin datos en la API.</span>
        <span className="shrink-0 rounded-full bg-surface-card px-2 py-0.5 text-[10px] font-semibold text-text-muted">
          Ilustrativo
        </span>
      </div>

      {/* Hero weight readout */}
      <div className="px-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
          TENDENCIA ACTUAL
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <p
            data-testid="weight-detail-hero"
            className="tabular-nums text-[38px] font-extrabold leading-none tracking-tight text-text-primary"
          >
            {formatEsOneDecimal(trendKg)}
            <span className="ml-1.5 text-[18px] font-medium text-text-muted">kg</span>
          </p>
          <span className="rounded-full bg-domain-nutrition/8 px-3 py-1 text-[12px] font-semibold text-domain-nutrition-ink">
            {weightIllustrative.weeklyRateLabel}
          </span>
        </div>
        <p className="mt-1.5 text-[12.5px] font-medium text-text-secondary">
          Última báscula: {formatEsOneDecimal(latest.weightKg)} kg · {latest.dateLabel} ·{" "}
          {latest.source}
        </p>
      </div>

      {/* Trend Chart card (illustrative series on real lastNDays axis) */}
      <section
        className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
        data-testid="weight-trend-chart"
        data-range={range}
      >
        <div className="flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Rango temporal de peso"
            className="inline-flex rounded-full bg-border-hairline p-0.5"
          >
            {(["30D", "90D", "Etapa"] as const).map((option) => {
              const selected = range === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setRange(option)}
                  className={`rounded-full px-3.5 py-1 text-[12px] font-semibold transition-colors ${
                    selected ? "bg-surface-card text-text-primary shadow-xs" : "text-text-secondary"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[9.5px] font-semibold text-text-muted">
              Ilustrativo
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-canvas text-text-secondary"
              aria-hidden="true"
            >
              <ExpandArrowsIcon className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-stretch gap-2">
          <div
            className="relative flex-1"
            style={{ height: `${chartHeight}px` }}
            role="img"
            aria-label="Tendencia ilustrativa de peso corporal y objetivo"
          >
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-surface-subtle"
              style={{ top: `${toYPct(75)}%` }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-surface-subtle"
              style={{ top: `${toYPct(73.5)}%` }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-domain-nutrition"
              style={{ top: `${goalLineYPct}%` }}
              aria-hidden="true"
            />

            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible"
              aria-hidden="true"
            >
              <polyline
                fill="none"
                stroke="var(--color-domain-running)"
                strokeWidth="2.4"
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={trendPolyline}
              />
            </svg>

            <div
              className="relative grid h-full"
              style={{ gridTemplateColumns: `repeat(${chartPoints.length}, minmax(0, 1fr))` }}
            >
              {chartPoints.map((pt) => (
                <div
                  key={pt.isoDate}
                  data-testid="weight-point"
                  data-iso-date={pt.isoDate}
                  data-today={pt.isToday ? "true" : undefined}
                  title={`${pt.shortDateLabel}: ${formatEsOneDecimal(pt.trend)} kg (ilustrativo)`}
                  className="relative h-full"
                >
                  <span
                    className="absolute left-1/2 h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-text-tertiary"
                    style={{ top: `${toYPct(pt.raw)}%` }}
                  />
                  {pt.isToday && (
                    <span
                      className="absolute left-1/2 h-[9px] w-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-domain-running ring-2 ring-surface-card"
                      style={{ top: `${toYPct(pt.trend)}%` }}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          <div
            className="tabular-nums relative w-8 shrink-0 text-right text-[10px] font-medium"
            style={{ height: `${chartHeight}px` }}
            aria-hidden="true"
          >
            <span
              className="absolute right-0 -translate-y-1/2 leading-none text-text-muted"
              style={{ top: `${toYPct(75)}%` }}
            >
              75,0
            </span>
            <span
              className="absolute right-0 -translate-y-1/2 leading-none text-text-muted"
              style={{ top: `${toYPct(73.5)}%` }}
            >
              73,5
            </span>
            <span
              className="absolute right-0 -translate-y-1/2 leading-none font-bold text-domain-nutrition-ink"
              style={{ top: `${goalLineYPct}%` }}
            >
              {formatEsOneDecimal(goalKg)}
            </span>
          </div>
        </div>

        <div className="mt-1.5 flex items-center gap-2">
          <div className="flex flex-1 items-center justify-between text-[10.5px] font-medium text-text-muted">
            <span data-testid="weight-axis-start" data-iso-date={startSlot?.isoDate}>
              {startSlot?.shortDateLabel}
            </span>
            <span data-testid="weight-axis-mid" data-iso-date={midSlot?.isoDate}>
              {midSlot?.shortDateLabel}
            </span>
            <span
              data-testid="weight-axis-end"
              data-iso-date={endSlot?.isoDate}
              aria-current="date"
              className="font-bold text-text-primary"
            >
              {endSlot?.shortDateLabel} · Hoy
            </span>
          </div>
          <div className="w-8 shrink-0" aria-hidden="true" />
        </div>
      </section>

      {/* Progreso de etapa card */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-bold text-text-primary">
            Progreso de etapa · {goalCfg.label}
          </h2>
          <button
            type="button"
            onClick={() => setShowGoalModal(true)}
            className="inline-flex items-center gap-0.5 text-[12.5px] font-semibold text-domain-running-ink hover:opacity-75"
          >
            Editar meta
            <ChevronRightIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2 flex items-baseline gap-2.5">
          <span className="tabular-nums text-[24px] font-extrabold leading-none text-domain-nutrition-ink">
            {progressPct}%
          </span>
          <span className="text-[12px] font-medium text-text-secondary">
            ~5 semanas restantes · Ilustrativo
          </span>
        </div>

        <div className="mt-2.5 h-[8px] w-full overflow-hidden rounded-full bg-border-hairline">
          <div
            className="h-full rounded-full bg-domain-nutrition"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="tabular-nums mt-2 flex items-center justify-between text-[11.5px]">
          <span className="text-text-muted">Inicio {formatEsOneDecimal(startKg)} kg</span>
          <span className="font-semibold text-domain-nutrition-ink">
            {lostKg >= 0
              ? `−${formatEsOneDecimal(lostKg)}`
              : `+${formatEsOneDecimal(Math.abs(lostKg))}`}{" "}
            kg logrados
          </span>
          <span className="font-bold text-text-primary">Meta {formatEsOneDecimal(goalKg)} kg</span>
        </div>
      </section>

      {/* Composición corporal 2x2 grid */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[14.5px] font-bold text-text-primary">Composición corporal</h2>
          <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold text-text-muted">
            Ilustrativo
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[14px] bg-surface-subtle p-3">
            <p className="text-[11.5px] font-semibold text-domain-strength-ink">% Grasa corporal</p>
            <p className="tabular-nums mt-1 text-[20px] font-extrabold leading-none text-text-primary">
              {formatEsOneDecimal(latest.bodyFatPct)} %
            </p>
            <p className="mt-1 text-[11px] text-text-secondary">
              {formatEsOneDecimal(fatMassKg)} kg · Saludable
            </p>
          </div>

          <div className="rounded-[14px] bg-surface-subtle p-3">
            <p className="text-[11.5px] font-semibold text-domain-nutrition-ink">Masa magra</p>
            <p className="tabular-nums mt-1 text-[20px] font-extrabold leading-none text-text-primary">
              {formatEsOneDecimal(leanMassKg)} kg
            </p>
            <p className="mt-1 text-[11px] font-medium text-domain-nutrition-ink">
              Estable (−0,1 kg)
            </p>
          </div>

          <div className="rounded-[14px] bg-surface-subtle p-3">
            <p className="text-[11.5px] font-semibold text-text-secondary">
              IMC ({formatEsOneDecimal(weightIllustrative.heightM)} m)
            </p>
            <p className="tabular-nums mt-1 text-[20px] font-extrabold leading-none text-text-primary">
              {formatEsOneDecimal(bmi)}
            </p>
            <p className="mt-1 text-[11px] text-text-secondary">kg/m² · Normal</p>
          </div>

          <div className="rounded-[14px] bg-surface-subtle p-3">
            <p className="text-[11.5px] font-semibold text-domain-running-ink">Agua corporal</p>
            <p className="tabular-nums mt-1 text-[20px] font-extrabold leading-none text-text-primary">
              {formatEsOneDecimal(weightIllustrative.bodyWaterPct)} %
            </p>
            <p className="mt-1 text-[11px] text-text-secondary">
              {formatEsOneDecimal(weightIllustrative.bodyWaterKg)} kg · Normal
            </p>
          </div>
        </div>
      </section>

      {/* Historial reciente */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-[14.5px] font-bold text-text-primary">Historial reciente</h2>
          <button
            type="button"
            onClick={() => setShowLogModal(true)}
            className="text-[12px] font-semibold text-domain-running-ink hover:opacity-75"
          >
            Registrar peso
          </button>
        </div>

        <ul className="divide-y divide-border-hairline">
          {weightEntries.map((entry) => (
            <li
              key={entry.id}
              className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
            >
              <div className="min-w-0">
                <span className="tabular-nums text-[13.5px] font-bold text-text-primary">
                  {formatEsOneDecimal(entry.weightKg)} kg
                </span>
                <span className="ml-2 text-[11.5px] text-text-secondary">
                  {formatEsOneDecimal(entry.bodyFatPct)} % grasa · {entry.source}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-[11.5px] font-medium text-text-muted">{entry.dateLabel}</span>
                {weightEntries.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Borrar registro de ${formatEsOneDecimal(entry.weightKg)} kg`}
                    onClick={() => deleteWeightEntry(entry.id)}
                    className="rounded-full px-1.5 py-0.5 text-[10.5px] font-medium text-text-muted hover:bg-macro-protein/10 hover:text-macro-protein"
                  >
                    Borrar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>

      {showLogModal && (
        <WeightLogModal
          initialWeightKg={latest.weightKg}
          initialBodyFatPct={latest.bodyFatPct}
          onClose={() => setShowLogModal(false)}
        />
      )}

      {showGoalModal && <NutritionGoalModal onClose={() => setShowGoalModal(false)} />}
    </div>
  );
}
