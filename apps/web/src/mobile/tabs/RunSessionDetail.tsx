import { useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { DEFAULT_RUN_HISTORY, RUN_HISTORY_RECORDS } from "./entrenoData";
import {
  BoltIcon,
  DetailBackBar,
  ExpandArrowsIcon,
  HeartOutlineIcon,
  ShareIcon,
  TrendUpIcon,
} from "./tabShared";

function MetricChartCard({
  title,
  unit,
  color,
  gradId,
  pathD,
  areaD,
  yTicks,
  leftLabel,
  leftValue,
  rightLabel,
  rightValue,
  icon,
}: {
  title: string;
  unit: string;
  color: string;
  gradId: string;
  pathD: string;
  areaD: string;
  yTicks: readonly [string, string, string];
  leftLabel: string;
  leftValue: string;
  rightLabel: string;
  rightValue: string;
  icon: React.ReactNode;
}) {
  return (
    <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {icon}
          <h3 className="text-[14px] font-bold text-text-primary">{title}</h3>
        </div>
        <span className="text-[11px] font-medium text-text-muted">{unit}</span>
      </div>

      <svg
        viewBox="0 0 326 88"
        className="mt-2 h-[82px] w-full"
        role="img"
        aria-label={`Gráfico de ${title}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1="6" y1="12" x2="290" y2="12" stroke="#F0F0F5" strokeWidth="1" />
        <line x1="6" y1="38" x2="290" y2="38" stroke="#F0F0F5" strokeWidth="1" />
        <line x1="6" y1="64" x2="290" y2="64" stroke="#F0F0F5" strokeWidth="1" />
        <path d={areaD} fill={`url(#${gradId})`} />
        <path
          d={pathD}
          fill="none"
          stroke={color}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text x="296" y="15" fill="var(--color-text-tertiary)" fontSize="9.5" fontWeight="500">
          {yTicks[0]}
        </text>
        <text x="296" y="41" fill="var(--color-text-tertiary)" fontSize="9.5" fontWeight="500">
          {yTicks[1]}
        </text>
        <text x="296" y="67" fill="var(--color-text-tertiary)" fontSize="9.5" fontWeight="500">
          {yTicks[2]}
        </text>
        <text x="6" y="82" fill="var(--color-text-tertiary)" fontSize="9.5" fontWeight="500">
          0 km
        </text>
        <text
          x="148"
          y="82"
          textAnchor="middle"
          fill="var(--color-text-tertiary)"
          fontSize="9.5"
          fontWeight="500"
        >
          5 km
        </text>
        <text
          x="290"
          y="82"
          textAnchor="end"
          fill="var(--color-text-tertiary)"
          fontSize="9.5"
          fontWeight="500"
        >
          10 km
        </text>
      </svg>

      <div className="mt-2 grid grid-cols-2 divide-x divide-border-hairline border-t border-border-hairline pt-2.5">
        <div className="pr-3">
          <p className="text-[11px] font-medium text-text-muted">{leftLabel}</p>
          <p className="tabular-nums mt-0.5 text-[15px] font-extrabold text-text-primary">
            {leftValue}
          </p>
        </div>
        <div className="pl-3.5">
          <p className="text-[11px] font-medium text-text-muted">{rightLabel}</p>
          <p className="tabular-nums mt-0.5 text-[15px] font-extrabold text-text-primary">
            {rightValue}
          </p>
        </div>
      </div>
    </section>
  );
}

export function RunSessionDetail() {
  const { state, setDetail } = useMockStore();
  const { selectedRunHistoryId } = state;
  const [showAllSplits, setShowAllSplits] = useState(false);

  const run =
    RUN_HISTORY_RECORDS.find((item) => item.id === selectedRunHistoryId) ?? DEFAULT_RUN_HISTORY;

  const visibleSplits = showAllSplits ? run.splits : run.splits.slice(0, 5);

  return (
    <div data-testid="run-session-detail" className="space-y-3 pb-3">
      <DetailBackBar
        backLabel="Historial"
        title="Carrera"
        onBack={() => setDetail("activity_history", { returnTo: "entreno" })}
        rightContent={
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#005EC4]"
          >
            <ShareIcon className="h-[18px] w-[18px]" />
          </span>
        }
      />

      {/* Title & Date */}
      <div className="px-0.5">
        <h2 className="text-[22px] font-extrabold leading-tight tracking-tight text-text-primary">
          {run.title}
        </h2>
        <p className="mt-0.5 text-[12px] font-medium text-text-muted">
          {run.dateShort} · {run.deviceLabel}
        </p>
      </div>

      {/* Route Map SVG Card matching Detail_Sesion_Running_Rapida.png */}
      <section className="relative overflow-hidden rounded-[22px] border border-border-hairline/70 bg-[#EFF1F4] shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <svg
          viewBox="0 0 358 148"
          className="h-[146px] w-full"
          role="img"
          aria-label={`Recorrido GPS de ${run.title}`}
        >
          <rect x="0" y="0" width="358" height="148" fill="#F0F1EE" />
          {/* Park green areas */}
          <rect x="24" y="8" width="96" height="128" rx="10" fill="#DDEFD6" />
          <rect x="134" y="10" width="110" height="80" rx="10" fill="#DDEFD6" />
          <rect x="256" y="42" width="94" height="94" rx="10" fill="#DDEFD6" />
          {/* Pond */}
          <rect x="234" y="76" width="44" height="32" rx="6" fill="#C7E2FA" />
          {/* Street grid */}
          <path
            d="M0 44 H358 M0 96 H358 M124 0 V148 M248 0 V148"
            stroke="var(--color-surface-card)"
            strokeWidth="5"
          />
          <path
            d="M58 0 L72 148 M188 0 L196 148"
            stroke="var(--color-surface-card)"
            strokeWidth="3.5"
          />
          {/* Closed-loop GPS route */}
          <path
            d="M66 116 C108 64 196 20 274 26 C300 28 296 48 272 60 C216 74 144 64 66 116 Z"
            fill="none"
            stroke="var(--color-surface-card)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M66 116 C108 64 196 20 274 26 C300 28 296 48 272 60 C216 74 144 64 66 116 Z"
            fill="none"
            stroke="var(--color-domain-running)"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Start & Turnaround dots */}
          <circle
            cx="66"
            cy="116"
            r="5.5"
            fill="#16A34A"
            stroke="var(--color-surface-card)"
            strokeWidth="2"
          />
          <circle
            cx="272"
            cy="54"
            r="5.5"
            fill="var(--color-domain-running)"
            stroke="var(--color-surface-card)"
            strokeWidth="2"
          />
        </svg>
        <div
          aria-hidden="true"
          className="hit-area absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-text-primary shadow-xs"
        >
          <ExpandArrowsIcon className="h-3.5 w-3.5" />
        </div>
      </section>

      {/* 2x3 KPI Grid */}
      <section className="rounded-[24px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="grid grid-cols-3 divide-x divide-border-hairline text-center">
          <div className="px-1 py-1.5">
            <p className="text-[11px] font-medium text-text-muted">Distancia</p>
            <p className="tabular-nums mt-0.5 text-[15.5px] font-extrabold text-[#005EC4]">
              {run.distanceKm}
            </p>
          </div>
          <div className="px-1 py-1.5">
            <p className="text-[11px] font-medium text-text-muted">Tiempo</p>
            <p className="tabular-nums mt-0.5 text-[15.5px] font-extrabold text-text-primary">
              {run.durationLabel}
            </p>
          </div>
          <div className="px-1 py-1.5">
            <p className="text-[11px] font-medium text-text-muted">Ritmo medio</p>
            <p className="tabular-nums mt-0.5 text-[15.5px] font-extrabold text-[#005EC4]">
              {run.avgPace}
            </p>
          </div>
        </div>
        <div className="my-2 h-px bg-border-hairline" />
        <div className="grid grid-cols-3 divide-x divide-border-hairline text-center">
          <div className="px-1 py-1.5">
            <p className="text-[11px] font-medium text-text-muted">FC media</p>
            <p className="tabular-nums mt-0.5 text-[15.5px] font-extrabold text-[#C41E3A]">
              {run.avgHr} lpm
            </p>
          </div>
          <div className="px-1 py-1.5">
            <p className="text-[11px] font-medium text-text-muted">Calorías</p>
            <p className="tabular-nums mt-0.5 text-[15.5px] font-extrabold text-text-primary">
              {run.caloriesKcal} kcal
            </p>
          </div>
          <div className="px-1 py-1.5">
            <p className="text-[11px] font-medium text-text-muted">Desnivel</p>
            <p className="tabular-nums mt-0.5 text-[15.5px] font-extrabold text-macro-carbs">
              +{run.elevationGainM} m
            </p>
          </div>
        </div>
      </section>

      {/* Parciales Table */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#005EC4]">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2.5 4H13.5M2.5 8H10.5M2.5 12H12"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <h3 className="text-[14px] font-bold text-text-primary">Parciales</h3>
          </div>
          <span className="text-[11px] font-medium text-text-muted">
            {showAllSplits ? `Todos (${run.splits.length} km)` : "Primeros 5 km"}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-[28px_46px_1fr_54px] items-center gap-2 text-[9.5px] font-bold uppercase tracking-wide text-text-tertiary">
          <span>KM</span>
          <span>RITMO</span>
          <span>PROGRESIÓN</span>
          <span className="text-right">FC</span>
        </div>

        <div className="mt-1.5 space-y-2">
          {visibleSplits.map((split) => (
            <div
              key={split.km}
              className="grid grid-cols-[28px_46px_1fr_54px] items-center gap-2 text-[12px]"
            >
              <span className="tabular-nums font-medium text-text-secondary">{split.km}</span>
              <span className="tabular-nums font-bold text-text-primary">{split.pace}</span>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAF3FF]">
                <div
                  className="h-full rounded-full bg-domain-running"
                  style={{ width: `${split.progressPct}%` }}
                />
              </div>
              <span className="tabular-nums text-right text-[11.5px] font-medium text-text-secondary">
                {split.hr} lpm
              </span>
            </div>
          ))}
        </div>

        {run.splits.length > 5 && (
          <button
            type="button"
            onClick={() => setShowAllSplits((prev) => !prev)}
            className="mt-3 w-full border-t border-border-hairline pt-2.5 text-center text-[12.5px] font-semibold text-[#005EC4] hover:underline"
          >
            {showAllSplits ? "Mostrar primeros 5 km" : `Ver los ${run.splits.length} parciales ›`}
          </button>
        )}
      </section>

      {/* Distribución por zonas FC */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-text-primary">Zonas de frecuencia cardíaca</h3>
          <span className="text-[11px] font-medium text-text-muted">Distribución</span>
        </div>
        <div className="mt-2.5 space-y-2">
          {run.hrZones.map((item) => (
            <div
              key={item.zone}
              className="grid grid-cols-[26px_62px_1fr_34px] items-center gap-2 text-[11.5px]"
            >
              <span className="font-bold text-text-primary">{item.zone}</span>
              <span className="text-text-muted">{item.label}</span>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-canvas">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(item.pct, 2)}%`, backgroundColor: item.color }}
                />
              </div>
              <span className="tabular-nums text-right font-bold text-text-primary">
                {item.pct} %
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Frecuencia cardíaca chart */}
      <MetricChartCard
        title="Frecuencia cardíaca"
        unit="lpm"
        color="#E0244D"
        gradId="runHrGrad"
        pathD="M6 52 L24 44 L44 39 L74 34 L112 30 L152 26 L196 22 L236 18 L266 15 L290 19"
        areaD="M6 52 L24 44 L44 39 L74 34 L112 30 L152 26 L196 22 L236 18 L266 15 L290 19 L290 64 L6 64 Z"
        yTicks={["175", "155", "135"]}
        leftLabel="FC media"
        leftValue={`${run.avgHr} lpm`}
        rightLabel="FC máxima"
        rightValue={`${run.maxHr} lpm`}
        icon={<HeartOutlineIcon className="h-4 w-4 text-domain-hr" />}
      />

      {/* Ritmo chart */}
      <MetricChartCard
        title="Ritmo"
        unit="min/km"
        color="#007AFF"
        gradId="runPaceGrad"
        pathD="M6 48 L36 39 L74 35 L114 29 L154 32 L196 26 L238 22 L268 18 L290 22"
        areaD="M6 48 L36 39 L74 35 L114 29 L154 32 L196 26 L238 22 L268 18 L290 22 L290 64 L6 64 Z"
        yTicks={["4:05", "4:25", "4:45"]}
        leftLabel="Ritmo medio"
        leftValue={run.avgPace}
        rightLabel="Mejor km"
        rightValue={run.bestPace}
        icon={
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="6" stroke="var(--color-domain-running)" strokeWidth="1.7" />
            <path
              d="M8 4.8V8L10.4 9.6"
              stroke="var(--color-domain-running)"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        }
      />

      {/* Cadencia chart */}
      <MetricChartCard
        title="Cadencia"
        unit="ppm"
        color="#E06500"
        gradId="runCadenceGrad"
        pathD="M6 46 L42 38 L88 36 L138 34 L188 32 L232 28 L264 21 L290 26"
        areaD="M6 46 L42 38 L88 36 L138 34 L188 32 L232 28 L264 21 L290 26 L290 64 L6 64 Z"
        yTicks={["184", "176", "168"]}
        leftLabel="Cadencia media"
        leftValue={`${run.avgCadence} ppm`}
        rightLabel="Cadencia máx."
        rightValue={`${run.maxCadence} ppm`}
        icon={<TrendUpIcon className="h-4 w-4 text-domain-strength" />}
      />

      {/* Desnivel chart */}
      <MetricChartCard
        title="Desnivel"
        unit="m"
        color="#16A34A"
        gradId="runElevGrad"
        pathD="M6 48 L44 38 L84 26 L122 39 L158 43 L194 34 L232 24 L262 39 L290 48"
        areaD="M6 48 L44 38 L84 26 L122 39 L158 43 L194 34 L232 24 L262 39 L290 48 L290 64 L6 64 Z"
        yTicks={["680", "640", "600"]}
        leftLabel="Desnivel +"
        leftValue={`+${run.elevationGainM} m`}
        rightLabel="Desnivel −"
        rightValue={`−${run.elevationLossM} m`}
        icon={
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M2 12.5L6.2 5.5L9.2 10L11.2 7.2L14 12.5H2Z"
              stroke="#16A34A"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        }
      />

      {/* Potencia chart */}
      <MetricChartCard
        title="Potencia"
        unit="W"
        color="#7C3AED"
        gradId="runPowerGrad"
        pathD="M6 44 L44 34 L86 28 L128 36 L172 30 L216 22 L252 24 L290 29"
        areaD="M6 44 L44 34 L86 28 L128 36 L172 30 L216 22 L252 24 L290 29 L290 64 L6 64 Z"
        yTicks={["330", "290", "250"]}
        leftLabel="Potencia media"
        leftValue={`${run.avgPowerW} W`}
        rightLabel="Potencia máx."
        rightValue={`${run.maxPowerW} W`}
        icon={<BoltIcon className="h-4 w-4 text-[#7C3AED]" />}
      />
    </div>
  );
}
