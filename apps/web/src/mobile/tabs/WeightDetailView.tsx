import { useState } from "react";
import { DASHBOARD_NETWORK_ERROR_MESSAGE } from "../data";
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

  // Weight & body composition are not returned by GET /users/{id}/dashboard (explicitly typed illustrative).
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

  // Trend chart data
  const chartPoints =
    range === "30D"
      ? [
          { x: 14, trend: 74.6, raw: 74.5 },
          { x: 52, trend: 74.4, raw: 74.3 },
          { x: 92, trend: 74.2, raw: 74.5 },
          { x: 130, trend: 74.0, raw: 73.9 },
          { x: 170, trend: 73.8, raw: 73.7 },
          { x: 210, trend: 73.6, raw: 73.9 },
          { x: 250, trend: 73.45, raw: 73.4 },
          { x: 282, trend: trendKg, raw: latest.weightKg },
        ]
      : range === "90D"
        ? [
            { x: 14, trend: 75.8, raw: 76.0 },
            { x: 52, trend: 75.4, raw: 75.2 },
            { x: 92, trend: 75.0, raw: 75.1 },
            { x: 130, trend: 74.6, raw: 74.7 },
            { x: 170, trend: 74.2, raw: 74.1 },
            { x: 210, trend: 73.9, raw: 74.0 },
            { x: 250, trend: 73.6, raw: 73.5 },
            { x: 282, trend: trendKg, raw: latest.weightKg },
          ]
        : [
            { x: 14, trend: 76.2, raw: 76.2 },
            { x: 52, trend: 75.6, raw: 75.8 },
            { x: 92, trend: 75.1, raw: 75.0 },
            { x: 130, trend: 74.7, raw: 74.8 },
            { x: 170, trend: 74.3, raw: 74.2 },
            { x: 210, trend: 73.9, raw: 73.8 },
            { x: 250, trend: 73.6, raw: 73.5 },
            { x: 282, trend: trendKg, raw: latest.weightKg },
          ];

  const minVal = 71.5;
  const maxVal = 76.4;
  const svgH = 114;
  const toY = (v: number) =>
    10 + ((maxVal - Math.min(maxVal, Math.max(minVal, v))) / (maxVal - minVal)) * (svgH - 20);
  const trendPolyline = chartPoints.map((p) => `${p.x},${toY(p.trend).toFixed(1)}`).join(" ");
  const goalLineY = toY(goalKg);
  const lastPt = chartPoints[chartPoints.length - 1];

  return (
    <div data-testid="weight-detail-view" className="space-y-3 pb-2">
      <DetailBackBar
        backLabel={backLabel}
        title="Peso y composición"
        rightContent={
          <button
            type="button"
            onClick={() => setShowLogModal(true)}
            className="text-[14px] font-semibold text-[#005EC4] transition-opacity hover:opacity-75"
          >
            + Registrar
          </button>
        }
        onBack={() => setDetail(null)}
      />

      {/* Hero weight readout */}
      <div className="px-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C6C72]">
          TENDENCIA ACTUAL
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <p
            data-testid="weight-detail-hero"
            className="tabular-nums text-[38px] font-extrabold leading-none tracking-tight text-text-primary"
          >
            {formatEsOneDecimal(trendKg)}
            <span className="ml-1.5 text-[18px] font-medium text-[#6C6C72]">kg</span>
          </p>
          <span className="rounded-full bg-[#E8F8EE] px-3 py-1 text-[12px] font-semibold text-[#157A34]">
            −0,30 kg/sem
          </span>
        </div>
        <p className="mt-1.5 text-[12.5px] font-medium text-[#5A5A60]">
          Última báscula: {formatEsOneDecimal(latest.weightKg)} kg · {latest.dateLabel} ·{" "}
          {latest.source}
        </p>
      </div>

      {/* Trend Chart card */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Rango temporal de peso"
            className="inline-flex rounded-full bg-[#E5E5EA] p-0.5"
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
                    selected ? "bg-white text-text-primary shadow-xs" : "text-[#5A5A60]"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F2F7] text-[#5A5A60]"
            aria-hidden="true"
          >
            <ExpandArrowsIcon className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="mt-3 flex items-stretch gap-2">
          <div className="flex-1">
            <svg
              viewBox={`0 0 294 ${svgH}`}
              className="h-[114px] w-full overflow-visible"
              role="img"
              aria-label="Tendencia de peso corporal y objetivo"
            >
              <line x1="0" y1={toY(75)} x2="290" y2={toY(75)} stroke="#EFEFF4" strokeWidth="1" />
              <line
                x1="0"
                y1={toY(73.5)}
                x2="290"
                y2={toY(73.5)}
                stroke="#EFEFF4"
                strokeWidth="1"
              />
              <line
                x1="0"
                y1={goalLineY}
                x2="290"
                y2={goalLineY}
                stroke="#24A148"
                strokeDasharray="3 4"
                strokeWidth="1.4"
              />

              {/* Individual scale readings */}
              {chartPoints.map((pt) => (
                <circle key={pt.x} cx={pt.x} cy={toY(pt.raw)} r="2.7" fill="#AEAEB2" />
              ))}

              {/* Smooth trend line */}
              <polyline
                fill="none"
                stroke="#007AFF"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={trendPolyline}
              />

              {lastPt && (
                <circle
                  cx={lastPt.x}
                  cy={toY(lastPt.trend)}
                  r="4.5"
                  fill="#007AFF"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              )}
            </svg>
          </div>

          <div
            className="tabular-nums flex w-8 flex-col justify-between py-1 text-right text-[10px] font-medium"
            aria-hidden="true"
          >
            <span className="text-[#8E8E93]">75,0</span>
            <span className="text-[#8E8E93]">73,5</span>
            <span className="font-bold text-[#157A34]">72,0</span>
          </div>
        </div>

        <div className="mt-1 flex items-center justify-between pr-9 text-[11px] font-medium text-[#6C6C72]">
          <span>29 oct</span>
          <span>13 nov</span>
          <span className="font-bold text-text-primary">Hoy</span>
        </div>
      </section>

      {/* Progreso de etapa card */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-bold text-text-primary">
            Progreso de etapa · {goalCfg.label}
          </h2>
          <button
            type="button"
            onClick={() => setShowGoalModal(true)}
            className="inline-flex items-center gap-0.5 text-[12.5px] font-semibold text-[#005EC4] hover:opacity-75"
          >
            Editar meta
            <ChevronRightIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2 flex items-baseline gap-2.5">
          <span className="tabular-nums text-[24px] font-extrabold leading-none text-[#157A34]">
            {progressPct}%
          </span>
          <span className="text-[12px] font-medium text-[#5A5A60]">
            ~5 semanas restantes · 30 dic
          </span>
        </div>

        <div className="mt-2.5 h-[8px] w-full overflow-hidden rounded-full bg-[#E5E5EA]">
          <div className="h-full rounded-full bg-[#24A148]" style={{ width: `${progressPct}%` }} />
        </div>

        <div className="tabular-nums mt-2 flex items-center justify-between text-[11.5px]">
          <span className="text-[#6C6C72]">Inicio 76,2 kg</span>
          <span className="font-semibold text-[#157A34]">
            {lostKg >= 0
              ? `−${formatEsOneDecimal(lostKg)}`
              : `+${formatEsOneDecimal(Math.abs(lostKg))}`}{" "}
            kg logrados
          </span>
          <span className="font-bold text-text-primary">Meta 72,0 kg</span>
        </div>
      </section>

      {/* Composición corporal 2x2 grid */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[14.5px] font-bold text-text-primary">Composición corporal</h2>
          <span className="text-[11.5px] font-medium text-[#6C6C72]">Báscula inteligente</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[16px] bg-[#F5F5F9] p-3">
            <p className="text-[11.5px] font-semibold text-[#B54708]">% Grasa corporal</p>
            <p className="tabular-nums mt-1 text-[20px] font-extrabold leading-none text-text-primary">
              {formatEsOneDecimal(latest.bodyFatPct)}%
            </p>
            <p className="mt-1 text-[11px] text-[#5A5A60]">
              {formatEsOneDecimal(fatMassKg)} kg · Saludable
            </p>
          </div>

          <div className="rounded-[16px] bg-[#F5F5F9] p-3">
            <p className="text-[11.5px] font-semibold text-[#157A34]">Masa magra</p>
            <p className="tabular-nums mt-1 text-[20px] font-extrabold leading-none text-text-primary">
              {formatEsOneDecimal(leanMassKg)} kg
            </p>
            <p className="mt-1 text-[11px] font-medium text-[#157A34]">Estable (−0,1 kg)</p>
          </div>

          <div className="rounded-[16px] bg-[#F5F5F9] p-3">
            <p className="text-[11.5px] font-semibold text-[#5A5A60]">IMC (1,78 m)</p>
            <p className="tabular-nums mt-1 text-[20px] font-extrabold leading-none text-text-primary">
              {formatEsOneDecimal(bmi)}
            </p>
            <p className="mt-1 text-[11px] text-[#5A5A60]">kg/m² · Normal</p>
          </div>

          <div className="rounded-[16px] bg-[#F5F5F9] p-3">
            <p className="text-[11.5px] font-semibold text-[#005EC4]">Agua corporal</p>
            <p className="tabular-nums mt-1 text-[20px] font-extrabold leading-none text-text-primary">
              61,4%
            </p>
            <p className="mt-1 text-[11px] text-[#5A5A60]">45,1 kg · Normal</p>
          </div>
        </div>
      </section>

      {/* Historial reciente */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-[14.5px] font-bold text-text-primary">Historial reciente</h2>
          <button
            type="button"
            onClick={() => setShowLogModal(true)}
            className="text-[12px] font-semibold text-[#005EC4] hover:opacity-75"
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
                <span className="ml-2 text-[11.5px] text-[#5A5A60]">
                  {formatEsOneDecimal(entry.bodyFatPct)}% grasa · {entry.source}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-[11.5px] font-medium text-[#6C6C72]">{entry.dateLabel}</span>
                {weightEntries.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Borrar registro de ${formatEsOneDecimal(entry.weightKg)} kg`}
                    onClick={() => deleteWeightEntry(entry.id)}
                    className="rounded-full px-1.5 py-0.5 text-[10.5px] font-medium text-[#8E8E93] hover:bg-[#FDECEC] hover:text-[#C41E16]"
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
