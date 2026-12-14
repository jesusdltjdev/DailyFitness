import { useState } from "react";
import {
  columnCenterPct,
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  type DashboardRhrPoint,
  getTodayIsoMadrid,
  lastNDays,
} from "../data";
import { useMockStore } from "../MockStoreContext";
import { isDemoScenario, MOBILE_AI_NOTICE } from "../types";
import {
  DashboardErrorCard,
  DashboardLoadingCard,
  DetailBackBar,
  ExpandArrowsIcon,
} from "./tabShared";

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
  const typicalRange = dashboard ? dashboard.restingHr.typicalRangeBpm.value : null;
  const nocturnalAvg = dashboard
    ? dashboard.restingHr.illustrativeNocturnalAvgBpm.value
    : health.restingHrBpm + 2;
  const hrr1Min = dashboard ? dashboard.restingHr.illustrativeHrr1Min.value : -34;

  const fallbackCount = range === "30D" ? 30 : 7;
  const series: readonly DashboardRhrPoint[] = dashboard
    ? range === "30D"
      ? dashboard.restingHr.series30d.value
      : dashboard.restingHr.series7d.value
    : lastNDays(getTodayIsoMadrid(), fallbackCount).map((slot) => ({
        day: slot.weekdayKey,
        label: fallbackCount > 7 ? slot.shortDateLabel : slot.weekdayKey,
        shortDateLabel: slot.shortDateLabel,
        isoDate: slot.isoDate,
        bpm: null,
        isToday: slot.isToday,
      }));

  const numericBpms = series
    .map((pt) => pt.bpm)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const hasAnyPoints = numericBpms.length > 0;
  const missingCount = series.length - numericBpms.length;

  const allVals = [...numericBpms, ...(typicalRange ? [typicalRange[0], typicalRange[1]] : [])];
  const minVal = allVals.length > 0 ? Math.max(35, Math.floor(Math.min(...allVals) - 4)) : 45;
  const maxVal = allVals.length > 0 ? Math.ceil(Math.max(...allVals) + 4) : 65;
  const span = Math.max(6, maxVal - minVal);
  const midTick = Math.round((minVal + maxVal) / 2);

  const chartHeight = 108;
  const padTopPct = 10;
  const padBottomPct = 10;
  const usablePct = 100 - padTopPct - padBottomPct;
  const toYPct = (v: number) =>
    padTopPct + ((maxVal - Math.min(maxVal, Math.max(minVal, v))) / span) * usablePct;

  const bandLow = typicalRange?.[0] ?? null;
  const bandHigh = typicalRange?.[1] ?? null;
  const bandTopPct = bandHigh != null ? toYPct(bandHigh) : 0;
  const bandBottomPct = bandLow != null ? toYPct(bandLow) : 0;
  const bandHeightPct = Math.max(12, bandBottomPct - bandTopPct);

  const coords = series.map((pt, idx) => ({
    pt,
    xPct: columnCenterPct(idx, series.length),
    yPct: pt.bpm != null ? toYPct(pt.bpm) : null,
  }));

  const segments: Array<Array<{ xPct: number; yPct: number }>> = [];
  let currentSeg: Array<{ xPct: number; yPct: number }> = [];
  for (const c of coords) {
    if (c.yPct != null) {
      currentSeg.push({ xPct: c.xPct, yPct: c.yPct });
    } else if (currentSeg.length > 0) {
      segments.push(currentSeg);
      currentSeg = [];
    }
  }
  if (currentSeg.length > 0) {
    segments.push(currentSeg);
  }

  const showAllLabels = series.length <= 7;
  const midIdx = Math.floor((series.length - 1) / 2);

  return (
    <div data-testid="resting-hr-detail-view" className="space-y-3 pb-2">
      <DetailBackBar backLabel="Salud" title="FC en reposo" onBack={() => setDetail(null)} />

      {/* Hero metric block (API) */}
      <div className="px-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
          FRECUENCIA CARDÍACA EN REPOSO
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <p className="tabular-nums text-[38px] font-extrabold leading-none tracking-tight text-text-primary">
            {todayBpm != null ? todayBpm : "—"}
            <span className="ml-1.5 text-[18px] font-medium text-text-muted">lpm</span>
          </p>
          <span
            className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
              isAlert
                ? "bg-macro-protein/10 text-macro-protein"
                : "bg-domain-nutrition/12 text-domain-nutrition-ink"
            }`}
          >
            {statusLabel}
          </span>
        </div>
        <p className="mt-1.5 text-[12.5px] font-medium text-text-secondary">
          Rango 14 días: {typicalRange ? `${typicalRange[0]}–${typicalRange[1]} lpm` : "—"} ·{" "}
          {isAlert ? "Pulso por encima de basal" : "Tendencia estable"}
        </p>
      </div>

      {/* Main curve card (API series on lastNDays axis) */}
      <section
        className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
        data-testid="rhr-chart"
        data-range={range}
      >
        <div className="flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Rango temporal de FC en reposo"
            className="inline-flex rounded-full bg-border-hairline p-0.5"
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
                    selected ? "bg-surface-card text-text-primary shadow-xs" : "text-text-secondary"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-canvas text-text-secondary"
            aria-hidden="true"
          >
            <ExpandArrowsIcon className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="mt-3 flex items-stretch gap-2">
          <div
            className="relative flex-1"
            style={{ height: `${chartHeight}px` }}
            role="img"
            aria-label="Evolución de frecuencia cardíaca en reposo"
          >
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-border-hairline"
              style={{ top: `${padTopPct}%` }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-border-hairline"
              style={{ top: `${100 - padBottomPct}%` }}
              aria-hidden="true"
            />

            {bandLow != null && bandHigh != null && (
              <div
                className="pointer-events-none absolute inset-x-0 rounded-md bg-domain-hr/10"
                style={{ top: `${bandTopPct}%`, height: `${bandHeightPct}%` }}
                aria-hidden="true"
              />
            )}

            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible"
              aria-hidden="true"
            >
              {segments.map((seg) => {
                if (seg.length < 2) return null;
                const first = seg[0];
                const last = seg.at(-1);
                if (!first || !last) return null;
                const poly = seg.map((p) => `${p.xPct.toFixed(2)},${p.yPct.toFixed(2)}`).join(" ");
                return (
                  <polyline
                    key={`rhr-seg-${first.xPct.toFixed(2)}-${last.xPct.toFixed(2)}`}
                    fill="none"
                    stroke="var(--color-domain-hr)"
                    strokeWidth="2.4"
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={poly}
                  />
                );
              })}
            </svg>

            {/* Grid-aligned points matching X-axis 1:1 */}
            <div
              className="relative grid h-full"
              style={{ gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))` }}
            >
              {coords.map(({ pt, yPct }) => {
                const compact = series.length > 7;
                return (
                  <div
                    key={pt.isoDate}
                    data-testid="rhr-point"
                    data-iso-date={pt.isoDate}
                    data-value-bpm={pt.bpm != null ? String(pt.bpm) : ""}
                    data-today={pt.isToday ? "true" : undefined}
                    title={`${pt.shortDateLabel}: ${pt.bpm != null ? `${pt.bpm} lpm` : "Sin datos"}`}
                    className="relative h-full"
                  >
                    {pt.isToday && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0.5 rounded-md bg-domain-hr/8"
                        style={{ top: `${padTopPct}%`, bottom: `${padBottomPct}%` }}
                      />
                    )}
                    {yPct != null && (
                      <span
                        className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-domain-hr ring-2 ring-surface-card ${
                          pt.isToday
                            ? compact
                              ? "h-[8px] w-[8px]"
                              : "h-[9px] w-[9px]"
                            : compact
                              ? "h-[5px] w-[5px]"
                              : "h-[7px] w-[7px]"
                        }`}
                        style={{ top: `${yPct}%` }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div
            className="tabular-nums relative w-7 shrink-0 text-right text-[10px] font-medium"
            style={{ height: `${chartHeight}px` }}
            aria-hidden="true"
          >
            <span
              className="absolute right-0 -translate-y-1/2 leading-none text-text-muted"
              style={{ top: `${toYPct(maxVal)}%` }}
            >
              {maxVal}
            </span>
            <span
              className="absolute right-0 -translate-y-1/2 leading-none font-bold text-domain-hr"
              style={{ top: `${toYPct(midTick)}%` }}
            >
              {midTick}
            </span>
            <span
              className="absolute right-0 -translate-y-1/2 leading-none text-text-muted"
              style={{ top: `${toYPct(minVal)}%` }}
            >
              {minVal}
            </span>
          </div>
        </div>

        <div className="mt-1.5 flex items-start gap-2">
          {showAllLabels ? (
            <div
              className="grid flex-1 text-center text-[11px]"
              style={{ gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))` }}
            >
              {series.map((pt) => (
                <div
                  key={pt.isoDate}
                  data-testid="rhr-axis-day"
                  data-iso-date={pt.isoDate}
                  className="flex flex-col items-center"
                >
                  <span
                    aria-current={pt.isToday ? "date" : undefined}
                    className={
                      pt.isToday ? "font-bold text-domain-hr" : "font-medium text-text-muted"
                    }
                  >
                    {pt.day}
                  </span>
                  {pt.isToday && (
                    <span className="text-[9px] font-bold leading-tight text-domain-hr">Hoy</span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-between text-[10.5px] font-medium text-text-muted">
              <span data-testid="rhr-axis-start" data-iso-date={series[0]?.isoDate}>
                {series[0]?.shortDateLabel}
              </span>
              <span data-testid="rhr-axis-mid" data-iso-date={series[midIdx]?.isoDate}>
                {series[midIdx]?.shortDateLabel}
              </span>
              <span
                data-testid="rhr-axis-end"
                data-iso-date={series.at(-1)?.isoDate}
                aria-current="date"
                className="font-bold text-text-primary"
              >
                {series.at(-1)?.shortDateLabel} · Hoy
              </span>
            </div>
          )}
          <div className="w-7 shrink-0" aria-hidden="true" />
        </div>

        {!hasAnyPoints ? (
          <p className="mt-1.5 text-[11px] font-medium text-text-muted">
            Sin registros de frecuencia cardíaca en reposo en este periodo.
          </p>
        ) : (
          range === "30D" &&
          missingCount > 0 && (
            <p className="mt-1.5 text-[10.5px] font-medium text-text-muted">
              Mostrando los {numericBpms.length} días disponibles desde la API en la ventana de{" "}
              {series.length} días.
            </p>
          )
        )}
      </section>

      {/* 3-column metrics strip (API todayBpm; nocturnalAvg & HRR 1 min explicitly illustrative) */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="grid grid-cols-3 divide-x divide-border-hairline">
          <div className="pr-2">
            <p className="whitespace-nowrap text-[10.5px] font-medium text-text-muted">FC reposo</p>
            <p className="tabular-nums mt-1.5 text-[23px] font-extrabold leading-none text-text-primary">
              {todayBpm != null ? todayBpm : "—"}
            </p>
            <p className="mt-1 text-[11px] text-text-secondary">lpm hoy</p>
          </div>
          <div className="px-2.5">
            <p className="whitespace-nowrap text-[10.5px] font-medium text-text-muted">
              Media nocturna
            </p>
            <p className="tabular-nums mt-1.5 text-[23px] font-extrabold leading-none text-text-primary">
              {nocturnalAvg}
            </p>
            <p className="mt-1 text-[10.5px] text-text-muted">Ilustrativo</p>
          </div>
          <div className="pl-2.5">
            <p className="whitespace-nowrap text-[10.5px] font-medium text-text-muted">
              Recup. 1 min
            </p>
            <p className="tabular-nums mt-1.5 text-[23px] font-extrabold leading-none text-domain-nutrition-ink">
              {hrr1Min}
            </p>
            <p className="mt-1 text-[10.5px] font-semibold text-text-muted">Ilustrativo</p>
          </div>
        </div>
      </section>

      {/* Interpretación fisiológica */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <h2 className="text-[14.5px] font-bold text-text-primary">Interpretación fisiológica</h2>
        <p className="mt-0.5 text-[12px] text-text-secondary">
          Factores que elevan tu pulso basal (+4–6 lpm):
        </p>

        <div className="mt-3 space-y-2.5">
          <div className="rounded-[14px] bg-surface-canvas p-3">
            <p className="text-[12.5px] font-bold text-text-primary">
              1. Carga acumulada sin descarga
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-text-secondary">
              Suele acompañarse de VHR baja y sensación de piernas pesadas.
            </p>
          </div>

          <div className="rounded-[14px] bg-surface-canvas p-3">
            <p className="text-[12.5px] font-bold text-text-primary">
              2. Sueño corto o cena tardía
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-text-secondary">
              Retrasa la caída del pulso durante la primera mitad de la noche.
            </p>
          </div>

          <div className="rounded-[14px] bg-macro-protein/10 p-3">
            <p className="text-[12.5px] font-bold text-macro-protein">
              3. Alcohol o inicio de infección
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-text-secondary">
              Si 2 o más constantes salen de rango, prioriza rodaje suave o descanso.
            </p>
          </div>
        </div>
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
    </div>
  );
}
