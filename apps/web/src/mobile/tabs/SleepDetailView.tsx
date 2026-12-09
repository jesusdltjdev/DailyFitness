import { useMockStore } from "../MockStoreContext";
import { MOBILE_AI_NOTICE } from "../types";
import { SleepSevenDayChart } from "./SaludCharts";
import {
  DetailBackBar,
  DropletIcon,
  HeartOutlineIcon,
  HeartPulseIcon,
  MoonIcon,
  WindIcon,
} from "./tabShared";

function HypnogramSvg() {
  // 4 rows: Despierto (y=12), REM (y=36), Ligero (y=60), Profundo (y=84)
  const blocks: ReadonlyArray<{
    x: number;
    w: number;
    row: 0 | 1 | 2 | 3;
    color: string;
  }> = [
    { x: 64, w: 6, row: 0, color: "#E8563A" },
    { x: 70, w: 28, row: 2, color: "#007AFF" },
    { x: 98, w: 34, row: 3, color: "#4745C2" },
    { x: 132, w: 24, row: 2, color: "#007AFF" },
    { x: 156, w: 26, row: 1, color: "#0A8FC7" },
    { x: 182, w: 6, row: 0, color: "#E8563A" },
    { x: 188, w: 30, row: 2, color: "#007AFF" },
    { x: 218, w: 28, row: 3, color: "#4745C2" },
    { x: 246, w: 20, row: 2, color: "#007AFF" },
    { x: 266, w: 30, row: 1, color: "#0A8FC7" },
    { x: 296, w: 12, row: 2, color: "#007AFF" },
    { x: 308, w: 6, row: 0, color: "#E8563A" },
  ];

  const rowY = [10, 34, 58, 82] as const;
  const labels = ["Despierto", "REM", "Ligero", "Profundo"] as const;

  return (
    <div className="mt-3">
      <svg
        viewBox="0 0 322 118"
        className="h-[118px] w-full"
        role="img"
        aria-label="Hipnograma completo con cuatro ciclos de sueño"
      >
        {/* Row labels and horizontal guide lines */}
        {labels.map((label, idx) => {
          const y = (rowY[idx] ?? 10) + 7;
          return (
            <g key={label}>
              <text x="0" y={y + 3} fill="#5A5A60" fontSize="10" fontWeight="500">
                {label}
              </text>
              <line x1="64" y1={y} x2="318" y2={y} stroke="#EFEFF4" strokeWidth="1" />
            </g>
          );
        })}

        {/* Transition vertical connectors */}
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

        {/* Stage rounded bars */}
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

        {/* Timestamps */}
        <text x="64" y="113" fill="#6C6C72" fontSize="9.5">
          23:30
        </text>
        <text x="118" y="113" fill="#6C6C72" fontSize="9.5">
          01:30
        </text>
        <text x="180" y="113" fill="#6C6C72" fontSize="9.5">
          03:30
        </text>
        <text x="242" y="113" fill="#6C6C72" fontSize="9.5">
          05:30
        </text>
        <text x="292" y="113" fill="#6C6C72" fontSize="9.5">
          07:15
        </text>
      </svg>
    </div>
  );
}

