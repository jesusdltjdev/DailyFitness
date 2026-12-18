import { DASHBOARD_NETWORK_ERROR_MESSAGE } from "../data";
import { useMockStore } from "../MockStoreContext";
import { isDemoScenario, MOBILE_AI_NOTICE } from "../types";
import { SleepSevenDayChart } from "./SaludCharts";
import {
  DashboardErrorCard,
  DashboardLoadingCard,
  DetailBackBar,
  DropletIcon,
  formatDecimalEs,
  HeartOutlineIcon,
  HeartPulseIcon,
  MoonIcon,
  WindIcon,
} from "./tabShared";

function HypnogramSvg() {
  const blocks: ReadonlyArray<{
    x: number;
    w: number;
    row: 0 | 1 | 2 | 3;
    color: string;
  }> = [
    { x: 64, w: 6, row: 0, color: "var(--color-domain-strength)" },
    { x: 70, w: 28, row: 2, color: "var(--color-domain-running)" },
    { x: 98, w: 34, row: 3, color: "var(--color-domain-sleep)" },
    { x: 132, w: 24, row: 2, color: "var(--color-domain-running)" },
    { x: 156, w: 26, row: 1, color: "var(--color-domain-running-ink)" },
    { x: 182, w: 6, row: 0, color: "var(--color-domain-strength)" },
    { x: 188, w: 30, row: 2, color: "var(--color-domain-running)" },
    { x: 218, w: 28, row: 3, color: "var(--color-domain-sleep)" },
    { x: 246, w: 20, row: 2, color: "var(--color-domain-running)" },
    { x: 266, w: 30, row: 1, color: "var(--color-domain-running-ink)" },
    { x: 296, w: 12, row: 2, color: "var(--color-domain-running)" },
    { x: 308, w: 6, row: 0, color: "var(--color-domain-strength)" },
  ];

  const rowY = [10, 34, 58, 82] as const;
  const labels = ["Despierto", "REM", "Ligero", "Profundo"] as const;

  return (
    <div className="mt-3">
      <svg
        viewBox="0 0 322 118"
        className="h-[118px] w-full"
        role="img"
        aria-label="Hipnograma ilustrativo con cuatro ciclos de sueño"
      >
        {labels.map((label, idx) => {
          const y = (rowY[idx] ?? 10) + 7;
          return (
            <g key={label}>
              <text
                x="0"
                y={y + 3}
                fill="var(--color-text-secondary)"
                fontSize="10"
                fontWeight="500"
              >
                {label}
              </text>
              <line
                x1="64"
                y1={y}
                x2="318"
                y2={y}
                stroke="var(--color-surface-subtle)"
                strokeWidth="1"
              />
            </g>
          );
        })}

        {blocks.slice(0, -1).map((curr, idx) => {
          const next = blocks[idx + 1];
          if (!next) return null;
          const x = curr.x + curr.w;
          const y1 = rowY[curr.row] + 7;
          const y2 = rowY[next.row] + 7;
          return (
            <line
              key={`conn-${curr.x}-${next.x}`}
              x1={x}
              y1={y1}
              x2={x}
              y2={y2}
              stroke={curr.color}
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
          );
        })}

        {blocks.map((block) => (
          <rect
            key={`${block.x}-${block.row}`}
            x={block.x}
            y={rowY[block.row]}
            width={block.w}
            height="14"
            rx="4.5"
            fill={block.color}
          />
        ))}

        <text x="64" y="113" fill="var(--color-text-muted)" fontSize="9.5">
          23:30
        </text>
        <text x="118" y="113" fill="var(--color-text-muted)" fontSize="9.5">
          01:30
        </text>
        <text x="180" y="113" fill="var(--color-text-muted)" fontSize="9.5">
          03:30
        </text>
        <text x="242" y="113" fill="var(--color-text-muted)" fontSize="9.5">
          05:30
        </text>
        <text x="292" y="113" fill="var(--color-text-muted)" fontSize="9.5">
          07:15
        </text>
      </svg>
    </div>
  );
}

