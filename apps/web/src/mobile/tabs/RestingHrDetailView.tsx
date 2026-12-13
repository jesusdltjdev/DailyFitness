import { useState } from "react";
import { DASHBOARD_NETWORK_ERROR_MESSAGE } from "../data";
import { useMockStore } from "../MockStoreContext";
import { isDemoScenario, MOBILE_AI_NOTICE } from "../types";
import {
  DashboardErrorCard,
  DashboardLoadingCard,
  DetailBackBar,
  ExpandArrowsIcon,
} from "./tabShared";

const RHR_7D_FALLBACK = [
  { key: "S", day: "S", val: 49, isToday: false },
  { key: "D", day: "D", val: 51, isToday: false },
  { key: "L", day: "L", val: 50, isToday: false },
  { key: "M", day: "M", val: 48.5, isToday: false },
  { key: "X", day: "X", val: 50, isToday: false },
  { key: "J", day: "J", val: 50.5, isToday: false },
  { key: "Hoy", day: "Hoy", val: 49, isToday: true },
] as const;

export function RestingHrDetailView() {
  const { state, setDetail, reloadDashboard } = useMockStore();
  const { activeScenarioId, profile, dashboard, dashboardStatus, dashboardError } = state;
  const { health } = profile;
  const [range, setRange] = useState<"7D" | "30D">("7D");
  const isDemo = isDemoScenario(activeScenarioId);

  if (isDemo && dashboardStatus === "error") {
    return (
      <div data-testid="resting-hr-detail-view" className="space-y-3 pb-2">
        <DetailBackBar backLabel="Salud" title="FC en reposo" onBack={() => setDetail(null)} />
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
      <div data-testid="resting-hr-detail-view" className="space-y-3 pb-2">
        <DetailBackBar backLabel="Salud" title="FC en reposo" onBack={() => setDetail(null)} />
        <DashboardLoadingCard sectionLabel="FC en reposo" />
      </div>
    );
  }

  const todayBpm = dashboard ? dashboard.restingHr.todayBpm.value : health.restingHrBpm;
  const statusLabel = dashboard ? dashboard.restingHr.statusLabel.value : "En rango basal";
  const isAlert = dashboard
    ? dashboard.restingHr.tone.value === "alert"
    : profile.accentTone === "hr";
  const typicalRange = dashboard ? dashboard.restingHr.typicalRangeBpm.value : [47, 52];
  const nocturnalAvg = dashboard
    ? dashboard.restingHr.illustrativeNocturnalAvgBpm.value
    : health.restingHrBpm + 2;
  const hrr1Min = dashboard ? dashboard.restingHr.illustrativeHrr1Min.value : -34;

  const rawApiSeries = dashboard
    ? range === "30D"
      ? dashboard.restingHr.series14d.value
      : dashboard.restingHr.series7d.value
    : [];
  const validApiSeries = rawApiSeries
    .filter((pt): pt is typeof pt & { bpm: number } => pt.bpm != null)
    .map((pt) => ({
      key: pt.isoDate,
      day: pt.label,
      val: pt.bpm,
      isToday: pt.isToday,
    }));

  const series = validApiSeries.length > 0 ? validApiSeries : RHR_7D_FALLBACK;

  const width = 286;
  const height = 104;
  const vals = series.map((pt) => pt.val);
  const minVal = Math.max(35, Math.floor(Math.min(...vals) - 4));
  const maxVal = Math.ceil(Math.max(...vals) + 4);
  const span = Math.max(6, maxVal - minVal);
  const toY = (v: number) =>
    10 + ((maxVal - Math.min(maxVal, Math.max(minVal, v))) / span) * (height - 20);

  const bandLow = typicalRange?.[0] ?? minVal + 2;
  const bandHigh = typicalRange?.[1] ?? maxVal - 2;
  const bandTop = toY(bandHigh);
  const bandBottom = toY(bandLow);
  const midTick = Math.round((minVal + maxVal) / 2);

  const denom = Math.max(1, series.length - 1);
  const coords = series.map((pt, idx) => ({
    ...pt,
    x: 18 + (idx / denom) * (width - 36),
    y: toY(pt.val),
  }));
  const polyline = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const showAllLabels = coords.length <= 7;

  return (
    <div data-testid="resting-hr-detail-view" className="space-y-3 pb-2">
      <DetailBackBar backLabel="Salud" title="FC en reposo" onBack={() => setDetail(null)} />

      {/* Hero metric block (API) */}
      <div className="px-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C6C72]">
          FRECUENCIA CARDÍACA EN REPOSO
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <p className="tabular-nums text-[38px] font-extrabold leading-none tracking-tight text-text-primary">
            {todayBpm != null ? todayBpm : "—"}
            <span className="ml-1.5 text-[18px] font-medium text-[#6C6C72]">lpm</span>
          </p>
          <span
            className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
              isAlert ? "bg-[#FDECEC] text-[#C41E16]" : "bg-[#E8F8EE] text-[#157A34]"
            }`}
          >
            {statusLabel}
          </span>
        </div>
        <p className="mt-1.5 text-[12.5px] font-medium text-[#5A5A60]">
          Rango 14 días: {typicalRange ? `${typicalRange[0]}–${typicalRange[1]} lpm` : "—"} ·{" "}
          {isAlert ? "Pulso por encima de basal" : "Tendencia estable"}
        </p>
      </div>

      {/* Main SVG curve card (API) */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Rango temporal de FC en reposo"
            className="inline-flex rounded-full bg-[#E5E5EA] p-0.5"
          >
            {(["7D", "30D"] as const).map((option) => {
              const selected = range === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setRange(option)}
                  className={`rounded-full px-4 py-1 text-[12px] font-semibold transition-colors ${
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
              viewBox={`0 0 ${width} ${height}`}
              className="h-[104px] w-full overflow-visible"
              role="img"
              aria-label="Evolución de frecuencia cardíaca en reposo"
            >
              <line x1="0" y1="10" x2={width} y2="10" stroke="#E5E5EA" strokeWidth="1" />
              <line
                x1="0"
                y1={height - 10}
                x2={width}
                y2={height - 10}
                stroke="#E5E5EA"
                strokeWidth="1"
              />

              <rect
                x="0"
                y={bandTop}
                width={width}
                height={Math.max(18, bandBottom - bandTop)}
                rx="6"
                fill="#FDECEC"
                opacity="0.72"
              />

              <polyline
                fill="none"
                stroke="#E0244D"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polyline}
              />

              {coords.map((pt) => (
                <circle
                  key={pt.key}
                  cx={pt.x}
                  cy={pt.y}
                  r={pt.isToday ? 4.2 : 3.2}
                  fill="#E0244D"
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                />
              ))}
            </svg>
          </div>

          <div
            className="tabular-nums flex w-6 flex-col justify-between py-1 text-right text-[10px] font-medium"
            aria-hidden="true"
          >
            <span className="text-[#8E8E93]">{maxVal}</span>
            <span className="font-bold text-[#D7193C]">{midTick}</span>
            <span className="text-[#8E8E93]">{minVal}</span>
          </div>
        </div>

        {showAllLabels ? (
          <div
            className="mt-1 grid pr-8 text-center text-[11px]"
            style={{ gridTemplateColumns: `repeat(${coords.length}, minmax(0, 1fr))` }}
          >
            {coords.map((pt) => (
              <span
                key={pt.key}
                className={
                  pt.isToday ? "font-bold text-text-primary" : "font-medium text-[#6C6C72]"
                }
              >
                {pt.day}
              </span>
            ))}
          </div>
        ) : (
          <div className="mt-1 flex items-center justify-between pr-8 text-[10.5px] font-medium text-[#6C6C72]">
            <span>{coords[0]?.day}</span>
            <span>{coords[Math.floor(coords.length / 2)]?.day}</span>
            <span className="font-bold text-text-primary">{coords.at(-1)?.day ?? "Hoy"}</span>
          </div>
        )}
      </section>

      {/* 3-column metrics strip (API todayBpm; nocturnalAvg & HRR 1 min illustrative) */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="grid grid-cols-3 divide-x divide-border-hairline">
          <div className="pr-2">
            <p className="whitespace-nowrap text-[10.5px] font-medium text-[#6C6C72]">FC reposo</p>
            <p className="tabular-nums mt-1.5 text-[23px] font-extrabold leading-none text-text-primary">
              {todayBpm != null ? todayBpm : "—"}
            </p>
            <p className="mt-1 text-[11px] text-[#5A5A60]">lpm hoy</p>
          </div>
          <div className="px-2.5">
            <p className="whitespace-nowrap text-[10.5px] font-medium text-[#6C6C72]">
              Media nocturna
            </p>
            <p className="tabular-nums mt-1.5 text-[23px] font-extrabold leading-none text-text-primary">
              {nocturnalAvg}
            </p>
            <p className="mt-1 text-[11px] text-[#5A5A60]">lpm en sueño</p>
          </div>
          <div className="pl-2.5">
            <p className="whitespace-nowrap text-[10.5px] font-medium text-[#6C6C72]">
              Recup. 1 min
            </p>
            <p className="tabular-nums mt-1.5 text-[23px] font-extrabold leading-none text-[#157A34]">
              {hrr1Min}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-[#157A34]">lpm (HRR)</p>
          </div>
        </div>
      </section>

      {/* Interpretación fisiológica */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <h2 className="text-[14.5px] font-bold text-text-primary">Interpretación fisiológica</h2>
        <p className="mt-0.5 text-[12px] text-[#5A5A60]">
          Factores que elevan tu pulso basal (+4–6 lpm):
        </p>

        <div className="mt-3 space-y-2.5">
          <div className="rounded-[16px] bg-[#F2F2F7] p-3">
            <p className="text-[12.5px] font-bold text-text-primary">
              1. Carga acumulada sin descarga
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-[#5A5A60]">
              Suele acompañarse de VHR baja y sensación de piernas pesadas.
            </p>
          </div>

          <div className="rounded-[16px] bg-[#F2F2F7] p-3">
            <p className="text-[12.5px] font-bold text-text-primary">
              2. Sueño corto o cena tardía
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-[#5A5A60]">
              Retrasa la caída del pulso durante la primera mitad de la noche.
            </p>
          </div>

          <div className="rounded-[16px] bg-[#FDECEC] p-3">
            <p className="text-[12.5px] font-bold text-[#C41E16]">
              3. Alcohol o inicio de infección
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-[#5A5A60]">
              Si 2 o más constantes salen de rango, prioriza rodaje suave o descanso.
            </p>
          </div>
        </div>
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
    </div>
  );
}