function MiniSparkline({ points, color, fill }: { points: string; color: string; fill: string }) {
  const lastPair = points.trim().split(" ").at(-1) ?? "120,16";
  const [lx, ly] = lastPair.split(",").map(Number);

  return (
    <svg viewBox="0 0 128 28" className="mt-2 h-[26px] w-full overflow-visible" aria-hidden="true">
      <polygon points={`2,26 ${points} 124,26`} fill={fill} />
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
  const { state, setDetail } = useMockStore();
  const { activeTab, profile } = state;
  const { health } = profile;

  const backLabel = activeTab === "resumen" ? "Resumen" : "Salud";
  const score = Math.max(0, Math.min(100, health.sleepScore || 86));
  const scoreLabel = score >= 80 ? "Alto" : score >= 60 ? "Medio" : "Bajo";
  const r = 28;
  const circ = 2 * Math.PI * r;
  const arc = (score / 100) * circ;

  const stages = [
    {
      name: "Profundo",
      color: "#4745C2",
      duration: "1h 36m",
      pct: 22,
      range: "En rango · 13–23%",
    },
    {
      name: "REM",
      color: "#0A8FC7",
      duration: "1h 48m",
      pct: 24,
      range: "En rango · 20–25%",
    },
    {
      name: "Ligero",
      color: "#007AFF",
      duration: "4h 00m",
      pct: 54,
      range: "En rango · 45–55%",
    },
    {
      name: "Despierto",
      color: "#E8563A",
      duration: "24m",
      pct: 5,
      range: "Óptimo · <10%",
    },
  ];

  return (
    <div data-testid="sleep-detail-view" className="space-y-3 pb-2">
      <DetailBackBar
        backLabel={backLabel}
        title="Sueño"
        rightContent={<span className="text-[13px] font-medium text-[#6C6C72]">4 dic</span>}
        onBack={() => setDetail(null)}
      />

      {/* Hero row */}
      <div className="flex items-center justify-between gap-3 px-1">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#4340B8]">
            SUEÑO DE ANOCHE
          </p>
          <p className="tabular-nums mt-1 text-[34px] font-extrabold leading-none tracking-tight text-text-primary">
            {health.sleepDurationLabel}
          </p>
          <p className="mt-1.5 text-[12.5px] font-medium text-[#5A5A60]">
            23:24 – 07:12 · Eficiencia 95%
          </p>
        </div>

        {/* Purple score ring */}
        <div className="relative flex h-[68px] w-[68px] shrink-0 items-center justify-center">
          <svg width="68" height="68" viewBox="0 0 68 68" className="-rotate-90" aria-hidden="true">
            <circle cx="34" cy="34" r={r} fill="none" stroke="#E5E5EA" strokeWidth="6" />
            <circle
              cx="34"
              cy="34"
              r={r}
              fill="none"
              stroke="#5856D6"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${arc} ${circ}`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="tabular-nums text-[20px] font-extrabold leading-none text-text-primary">
              {score}
            </span>
            <span className="mt-0.5 text-[10px] font-semibold text-[#4340B8]">{scoreLabel}</span>
          </div>
        </div>
      </div>

      {/* Card 1: Hipnograma completo */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#4340B8]">
            <MoonIcon className="h-4 w-4" />
            <h2 className="text-[14px] font-bold">Hipnograma completo</h2>
          </div>
          <span className="text-[12px] font-medium text-[#6C6C72]">4 ciclos</span>
        </div>
        <HypnogramSvg />
      </section>

      {/* Card 2: Fases de sueño */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#4340B8]">
            <MoonIcon className="h-4 w-4" />
            <h2 className="text-[14px] font-bold">Fases de sueño</h2>
          </div>
          <span className="text-[12px] font-medium text-[#6C6C72]">100% noche</span>
        </div>

        {/* Stacked proportional bar */}
        <div
          className="mt-3 flex h-[11px] w-full gap-0.5 overflow-hidden rounded-full bg-[#F0F0F5]"
          role="img"
          aria-label="Distribución de fases del sueño"
        >
          {stages.map((s) => (
            <div
              key={s.name}
              style={{ width: `${s.pct}%`, backgroundColor: s.color }}
              className="h-full first:rounded-l-full last:rounded-r-full"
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
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: stage.color }}
                  aria-hidden="true"
                />
                <span className="text-[13px] font-semibold text-text-primary">{stage.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="tabular-nums text-[12.5px] font-bold text-text-primary">
                  {stage.duration}
                </span>
                <span className="tabular-nums w-7 text-right text-[11.5px] font-medium text-[#6C6C72]">
                  {stage.pct}%
                </span>
                <span className="rounded-full bg-[#E9F8EE] px-2 py-0.5 text-[10px] font-semibold text-[#157A34]">
                  {stage.range}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* 2x2 Nocturnal mini-cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#BE183D]">
            <HeartOutlineIcon className="h-3.5 w-3.5" />
            <span>FC nocturna</span>
          </div>
          <p className="tabular-nums mt-2 text-[22px] font-extrabold leading-none text-text-primary">
            {health.restingHrBpm + 2}{" "}
            <span className="text-[12px] font-medium text-[#6C6C72]">lpm</span>
          </p>
          <p className="mt-1 text-[11px] text-[#6C6C72]">Media · Reposo {health.restingHrBpm}</p>
          <MiniSparkline
            points="4,8 28,14 54,19 80,17 104,13 124,16"
            color="#E0244D"
            fill="rgba(224,36,77,0.09)"
          />
        </section>

        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#005EC4]">
            <HeartPulseIcon className="h-3.5 w-3.5" />
            <span>VHR nocturna</span>
          </div>
          <p className="tabular-nums mt-2 text-[22px] font-extrabold leading-none text-text-primary">
            {health.hrvMs} <span className="text-[12px] font-medium text-[#6C6C72]">ms</span>
          </p>
          <p className="mt-1 text-[11px] text-[#6C6C72]">Basal 62–76 ms</p>
          <MiniSparkline
            points="4,21 28,16 54,13 80,9 104,14 124,12"
            color="#007AFF"
            fill="rgba(0,122,255,0.09)"
          />
        </section>

        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#006794]">
            <WindIcon className="h-3.5 w-3.5" />
            <span>Respiración</span>
          </div>
          <p className="tabular-nums mt-2 text-[22px] font-extrabold leading-none text-text-primary">
            13,8 <span className="text-[12px] font-medium text-[#6C6C72]">rpm</span>
          </p>
          <p className="mt-1 text-[11px] text-[#6C6C72]">Normal 12–16 rpm</p>
          <MiniSparkline
            points="4,10 28,14 54,19 80,15 104,10 124,15"
            color="#0A8FC7"
            fill="rgba(10,143,199,0.09)"
          />
        </section>

        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#157A34]">
            <DropletIcon className="h-3.5 w-3.5" />
            <span>Saturación O₂</span>
          </div>
          <p className="tabular-nums mt-2 text-[22px] font-extrabold leading-none text-text-primary">
            98<span className="text-[13px] font-semibold text-[#6C6C72]">%</span>
          </p>
          <div className="mt-1 flex items-center justify-between gap-1">
            <span className="text-[10.5px] text-[#6C6C72]">Media nocturna</span>
            <span className="rounded-full bg-[#E9F8EE] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#157A34]">
              Óptima
            </span>
          </div>
          <MiniSparkline
            points="4,20 28,14 54,14 80,9 104,18 124,14"
            color="#24A148"
            fill="rgba(36,161,72,0.09)"
          />
        </section>
      </div>

      {/* Card 3: Historial 7 días */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#4340B8]">
            <MoonIcon className="h-4 w-4" />
            <h2 className="text-[14px] font-bold">Historial 7 días</h2>
          </div>
          <span className="text-[12px] font-medium text-[#6C6C72]">Meta 7h 30m</span>
        </div>
        <SleepSevenDayChart isLowSleep={score < 60} />
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
    </div>
  );
}