function MiniSparkline({ points, color }: { points: string; color: string }) {
  const lastPair = points.trim().split(" ").at(-1) ?? "120,16";
  const [lx, ly] = lastPair.split(",").map(Number);

  return (
    <svg viewBox="0 0 128 28" className="mt-2 h-[26px] w-full overflow-visible" aria-hidden="true">
      <polygon points={`2,26 ${points} 124,26`} fill={color} fillOpacity="0.1" />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      <circle cx={lx || 124} cy={ly || 16} r="2.8" fill={color} />
    </svg>
  );
}

export function SleepDetailView() {
  const { state, setDetail, reloadDashboard, displayTodayIso } = useMockStore();
  const { activeTab, activeScenarioId, profile, dashboard, dashboardStatus, dashboardError } =
    state;
  const { health } = profile;
  const isDemo = isDemoScenario(activeScenarioId);

  const backLabel = activeTab === "resumen" ? "Resumen" : "Salud";

  if (isDemo && dashboardStatus === "error") {
    return (
      <div data-testid="sleep-detail-view" className="space-y-3 pb-2">
        <DetailBackBar backLabel={backLabel} title="Sueño" onBack={() => setDetail(null)} />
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
      <div data-testid="sleep-detail-view" className="space-y-3 pb-2">
        <DetailBackBar backLabel={backLabel} title="Sueño" onBack={() => setDetail(null)} />
        <DashboardLoadingCard sectionLabel="Sueño" />
      </div>
    );
  }

  const durationLabel = dashboard ? dashboard.sleep.durationLabel.value : health.sleepDurationLabel;
  const effPct = dashboard ? dashboard.sleep.efficiencyPct.value : null;
  const ringValue =
    effPct ?? (dashboard ? dashboard.sleep.illustrativeScore.value : health.sleepScore || 86);
  const ringSubtitle =
    effPct != null ? "Efic." : ringValue >= 80 ? "Alto" : ringValue >= 60 ? "Medio" : "Bajo";
  const r = 28;
  const circ = 2 * Math.PI * r;
  const arc = (Math.max(0, Math.min(100, ringValue)) / 100) * circ;

  const dateShort = dashboard ? dashboard.asOfDayShort.value : "Día 1";
  const bedtimeWindow = dashboard
    ? dashboard.sleep.illustrativeBedtimeWindow.value
    : "23:24 – 07:12";
  const rhrToday = dashboard ? dashboard.restingHr.todayBpm.value : health.restingHrBpm;
  const nocturnalHrAvg = dashboard
    ? dashboard.restingHr.illustrativeNocturnalAvgBpm.value
    : health.restingHrBpm + 2;
  const hrvToday = dashboard ? dashboard.hrv.todayMs.value : health.hrvMs;
  const hrvBasalLabel = dashboard ? dashboard.hrv.basalLabel.value : health.hrvRangeLabel;
  const respirationRpm = dashboard ? dashboard.illustrativeHealthExtras.respirationRpm.value : 13.8;
  const spo2Pct = dashboard ? dashboard.illustrativeHealthExtras.spo2Pct.value : 98;

  // Sleep stages are not provided by GET /users/{id}/dashboard (explicitly labeled illustrative).
  const stages = [
    {
      name: "Profundo",
      barClass: "bg-domain-sleep",
      duration: "1h 36m",
      pct: 22,
      range: "En rango · 13–23 %",
    },
    {
      name: "REM",
      barClass: "bg-domain-running-ink",
      duration: "1h 48m",
      pct: 24,
      range: "En rango · 20–25 %",
    },
    {
      name: "Ligero",
      barClass: "bg-domain-running",
      duration: "4h 00m",
      pct: 54,
      range: "En rango · 45–55 %",
    },
    {
      name: "Despierto",
      barClass: "bg-domain-strength",
      duration: "24m",
      pct: 5,
      range: "Óptimo · <10 %",
    },
  ];

  return (
    <div data-testid="sleep-detail-view" className="space-y-3 pb-2">
      <DetailBackBar
        backLabel={backLabel}
        title="Sueño"
        rightContent={<span className="text-[13px] font-medium text-text-muted">{dateShort}</span>}
        onBack={() => setDetail(null)}
      />

      {/* Hero row (API duration & efficiency; bedtime window explicitly illustrative) */}
      <div className="flex items-center justify-between gap-3 px-1">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-domain-sleep">
            SUEÑO DE ANOCHE
          </p>
          <p className="tabular-nums mt-1 text-[34px] font-extrabold leading-none tracking-tight text-text-primary">
            {durationLabel}
          </p>
          <p className="mt-1.5 text-[12px] font-medium text-text-secondary">
            {effPct != null ? `Eficiencia ${effPct} %` : "Sin eficiencia"} · {bedtimeWindow}{" "}
            <span className="text-text-muted">(ilustrativo)</span>
          </p>
        </div>

        {/* Purple efficiency / score ring */}
        <div className="relative flex h-[68px] w-[68px] shrink-0 items-center justify-center">
          <svg width="68" height="68" viewBox="0 0 68 68" className="-rotate-90" aria-hidden="true">
            <circle
              cx="34"
              cy="34"
              r={r}
              fill="none"
              stroke="var(--color-border-hairline)"
              strokeWidth="6"
            />
            <circle
              cx="34"
              cy="34"
              r={r}
              fill="none"
              stroke="var(--color-domain-sleep)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${arc} ${circ}`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="tabular-nums text-[20px] font-extrabold leading-none text-text-primary">
              {ringValue}
            </span>
            <span className="mt-0.5 text-[10px] font-semibold text-domain-sleep">
              {ringSubtitle}
            </span>
          </div>
        </div>
      </div>

      {/* Card 1: Hipnograma completo (illustrative — not in Dashboard API) */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-domain-sleep">
            <MoonIcon className="h-4 w-4 shrink-0" />
            <h2 className="text-[14px] font-bold">Hipnograma completo</h2>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold text-text-muted">
            Ilustrativo
          </span>
        </div>
        <HypnogramSvg />
      </section>

      {/* Card 2: Fases de sueño (illustrative — not in Dashboard API) */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-domain-sleep">
            <MoonIcon className="h-4 w-4" />
            <h2 className="text-[14px] font-bold">Fases de sueño</h2>
          </div>
          <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold text-text-muted">
            Ilustrativo
          </span>
        </div>

        <div
          className="mt-3 flex h-[11px] w-full gap-0.5 overflow-hidden rounded-full bg-surface-subtle"
          role="img"
          aria-label="Distribución ilustrativa de fases del sueño"
        >
          {stages.map((s) => (
            <div
              key={s.name}
              style={{ width: `${s.pct}%` }}
              className={`h-full first:rounded-l-full last:rounded-r-full ${s.barClass}`}
            />
          ))}
        </div>

        <ul className="mt-3 divide-y divide-border-hairline">
          {stages.map((stage) => (
            <li
              key={stage.name}
              className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
            >
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${stage.barClass}`}
                  aria-hidden="true"
                />
                <span className="text-[13px] font-semibold text-text-primary">{stage.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="tabular-nums text-[12.5px] font-bold text-text-primary">
                  {stage.duration}
                </span>
                <span className="tabular-nums w-7 text-right text-[11.5px] font-medium text-text-muted">
                  {stage.pct} %
                </span>
                <span className="rounded-full bg-domain-nutrition/8 px-2 py-0.5 text-[10px] font-semibold text-domain-nutrition-ink">
                  {stage.range}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* 2x2 Nocturnal mini-cards (API RHR & HRV; respiration/SpO2/sparklines explicitly illustrative) */}
      <div className="grid grid-cols-2 gap-2.5">
        <section className="rounded-[20px] bg-surface-card p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center justify-between gap-1 text-[12px] font-bold text-domain-hr">
            <span className="inline-flex items-center gap-1">
              <HeartOutlineIcon className="h-3.5 w-3.5" />
              FC nocturna
            </span>
          </div>
          <p className="tabular-nums mt-2 text-[22px] font-extrabold leading-none text-text-primary">
            {nocturnalHrAvg} <span className="text-[12px] font-medium text-text-muted">lpm</span>
          </p>
          <p className="mt-1 text-[10.5px] text-text-muted">
            Ilustrativo · Reposo {rhrToday != null ? rhrToday : "—"}
          </p>
          <MiniSparkline
            points="4,8 28,14 54,19 80,17 104,13 124,16"
            color="var(--color-domain-hr)"
          />
        </section>

        <section className="rounded-[20px] bg-surface-card p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-bold text-domain-running-ink">
            <HeartPulseIcon className="h-3.5 w-3.5" />
            <span>VHR nocturna</span>
          </div>
          <p className="tabular-nums mt-2 text-[22px] font-extrabold leading-none text-text-primary">
            {hrvToday != null ? hrvToday : "—"}{" "}
            <span className="text-[12px] font-medium text-text-muted">ms</span>
          </p>
          <p className="mt-1 text-[10.5px] text-text-muted">{hrvBasalLabel} · Curva ilustr.</p>
          <MiniSparkline
            points="4,21 28,16 54,13 80,9 104,14 124,12"
            color="var(--color-domain-running)"
          />
        </section>

        <section className="rounded-[20px] bg-surface-card p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-bold text-domain-running-ink">
            <WindIcon className="h-3.5 w-3.5" />
            <span>Respiración</span>
          </div>
          <p className="tabular-nums mt-2 text-[22px] font-extrabold leading-none text-text-primary">
            {formatDecimalEs(respirationRpm)}{" "}
            <span className="text-[12px] font-medium text-text-muted">rpm</span>
          </p>
          <p className="mt-1 text-[10.5px] text-text-muted">Ilustrativo · 12–16 rpm</p>
          <MiniSparkline
            points="4,10 28,14 54,19 80,15 104,10 124,15"
            color="var(--color-domain-running)"
          />
        </section>

        <section className="rounded-[20px] bg-surface-card p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-bold text-domain-nutrition-ink">
            <DropletIcon className="h-3.5 w-3.5" />
            <span>Saturación O₂</span>
          </div>
          <p className="tabular-nums mt-2 text-[22px] font-extrabold leading-none text-text-primary">
            {spo2Pct}
            <span className="text-[13px] font-semibold text-text-muted">%</span>
          </p>
          <div className="mt-1 flex items-center justify-between gap-1">
            <span className="text-[10.5px] text-text-muted">Ilustrativo</span>
            <span className="rounded-full bg-domain-nutrition/8 px-1.5 py-0.5 text-[9.5px] font-semibold text-domain-nutrition-ink">
              Óptima
            </span>
          </div>
          <MiniSparkline
            points="4,20 28,14 54,14 80,9 104,18 124,14"
            color="var(--color-domain-nutrition)"
          />
        </section>
      </div>

      {/* Card 3: Historial 7 días (API bars) */}
      <section className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-domain-sleep">
            <MoonIcon className="h-4 w-4" />
            <h2 className="text-[14px] font-bold">Historial 7 días</h2>
          </div>
          <span className="text-[11.5px] font-medium text-text-muted">Meta 7h 30m (ilustr.)</span>
        </div>
        <SleepSevenDayChart
          bars={dashboard?.sleep.sevenDayBars.value}
          targetHours={dashboard?.sleep.targetHours.value ?? 7.5}
          todayIso={dashboard?.asOf.value ?? displayTodayIso}
        />
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
    </div>
  );
}
