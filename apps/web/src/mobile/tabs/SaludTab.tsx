import {
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  type DashboardDailyLoadPoint,
  type DashboardRhrPoint,
  type MetricTone,
} from "../data";
import { useMockStore } from "../MockStoreContext";
import { isDemoScenario, MOBILE_AI_NOTICE } from "../types";
import { HrvRangeBandChart, SleepSevenDayChart } from "./SaludCharts";
import {
  BoltIcon,
  ChevronRightIcon,
  DashboardErrorCard,
  DashboardLoadingCard,
  formatDecimalEs,
  formatNumberEs,
  HeartOutlineIcon,
  HeartPulseIcon,
  MoonIcon,
  ScaleIcon,
  StepsIcon,
  TrendUpIcon,
} from "./tabShared";

function toneBadgeClass(tone: MetricTone): string {
  if (tone === "alert") return "bg-[#FDECEC] text-[#C41E16]";
  if (tone === "caution") return "bg-[#FFF2E6] text-[#B54708]";
  return "bg-[#E9F8EE] text-[#157A34]";
}

function DailyLoadSparkline({
  series,
  isAlert,
}: {
  series: readonly DashboardDailyLoadPoint[];
  isAlert: boolean;
}) {
  const width = 280;
  const height = 68;
  const padX = 14;
  const padY = 10;
  const maxVal = Math.max(100, ...series.map((item) => item.loadAu));
  const denom = Math.max(1, series.length - 1);

  const points = series.map((item, index) => {
    const x = padX + (index / denom) * (width - padX * 2);
    const ratio = item.loadAu / maxVal;
    const y = height - padY - ratio * (height - padY * 2);
    return { x, y, item };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPoints = `${padX},${height - padY} ${polyline} ${width - padX},${height - padY}`;
  const strokeColor = isAlert ? "#E0244D" : "#007AFF";
  const fillColor = isAlert ? "rgba(224, 36, 77, 0.12)" : "rgba(0, 122, 255, 0.12)";

  return (
    <div className="mt-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[68px] w-full overflow-visible"
        role="img"
        aria-label="Tendencia de carga y ACWR de los últimos 7 días"
      >
        <polygon points={areaPoints} fill={fillColor} />
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {points.map((point) => (
          <circle
            key={point.item.isoDate}
            cx={point.x}
            cy={point.y}
            r={point.item.isToday ? 4 : 2.5}
            fill={point.item.isToday ? strokeColor : "#FFFFFF"}
            stroke={strokeColor}
            strokeWidth={point.item.isToday ? 2 : 1.5}
          />
        ))}
      </svg>
      <div
        className="mt-1 grid text-center text-[10px] font-semibold"
        style={{ gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))` }}
      >
        {series.map((item) => (
          <span key={item.isoDate} className={item.isToday ? "text-[#005EC4]" : "text-[#6C6C72]"}>
            {item.day}
          </span>
        ))}
      </div>
    </div>
  );
}

function MiniRhrSparkline({ series }: { series: readonly DashboardRhrPoint[] }) {
  const valid = series.filter(
    (pt): pt is DashboardRhrPoint & { bpm: number } => pt.bpm != null && Number.isFinite(pt.bpm),
  );
  if (valid.length < 2) {
    return null;
  }
  const minBpm = Math.min(...valid.map((p) => p.bpm)) - 2;
  const maxBpm = Math.max(...valid.map((p) => p.bpm)) + 2;
  const span = Math.max(4, maxBpm - minBpm);
  const denom = Math.max(1, valid.length - 1);
  const coords = valid.map((pt, idx) => {
    const x = 4 + (idx / denom) * 120;
    const y = 4 + ((maxBpm - pt.bpm) / span) * 16;
    return { x, y };
  });
  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const last = coords.at(-1);

  return (
    <svg viewBox="0 0 128 24" className="mt-2 h-[22px] w-full overflow-visible" aria-hidden="true">
      <polygon points={`2,22 ${polyline} 124,22`} fill="rgba(224,36,77,0.1)" />
      <polyline
        fill="none"
        stroke="#E0244D"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyline}
      />
      {last && <circle cx={last.x} cy={last.y} r="2.8" fill="#E0244D" />}
    </svg>
  );
}

export function SaludTab() {
  const { state, setDetail, reloadDashboard } = useMockStore();
  const { activeScenarioId, profile, weightEntries, dashboard, dashboardStatus, dashboardError } =
    state;
  const isDemo = isDemoScenario(activeScenarioId);

  const latestWeight = weightEntries[0]?.weightKg ?? 73.2;
  const trendWeight = Math.round((latestWeight + 0.2) * 10) / 10;
  const trendWeightLabel = new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(trendWeight);

  return (
    <div className="space-y-3 pb-2">
      {/* Header */}
      <header className="flex items-baseline justify-between gap-2 pt-0.5">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-text-primary">
          Salud
        </h1>
        {(!isDemo || dashboardStatus === "ready") && (
          <span className="text-[13px] font-medium text-[#6C6C72]">
            {dashboard ? dashboard.headerDateShort.value : "Día 1"}
          </span>
        )}
      </header>

      {profile.isColdStart ? (
        <section className="space-y-2 rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <h2 className="text-[15px] font-bold text-text-primary">Salud en calibración inicial</h2>
          <p className="text-[12px] leading-relaxed text-[#5A5A60]">
            Todavía no hay noches registradas. A medida que lleguen tus primeras 7 noches se
            calibrarán tu sueño, VHR y frecuencia cardíaca en reposo.
          </p>
          <p className="border-t border-border-hairline pt-2 text-[10px] text-text-muted">
            {MOBILE_AI_NOTICE}
          </p>
        </section>
      ) : dashboardStatus === "error" ? (
        <DashboardErrorCard
          errorMessage={dashboardError ?? DASHBOARD_NETWORK_ERROR_MESSAGE}
          onRetry={() => {
            void reloadDashboard();
          }}
        />
      ) : dashboardStatus !== "ready" || !dashboard ? (
        <DashboardLoadingCard sectionLabel="Salud" />
      ) : (
        (() => {
          const restScore = dashboard.fitness.rest.value;
          const restWeightPct = Math.round(dashboard.fitness.weights.value.rest * 100);
          const isAlert =
            dashboard.hrv.tone.value === "alert" || dashboard.load.tone.value === "alert";
          const hrvBadgeClass = toneBadgeClass(dashboard.hrv.tone.value);
          const fitnessBadgeClass = toneBadgeClass(dashboard.fitness.tone.value);
          const loadBadgeClass = toneBadgeClass(dashboard.load.tone.value);
          const extras = dashboard.illustrativeHealthExtras;
          const stepsPct = Math.min(
            100,
            Math.round((extras.stepsCount.value / Math.max(1, extras.stepsGoal.value)) * 100),
          );

          return (
            <>
              {/* Card 1: Fitness Score · Descanso pill (API) */}
              <button
                type="button"
                onClick={() => setDetail("sleep_detail")}
                className="flex w-full items-center justify-between gap-3 rounded-[20px] bg-white px-3.5 py-3 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="tabular-nums flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFEFFE] text-[15px] font-extrabold text-[#4340B8]">
                    {restScore != null ? restScore : "—"}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-bold text-text-primary">
                      Fitness Score · Descanso
                    </p>
                    <p className="tabular-nums text-[11.5px] font-medium text-[#6C6C72]">
                      {restScore != null ? `${restScore}/100` : "Sin datos"} · Peso {restWeightPct}%
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${fitnessBadgeClass}`}
                  >
                    {dashboard.fitness.statusLabel.value}
                  </span>
                  <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
                </div>
              </button>

              {/* Card 2: Sueño · 7 días (API) -> pushes SleepDetailView */}
              <button
                type="button"
                onClick={() => setDetail("sleep_detail")}
                className="w-full rounded-[24px] bg-white p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[#4340B8]">
                    <MoonIcon className="h-4 w-4" />
                    <h2 className="text-[13.5px] font-bold">Sueño · 7 días</h2>
                  </div>
                  <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-[#6C6C72]">
                    {dashboard.sleep.avg7dLabel.value}
                    <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="tabular-nums text-[28px] font-extrabold leading-none tracking-tight text-text-primary">
                    {dashboard.sleep.durationLabel.value}
                  </p>
                  <span className="rounded-full bg-[#EFEFFE] px-3 py-1 text-[11.5px] font-semibold text-[#4340B8]">
                    {dashboard.sleep.efficiencyLabel.value}
                  </span>
                </div>

                <SleepSevenDayChart
                  bars={dashboard.sleep.sevenDayBars.value}
                  targetHours={dashboard.sleep.targetHours.value}
                />
              </button>

              {/* Card 3: Variabilidad (VHR) (API) -> pushes HrvDetailView */}
              <button
                type="button"
                onClick={() => setDetail("hrv_detail")}
                className="w-full rounded-[24px] bg-white p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[#005EC4]">
                    <HeartPulseIcon className="h-4 w-4" />
                    <h2 className="text-[13.5px] font-bold">Variabilidad (VHR)</h2>
                  </div>
                  <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-[#6C6C72]">
                    {dashboard.hrv.basalLabel.value}
                    <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="tabular-nums text-[28px] font-extrabold leading-none tracking-tight text-text-primary">
                    {dashboard.hrv.todayMs.value != null ? dashboard.hrv.todayMs.value : "—"}
                    <span className="ml-1 text-[14px] font-medium text-[#6C6C72]">ms</span>
                  </p>
                  <span
                    className={`rounded-full px-3 py-1 text-[11.5px] font-semibold ${hrvBadgeClass}`}
                  >
                    {dashboard.hrv.statusLabel.value}
                  </span>
                </div>

                <HrvRangeBandChart
                  range="7D"
                  isVeto={dashboard.hrv.tone.value === "alert"}
                  basalLabel={dashboard.hrv.basalLabel.value}
                  basalRangeMs={dashboard.hrv.basalRangeMs.value}
                  apiPoints={dashboard.hrv.series7d.value}
                />
              </button>

              {/* 2-col row: FC en reposo (API) & Sistema SNC (illustrative gauge) */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDetail("resting_hr_detail")}
                  className="rounded-[22px] bg-white p-3.5 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
                >
                  <div className="flex items-center justify-between text-[#BE183D]">
                    <span className="inline-flex items-center gap-1 text-[12.5px] font-bold">
                      <HeartOutlineIcon className="h-3.5 w-3.5" />
                      FC en reposo
                    </span>
                    <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
                  </div>
                  <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
                    {dashboard.restingHr.todayBpm.value != null
                      ? dashboard.restingHr.todayBpm.value
                      : "—"}{" "}
                    <span className="text-[12px] font-medium text-[#6C6C72]">lpm</span>
                  </p>
                  <p className="mt-1 text-[11px] text-[#5A5A60]">
                    {dashboard.restingHr.statusLabel.value}
                  </p>
                  <MiniRhrSparkline series={dashboard.restingHr.series7d.value} />
                </button>

                <section className="rounded-[22px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                  <div className="flex items-center gap-1 text-[12.5px] font-bold text-[#157A34]">
                    <BoltIcon className="h-3.5 w-3.5" />
                    <span>Sistema SNC</span>
                  </div>
                  <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
                    {dashboard.load.illustrativeCnsRecoveryPct.value}%
                  </p>
                  <span
                    className={`mt-2.5 inline-block rounded-full px-3 py-0.5 text-[11.5px] font-semibold ${
                      isAlert ? "bg-[#FDECEC] text-[#C41E16]" : "bg-[#E9F8EE] text-[#157A34]"
                    }`}
                  >
                    {isAlert ? "Fatigado" : "Recuperado"}
                  </span>
                </section>
              </div>

              {/* 2-col row: Edad Fitness & Predisposición (not in Dashboard API -> illustrative) */}
              <div className="grid grid-cols-2 gap-2.5">
                <section className="rounded-[22px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                  <div className="flex items-center gap-1 text-[12.5px] font-bold text-[#005EC4]">
                    <TrendUpIcon className="h-3.5 w-3.5" />
                    <span>Edad Fitness</span>
                  </div>
                  <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
                    {extras.fitnessAgeYears.value}{" "}
                    <span className="text-[12.5px] font-medium text-[#6C6C72]">años</span>
                  </p>
                  <p className="mt-2 text-[11.5px] font-semibold text-[#157A34]">
                    {extras.fitnessAgeDeltaLabel.value}
                  </p>
                </section>

                <section className="rounded-[22px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                  <div className="flex items-center gap-1 text-[12.5px] font-bold text-[#005EC4]">
                    <BoltIcon className="h-3.5 w-3.5" />
                    <span>Predisposición</span>
                  </div>
                  <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
                    {extras.readinessScore.value}
                    <span className="ml-0.5 text-[12.5px] font-medium text-[#6C6C72]">/100</span>
                  </p>
                  <span
                    className={`mt-2 inline-block rounded-full px-3 py-0.5 text-[11.5px] font-semibold ${
                      isAlert ? "bg-[#FDECEC] text-[#C41E16]" : "bg-[#EAF3FF] text-[#005EC4]"
                    }`}
                  >
                    {isAlert ? "Baja" : "Alta"}
                  </span>
                </section>
              </div>

              {/* Card: Pasos diarios (not in Dashboard API -> illustrative) */}
              <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[#B54708]">
                    <StepsIcon className="h-4 w-4" />
                    <h2 className="text-[13.5px] font-bold">Pasos diarios</h2>
                  </div>
                  <span className="text-[12px] font-medium text-[#6C6C72]">
                    Meta {formatNumberEs(extras.stepsGoal.value)}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="tabular-nums text-[24px] font-extrabold leading-none text-text-primary">
                    {formatNumberEs(extras.stepsCount.value)}{" "}
                    <span className="text-[13px] font-medium text-[#6C6C72]">pasos</span>
                  </p>
                  <span className="rounded-full bg-[#FFF2E6] px-2.5 py-0.5 text-[11.5px] font-bold text-[#B54708]">
                    {stepsPct}%
                  </span>
                </div>

                <div className="mt-2.5 h-[6px] w-full overflow-hidden rounded-full bg-[#EFEFF4]">
                  <div
                    className="h-full rounded-full bg-[#E06500]"
                    style={{ width: `${stepsPct}%` }}
                  />
                </div>
                <p className="mt-2 text-[11.5px] text-[#5A5A60]">
                  {formatDecimalEs(extras.stepsDistanceKm.value)} km recorridos ·{" "}
                  {extras.stepsDeltaLabel.value}
                </p>
              </section>

              {/* Card: Constantes nocturnas (not in Dashboard API -> illustrative) */}
              <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-text-primary">
                    <HeartOutlineIcon className="h-4 w-4 text-[#BE183D]" />
                    <h2 className="text-[13.5px] font-bold">Constantes nocturnas</h2>
                  </div>
                  <span className="text-[12px] font-medium text-[#6C6C72]">Todas en rango</span>
                </div>

                <ul className="divide-y divide-border-hairline text-[13px]">
                  <li className="flex items-center justify-between py-2">
                    <span className="inline-flex items-center gap-2 font-medium text-text-primary">
                      <span className="h-2 w-2 rounded-full bg-[#E0244D]" aria-hidden="true" />
                      FC media nocturna
                    </span>
                    <span className="tabular-nums font-bold text-text-primary">
                      {dashboard.restingHr.illustrativeNocturnalAvgBpm.value} lpm
                    </span>
                  </li>
                  <li className="flex items-center justify-between py-2">
                    <span className="inline-flex items-center gap-2 font-medium text-text-primary">
                      <span className="h-2 w-2 rounded-full bg-[#0A8FC7]" aria-hidden="true" />
                      Frecuencia respiratoria
                    </span>
                    <span className="tabular-nums font-bold text-text-primary">
                      {formatDecimalEs(extras.respirationRpm.value)} rpm
                    </span>
                  </li>
                  <li className="flex items-center justify-between py-2 last:pb-0">
                    <span className="inline-flex items-center gap-2 font-medium text-text-primary">
                      <span className="h-2 w-2 rounded-full bg-[#24A148]" aria-hidden="true" />
                      Oxígeno en sangre (SpO₂)
                    </span>
                    <span className="tabular-nums font-bold text-text-primary">
                      {extras.spo2Pct.value}%
                    </span>
                  </li>
                </ul>
              </section>

              {/* Interactive Peso y composición card (not in Dashboard API -> illustrative) */}
              <button
                type="button"
                onClick={() => setDetail("weight_detail")}
                className="flex w-full items-center justify-between gap-3 rounded-[22px] bg-white p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[#005EC4]">
                    <ScaleIcon className="h-4 w-4" />
                    <h2 className="text-[13.5px] font-bold">Peso y composición</h2>
                  </div>
                  <p className="tabular-nums mt-1.5 text-[22px] font-extrabold leading-none text-text-primary">
                    {trendWeightLabel}{" "}
                    <span className="text-[12.5px] font-medium text-[#6C6C72]">kg</span>
                  </p>
                  <p className="mt-1 text-[11.5px] font-medium text-[#157A34]">
                    Tendencia {extras.weight.value.weeklyRateLabel} ·{" "}
                    {formatDecimalEs(weightEntries[0]?.bodyFatPct ?? 14.8)}% grasa
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-[#005EC4]">
                  <span>Ver detalle</span>
                  <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
                </div>
              </button>

              {/* Carga y ACWR card (API) */}
              <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[13.5px] font-bold text-text-primary">Carga y ACWR</h2>
                  <span
                    className={`tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${loadBadgeClass}`}
                  >
                    {dashboard.load.acwrLabel.value}
                  </span>
                </div>

                <p className="mt-1.5 text-[12px] leading-relaxed text-[#5A5A60]">
                  {dashboard.load.summaryNote.value}
                </p>

                <DailyLoadSparkline series={dashboard.load.dailyLoad7d.value} isAlert={isAlert} />

                <p className="mt-2.5 border-t border-border-hairline pt-2 text-[10px] text-text-muted">
                  Zona óptima 0,80–1,30 · {dashboard.headerDateLong.value}
                </p>
                <p className="mt-1 text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
              </section>
            </>
          );
        })()
      )}
    </div>
  );
}
