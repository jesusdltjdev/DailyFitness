import { useState } from "react";
import { DASHBOARD_NETWORK_ERROR_MESSAGE, formatSignedIntegerEs } from "../data";
import { useMockStore } from "../MockStoreContext";
import { isDemoScenario, MOBILE_AI_NOTICE } from "../types";
import { HrvRangeBandChart } from "./SaludCharts";
import {
  DashboardErrorCard,
  DashboardLoadingCard,
  DetailBackBar,
  ExpandArrowsIcon,
} from "./tabShared";

export function HrvDetailView() {
  const { state, setDetail, reloadDashboard, displayTodayIso } = useMockStore();
  const { activeTab, activeScenarioId, profile, dashboard, dashboardStatus, dashboardError } =
    state;
  const { health } = profile;
  const [range, setRange] = useState<"7D" | "30D">("7D");
  const isDemo = isDemoScenario(activeScenarioId);

  const backLabel = activeTab === "resumen" ? "Resumen" : "Salud";

  if (isDemo && dashboardStatus === "error") {
    return (
      <div data-testid="hrv-detail-view" className="space-y-3 pb-2">
        <DetailBackBar
          backLabel={backLabel}
          title="Variabilidad (VHR)"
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
      <div data-testid="hrv-detail-view" className="space-y-3 pb-2">
        <DetailBackBar
          backLabel={backLabel}
          title="Variabilidad (VHR)"
          onBack={() => setDetail(null)}
        />
        <DashboardLoadingCard sectionLabel="Variabilidad (VHR)" />
      </div>
    );
  }

  const todayMs = dashboard ? dashboard.hrv.todayMs.value : health.hrvMs;
  const statusLabel = dashboard ? dashboard.hrv.statusLabel.value : health.hrvStatusLabel;
  const tone = dashboard
    ? dashboard.hrv.tone.value
    : profile.accentTone === "hr"
      ? "alert"
      : "optimal";
  const isAlert = tone === "alert";
  const basalRangeMs = dashboard ? dashboard.hrv.basalRangeMs.value : null;
  const basalLabel = dashboard ? dashboard.hrv.basalLabel.value : "Calibrando";
  const basalRangeShort = basalRangeMs ? `${basalRangeMs[0]}–${basalRangeMs[1]} ms` : "Calibrando";
  const mean7dMs = dashboard ? dashboard.hrv.mean7dMs.value : null;
  const peak14dMs = dashboard ? dashboard.hrv.peak14dMs.value : null;
  const peak14dDate = dashboard ? dashboard.hrv.peak14dDateLabel.value : null;
  const deltaMs = dashboard ? dashboard.hrv.deltaVsBaselineMs.value : null;
  const deltaPct = dashboard ? dashboard.hrv.deltaVsBaselinePct.value : null;
  const markerLeftPct = dashboard ? dashboard.hrv.positionPct.value : isAlert ? 16 : 54;
  const nightWindow = dashboard ? dashboard.hrv.illustrativeNightWindow.value : "23:24–07:12";

  const chartPoints = dashboard
    ? range === "30D"
      ? dashboard.hrv.series30d.value
      : dashboard.hrv.series7d.value
    : undefined;

  const deviationDisplay =
    deltaPct != null && Math.abs(deltaPct) >= 10
      ? `${deltaPct > 0 ? "+" : "−"}${Math.abs(deltaPct)} %`
      : deltaMs != null
        ? `${formatSignedIntegerEs(deltaMs)} ms`
        : "—";

  return (
    <div data-testid="hrv-detail-view" className="space-y-3 pb-2">
      <DetailBackBar
        backLabel={backLabel}
        title="Variabilidad (VHR)"
        onBack={() => setDetail(null)}
      />

      {/* Hero metric block (API) */}
      <div className="px-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
          VARIABILIDAD NOCTURNA
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <p className="tabular-nums text-[38px] font-extrabold leading-none tracking-tight text-text-primary">
            {todayMs != null ? todayMs : "—"}
            <span className="ml-1.5 text-[18px] font-medium text-text-muted">ms</span>
          </p>
          <span
            className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
              isAlert
                ? "bg-macro-protein/10 text-macro-protein"
                : "bg-domain-nutrition/8 text-domain-nutrition-ink"
            }`}
          >
            {statusLabel}
          </span>
        </div>
        <p className="mt-1.5 text-[12.5px] font-medium text-text-secondary">
          Basal personal: {basalRangeShort} · Media 7D: {mean7dMs != null ? `${mean7dMs} ms` : "—"}
        </p>
      </div>

      {/* Main chart card with 7D / 30D toggle (API series on lastNDays axis) */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Rango temporal de VHR"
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

        <HrvRangeBandChart
          range={range}
          basalLabel={basalLabel}
          basalRangeMs={basalRangeMs}
          apiPoints={chartPoints}
          todayIso={dashboard?.asOf.value ?? displayTodayIso}
        />
      </section>

      {/* Posición respecto a tu basal (API) */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13.5px] font-bold text-text-primary">
            Posición respecto a tu basal
          </h2>
          <span
            className={`tabular-nums text-[12px] font-bold ${
              isAlert ? "text-macro-protein" : "text-domain-nutrition-ink"
            }`}
          >
            {todayMs != null ? `${todayMs} ms` : "—"} · {statusLabel}
          </span>
        </div>

        <div className="relative mt-3.5">
          <div className="flex h-[9px] w-full gap-0.5 overflow-hidden rounded-full">
            <div className="h-full w-[22%] bg-domain-hr" />
            <div className="h-full w-[14%] bg-domain-strength" />
            <div className="h-full w-[38%] bg-domain-nutrition" />
            <div className="h-full w-[26%] bg-domain-strength" />
          </div>
          <div
            data-testid="hrv-basal-position-marker"
            className="absolute top-1/2 h-[20px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-surface-card bg-text-primary shadow-xs"
            style={{ left: `${markerLeftPct}%` }}
            aria-hidden="true"
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold">
          <span className="text-macro-protein">Bajo</span>
          <span className="text-domain-nutrition-ink">{basalRangeShort} · Equilibrado</span>
          <span className="text-domain-strength-ink">Desequil.</span>
        </div>
      </section>

      {/* 2x2 Summary metrics card (API 7d mean, 14d peak, baseline delta; night window explicitly illustrative) */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="grid grid-cols-2 divide-x divide-border-hairline">
          <div className="pb-3 pr-3">
            <p className="text-[11.5px] font-medium text-text-muted">Media 7 días</p>
            <p className="tabular-nums mt-1 text-[21px] font-extrabold leading-none text-text-primary">
              {mean7dMs != null ? `${mean7dMs} ms` : "—"}
            </p>
            <p
              className={`mt-1 text-[11.5px] font-semibold ${
                isAlert ? "text-macro-protein" : "text-domain-nutrition-ink"
              }`}
            >
              {isAlert ? "Descenso sostenido" : "Tendencia estable"}
            </p>
          </div>
          <div className="pb-3 pl-3">
            <p className="text-[11.5px] font-medium text-text-muted">Pico 14 días</p>
            <p className="tabular-nums mt-1 text-[21px] font-extrabold leading-none text-text-primary">
              {peak14dMs != null ? `${peak14dMs} ms` : "—"}
            </p>
            <p className="mt-1 text-[11.5px] font-medium text-text-secondary">
              {peak14dDate ? `Registrado el ${peak14dDate}` : "Sin histórico"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-border-hairline border-t border-border-hairline pt-3">
          <div className="pr-3">
            <p className="text-[11.5px] font-medium text-text-muted">Desviación vs basal</p>
            <p
              className={`tabular-nums mt-1 text-[21px] font-extrabold leading-none ${
                isAlert ? "text-macro-protein" : "text-domain-nutrition-ink"
              }`}
            >
              {deviationDisplay}
            </p>
            <p className="mt-1 text-[11.5px] font-medium text-text-secondary">
              {isAlert ? "Por debajo de tu umbral" : "Dentro de tu rango"}
            </p>
          </div>
          <div className="pl-3">
            <p className="text-[11.5px] font-medium text-text-muted">Ventana nocturna</p>
            <p className="tabular-nums mt-1 text-[18px] font-extrabold leading-none text-text-primary">
              {nightWindow}
            </p>
            <p className="mt-1 text-[11px] font-medium text-text-muted">Horario ilustrativo</p>
          </div>
        </div>
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
    </div>
  );
}
