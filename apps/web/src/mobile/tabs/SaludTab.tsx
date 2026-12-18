import {
  columnCenterPct,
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
  if (tone === "neutral") return "bg-surface-subtle text-text-secondary";
  if (tone === "alert") return "bg-macro-protein/10 text-macro-protein";
  if (tone === "caution") return "bg-domain-strength/8 text-domain-strength-ink";
  return "bg-domain-nutrition/8 text-domain-nutrition-ink";
}

function IllustrativeBadge({ label = "Ilustrativo" }: { label?: string }) {
  return (
    <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[9.5px] font-semibold text-text-muted">
      {label}
    </span>
  );
}

function DailyLoadSparkline({
  series,
  isAlert,
}: {
  series: readonly DashboardDailyLoadPoint[];
  isAlert: boolean;
}) {
  const height = 72;
  const padTopPct = 14;
  const padBottomPct = 14;
  const usablePct = 100 - padTopPct - padBottomPct;

  const numericLoads = series
    .map((item) => item.loadAu)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const maxVal = Math.max(100, ...numericLoads);

  const toYPct = (val: number) => 100 - padBottomPct - (Math.max(0, val) / maxVal) * usablePct;

  const points = series.map((item, index) => ({
    xPct: columnCenterPct(index, series.length),
    yPct: item.loadAu != null ? toYPct(item.loadAu) : null,
    item,
  }));

  // Build contiguous segments so missing days never draw fake connecting lines
  const segments: Array<Array<{ xPct: number; yPct: number }>> = [];
  let currentSegment: Array<{ xPct: number; yPct: number }> = [];
  for (const pt of points) {
    if (pt.yPct != null) {
      currentSegment.push({ xPct: pt.xPct, yPct: pt.yPct });
    } else if (currentSegment.length > 0) {
      segments.push(currentSegment);
      currentSegment = [];
    }
  }
  if (currentSegment.length > 0) {
    segments.push(currentSegment);
  }

  const strokeVar = isAlert ? "var(--color-domain-hr)" : "var(--color-domain-running)";
  const baselineY = 100 - padBottomPct;

  return (
    <div className="mt-2.5" data-testid="daily-load-chart">
      <div
        className="relative w-full"
        style={{ height: `${height}px` }}
        role="img"
        aria-label="Tendencia de carga y ACWR de los últimos 7 días"
      >
        <div
          className="pointer-events-none absolute inset-x-0 border-t border-border-hairline"
          style={{ top: `${baselineY}%` }}
          aria-hidden="true"
        />

        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          {segments.map((seg) => {
            const poly = seg.map((p) => `${p.xPct.toFixed(2)},${p.yPct.toFixed(2)}`).join(" ");
            const first = seg[0];
            const last = seg.at(-1);
            if (!first || !last) return null;
            const area = `${first.xPct.toFixed(2)},${baselineY} ${poly} ${last.xPct.toFixed(2)},${baselineY}`;
            return (
              <g key={`seg-${first.xPct.toFixed(2)}-${last.xPct.toFixed(2)}`}>
                {seg.length >= 2 && (
                  <>
                    <polygon points={area} fill={strokeVar} fillOpacity="0.12" />
                    <polyline
                      fill="none"
                      stroke={strokeVar}
                      strokeWidth="2.2"
                      vectorEffect="non-scaling-stroke"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={poly}
                    />
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {/* Grid-aligned dots matching the weekday axis 1:1 */}
        <div
          className="relative grid h-full"
          style={{ gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))` }}
        >
          {points.map(({ yPct, item }) => (
            <div
              key={item.isoDate}
              data-testid="daily-load-point"
              data-iso-date={item.isoDate}
              data-value-au={item.loadAu != null ? String(item.loadAu) : ""}
              data-today={item.isToday ? "true" : undefined}
              title={`${item.shortDateLabel}: ${item.loadAu != null ? `${item.loadAu} UA` : "Sin datos"}`}
              className={`relative h-full ${
                item.isToday
                  ? isAlert
                    ? "rounded-lg bg-domain-hr/8"
                    : "rounded-lg bg-domain-running/8"
                  : ""
              }`}
            >
              {yPct != null && (
                <span
                  className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
                    item.isToday
                      ? isAlert
                        ? "h-[9px] w-[9px] border-surface-card bg-domain-hr"
                        : "h-[9px] w-[9px] border-surface-card bg-domain-running-ink"
                      : isAlert
                        ? "h-[6px] w-[6px] border-domain-hr bg-surface-card"
                        : "h-[6px] w-[6px] border-domain-running bg-surface-card"
                  }`}
                  style={{ top: `${yPct}%` }}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <div
        className="mt-1 grid text-center text-[10.5px]"
        style={{ gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))` }}
      >
        {series.map((item) => (
          <div
            key={item.isoDate}
            data-testid="daily-load-axis-day"
            data-iso-date={item.isoDate}
            className="flex flex-col items-center"
          >
            <span
              aria-current={item.isToday ? "date" : undefined}
              className={
                item.isToday
                  ? isAlert
                    ? "font-bold text-domain-hr"
                    : "font-bold text-domain-running-ink"
                  : "font-semibold text-text-muted"
              }
            >
              {item.day}
            </span>
            {item.isToday && (
              <span
                className={`text-[9px] font-bold leading-tight ${
                  isAlert ? "text-domain-hr" : "text-domain-running-ink"
                }`}
              >
                Hoy
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniRhrSparkline({ series }: { series: readonly DashboardRhrPoint[] }) {
  const valid = series
    .map((pt, idx) => ({ pt, idx }))
    .filter(
      (entry): entry is { pt: DashboardRhrPoint & { bpm: number }; idx: number } =>
        entry.pt.bpm != null && Number.isFinite(entry.pt.bpm),
    );
  if (valid.length < 2) {
    return null;
  }

  const minBpm = Math.min(...valid.map((entry) => entry.pt.bpm)) - 2;
  const maxBpm = Math.max(...valid.map((entry) => entry.pt.bpm)) + 2;
  const span = Math.max(4, maxBpm - minBpm);

  const coords = valid.map(({ pt, idx }) => ({
    xPct: columnCenterPct(idx, series.length),
    yPct: 16 + ((maxBpm - pt.bpm) / span) * 68,
    isoDate: pt.isoDate,
    bpm: pt.bpm,
  }));
  const polyline = coords.map((c) => `${c.xPct.toFixed(2)},${c.yPct.toFixed(2)}`).join(" ");
  const first = coords[0];
  const last = coords.at(-1);
  if (!first || !last) return null;

  return (
    <div className="relative mt-2 h-[22px] w-full" aria-hidden="true">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <polygon
          points={`${first.xPct.toFixed(2)},92 ${polyline} ${last.xPct.toFixed(2)},92`}
          fill="var(--color-domain-hr)"
          fillOpacity="0.1"
        />
        <polyline
          fill="none"
          stroke="var(--color-domain-hr)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
      </svg>
      <span
        className="absolute h-[6px] w-[6px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-domain-hr"
        style={{ left: `${last.xPct}%`, top: `${last.yPct}%` }}
      />
    </div>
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
          <span className="text-[13px] font-medium text-text-muted">
            {dashboard ? dashboard.headerDateShort.value : "Día 1"}
          </span>
        )}
      </header>

      {profile.isColdStart ? (
        <section className="space-y-2 rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <h2 className="text-[15px] font-bold text-text-primary">Salud en calibración inicial</h2>
          <p className="text-[12px] leading-relaxed text-text-secondary">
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
              {/* Card 1: Estado físico · Descanso pill (API) */}
              <button
                type="button"
                onClick={() => setDetail("sleep_detail")}
                className="flex w-full items-center justify-between gap-3 rounded-[20px] bg-surface-card px-3.5 py-3 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="tabular-nums flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-domain-sleep/8 text-[15px] font-extrabold text-domain-sleep">
                    {restScore != null ? restScore : "—"}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-bold text-text-primary">
                      Estado físico · Descanso
                    </p>
                    <p className="tabular-nums text-[11.5px] font-medium text-text-muted">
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
                  <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
                </div>
              </button>

              {/* Card 2: Sueño · 7 días (API) -> pushes SleepDetailView */}
              <button
                type="button"
                onClick={() => setDetail("sleep_detail")}
                className="w-full rounded-[22px] bg-surface-card p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-domain-sleep">
                    <MoonIcon className="h-4 w-4" />
                    <h2 className="text-[13.5px] font-bold">Sueño · 7 días</h2>
                  </div>
                  <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-text-muted">
                    {dashboard.sleep.avg7dLabel.value}
                    <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="tabular-nums text-[28px] font-extrabold leading-none tracking-tight text-text-primary">
                    {dashboard.sleep.durationLabel.value}
                  </p>
                  <span className="rounded-full bg-domain-sleep/8 px-3 py-1 text-[11.5px] font-semibold text-domain-sleep">
                    {dashboard.sleep.efficiencyLabel.value}
                  </span>
                </div>

                <SleepSevenDayChart
                  bars={dashboard.sleep.sevenDayBars.value}
                  targetHours={dashboard.sleep.targetHours.value}
                  todayIso={dashboard.asOf.value}
                />
              </button>

              {/* Card 3: Variabilidad (VHR) (API) -> pushes HrvDetailView */}
              <button
                type="button"
                onClick={() => setDetail("hrv_detail")}
                className="w-full rounded-[22px] bg-surface-card p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-domain-running-ink">
                    <HeartPulseIcon className="h-4 w-4" />
                    <h2 className="text-[13.5px] font-bold">Variabilidad (VHR)</h2>
                  </div>
                  <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-text-muted">
                    {dashboard.hrv.basalLabel.value}
                    <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="tabular-nums text-[28px] font-extrabold leading-none tracking-tight text-text-primary">
                    {dashboard.hrv.todayMs.value != null ? dashboard.hrv.todayMs.value : "—"}
                    <span className="ml-1 text-[14px] font-medium text-text-muted">ms</span>
                  </p>
                  <span
                    className={`rounded-full px-3 py-1 text-[11.5px] font-semibold ${hrvBadgeClass}`}
                  >
                    {dashboard.hrv.statusLabel.value}
                  </span>
                </div>

                <HrvRangeBandChart
                  range="7D"
                  basalLabel={dashboard.hrv.basalLabel.value}
                  basalRangeMs={dashboard.hrv.basalRangeMs.value}
                  apiPoints={dashboard.hrv.series7d.value}
                  todayIso={dashboard.asOf.value}
                />
              </button>

              {/* 2-col row: FC en reposo (API) & Sistema SNC (illustrative gauge) */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDetail("resting_hr_detail")}
                  className="rounded-[22px] bg-surface-card p-3.5 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
                >
                  <div className="flex items-center justify-between text-domain-hr">
                    <span className="inline-flex items-center gap-1 text-[12.5px] font-bold">
                      <HeartOutlineIcon className="h-3.5 w-3.5" />
                      FC en reposo
                    </span>
                    <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
                  </div>
                  <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
                    {dashboard.restingHr.todayBpm.value != null
                      ? dashboard.restingHr.todayBpm.value
                      : "—"}{" "}
                    <span className="text-[12px] font-medium text-text-muted">lpm</span>
                  </p>
                  <p className="mt-1 text-[11px] text-text-secondary">
                    {dashboard.restingHr.statusLabel.value}
                  </p>
                  <MiniRhrSparkline series={dashboard.restingHr.series7d.value} />
                </button>

                <section className="rounded-[22px] bg-surface-card p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 text-[12.5px] font-bold text-domain-nutrition-ink">
                      <BoltIcon className="h-3.5 w-3.5" />
                      <span>Sistema SNC</span>
                    </div>
                  </div>
                  <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
                    {dashboard.load.illustrativeCnsRecoveryPct.value} %
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        isAlert
                          ? "bg-macro-protein/10 text-macro-protein"
                          : "bg-domain-nutrition/8 text-domain-nutrition-ink"
                      }`}
                    >
                      {isAlert ? "Fatigado" : "Recuperado"}
                    </span>
                    <IllustrativeBadge />
                  </div>
                </section>
              </div>

              {/* 2-col row: Edad Fitness & Predisposición (not in Dashboard API -> illustrative) */}
              <div className="grid grid-cols-2 gap-2.5">
                <section className="rounded-[22px] bg-surface-card p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                  <div className="flex items-center gap-1 text-[12.5px] font-bold text-domain-running-ink">
                    <TrendUpIcon className="h-3.5 w-3.5" />
                    <span>Edad Fitness</span>
                  </div>
                  <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
                    {extras.fitnessAgeYears.value}{" "}
                    <span className="text-[12.5px] font-medium text-text-muted">años</span>
                  </p>
                  <p className="mt-1.5 text-[11px] font-semibold text-domain-nutrition-ink">
                    {extras.fitnessAgeDeltaLabel.value}
                  </p>
                  <div className="mt-1.5">
                    <IllustrativeBadge />
                  </div>
                </section>

                <section className="rounded-[22px] bg-surface-card p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                  <div className="flex items-center gap-1 text-[12.5px] font-bold text-domain-running-ink">
                    <BoltIcon className="h-3.5 w-3.5" />
                    <span>Predisposición</span>
                  </div>
                  <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
                    {extras.readinessScore.value}
                    <span className="ml-0.5 text-[12.5px] font-medium text-text-muted">/100</span>
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        isAlert
                          ? "bg-macro-protein/10 text-macro-protein"
                          : "bg-domain-running/10 text-domain-running-ink"
                      }`}
                    >
                      {isAlert ? "Baja" : "Alta"}
                    </span>
                    <IllustrativeBadge />
                  </div>
                </section>
              </div>

              {/* Card: Pasos diarios (not in Dashboard API -> illustrative) */}
              <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-domain-strength-ink">
                    <StepsIcon className="h-4 w-4" />
                    <h2 className="text-[13.5px] font-bold">Pasos diarios</h2>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <IllustrativeBadge />
                    <span className="text-[12px] font-medium text-text-muted">
                      Meta {formatNumberEs(extras.stepsGoal.value)}
                    </span>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="tabular-nums text-[24px] font-extrabold leading-none text-text-primary">
                    {formatNumberEs(extras.stepsCount.value)}{" "}
                    <span className="text-[13px] font-medium text-text-muted">pasos</span>
                  </p>
                  <span className="rounded-full bg-domain-strength/8 px-2.5 py-0.5 text-[11.5px] font-bold text-domain-strength-ink">
                    {stepsPct} %
                  </span>
                </div>

                <div className="mt-2.5 h-[6px] w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full rounded-full bg-domain-strength"
                    style={{ width: `${stepsPct}%` }}
                  />
                </div>
                <p className="mt-2 text-[11.5px] text-text-secondary">
                  {formatDecimalEs(extras.stepsDistanceKm.value)} km recorridos ·{" "}
                  {extras.stepsDeltaLabel.value}
                </p>
              </section>

              {/* Card: Constantes nocturnas (not in Dashboard API -> illustrative) */}
              <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-text-primary">
                    <HeartOutlineIcon className="h-4 w-4 text-domain-hr" />
                    <h2 className="text-[13.5px] font-bold">Constantes nocturnas</h2>
                  </div>
                  <IllustrativeBadge />
                </div>

                <ul className="divide-y divide-border-hairline text-[13px]">
                  <li className="flex items-center justify-between py-2">
                    <span className="inline-flex items-center gap-2 font-medium text-text-primary">
                      <span className="h-2 w-2 rounded-full bg-domain-hr" aria-hidden="true" />
                      FC media nocturna
                    </span>
                    <span className="tabular-nums font-bold text-text-primary">
                      {dashboard.restingHr.illustrativeNocturnalAvgBpm.value} lpm
                    </span>
                  </li>
                  <li className="flex items-center justify-between py-2">
                    <span className="inline-flex items-center gap-2 font-medium text-text-primary">
                      <span className="h-2 w-2 rounded-full bg-domain-running" aria-hidden="true" />
                      Frecuencia respiratoria
                    </span>
                    <span className="tabular-nums font-bold text-text-primary">
                      {formatDecimalEs(extras.respirationRpm.value)} rpm
                    </span>
                  </li>
                  <li className="flex items-center justify-between py-2 last:pb-0">
                    <span className="inline-flex items-center gap-2 font-medium text-text-primary">
                      <span
                        className="h-2 w-2 rounded-full bg-domain-nutrition"
                        aria-hidden="true"
                      />
                      Oxígeno en sangre (SpO₂)
                    </span>
                    <span className="tabular-nums font-bold text-text-primary">
                      {extras.spo2Pct.value} %
                    </span>
                  </li>
                </ul>
              </section>

              {/* Interactive Peso y composición card (not in Dashboard API -> illustrative) */}
              <button
                type="button"
                onClick={() => setDetail("weight_detail")}
                className="flex w-full items-center justify-between gap-3 rounded-[22px] bg-surface-card p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-domain-running-ink">
                    <ScaleIcon className="h-4 w-4" />
                    <h2 className="text-[13.5px] font-bold">Peso y composición</h2>
                    <IllustrativeBadge />
                  </div>
                  <p className="tabular-nums mt-1.5 text-[22px] font-extrabold leading-none text-text-primary">
                    {trendWeightLabel}{" "}
                    <span className="text-[12.5px] font-medium text-text-muted">kg</span>
                  </p>
                  <p className="mt-1 text-[11.5px] font-medium text-domain-nutrition-ink">
                    Tendencia {extras.weight.value.weeklyRateLabel} ·{" "}
                    {formatDecimalEs(weightEntries[0]?.bodyFatPct ?? 14.8)} % grasa
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-domain-running-ink">
                  <span>Ver detalle</span>
                  <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
                </div>
              </button>

              {/* Carga y ACWR card (API) */}
              <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[13.5px] font-bold text-text-primary">Carga y ACWR</h2>
                  <span
                    className={`tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${loadBadgeClass}`}
                  >
                    {dashboard.load.acwrLabel.value}
                  </span>
                </div>

                <p className="mt-1.5 text-[12px] leading-relaxed text-text-secondary">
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
