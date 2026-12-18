import { MuscleMapSvg } from "../briefing/briefingIcons";
import { getAcwrModel } from "../briefing/briefingModel";
import { MOBILE_AI_NOTICE, type MuscleGroupTag, type ScenarioProfile } from "../types";
import { ChevronRightIcon, DumbbellIcon, RunnerIcon, TrendUpIcon } from "./tabShared";

const WEEKLY_RUNNING_BARS = [
  { label: "19 oct", km: 31.2, highlight: false, projectedKm: null },
  { label: "26 oct", km: 36.4, highlight: false, projectedKm: null },
  { label: "2 nov", km: 33.8, highlight: false, projectedKm: null },
  { label: "9 nov", km: 41.2, highlight: true, projectedKm: null },
  { label: "16 nov", km: 36.9, highlight: false, projectedKm: null },
  { label: "Hoy", km: 38.4, highlight: true, projectedKm: 46.2 },
] as const;

const STRENGTH_GROUP_TILES = [
  {
    label: "Pecho y Hombro",
    delta: "+8,2 %",
    positive: true,
    path: "M2 15 L12 12 L22 10 L32 6 L42 3",
  },
  {
    label: "Espalda",
    delta: "+5,4 %",
    positive: true,
    path: "M2 14 L12 12 L22 9 L32 7 L42 4",
  },
  {
    label: "Pierna",
    delta: "+11,0 %",
    positive: true,
    path: "M2 16 L12 13 L22 10 L32 6 L42 2",
  },
  {
    label: "Brazos y Core",
    delta: "+1,2 %",
    positive: false,
    path: "M2 14 L12 13 L22 10 L32 9 L42 6",
  },
] as const;

function GaugeIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M5.2 16.5A8.2 8.2 0 1 1 18.8 16.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path d="M12 13.5L15.6 9.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="12" cy="13.5" r="1.4" fill="currentColor" />
    </svg>
  );
}

function Vo2MaxCard({ isVeto }: { isVeto: boolean }) {
  const vo2Value = isVeto ? 52 : 54;
  const r = 46;
  const c = 2 * Math.PI * r;
  // 5 colored gauge segments across a 300-degree open ring
  const segLen = c * 0.145;
  const segments = [
    { color: "#DC2626", offset: 0 },
    { color: "#EA580C", offset: -(c * 0.165) },
    { color: "#16A34A", offset: -(c * 0.33) },
    { color: "#007AFF", offset: -(c * 0.495) },
    { color: "#7C3AED", offset: -(c * 0.66) },
  ];

  return (
    <section
      aria-label="VO2 Max"
      className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[#005EC4]">
          <GaugeIcon className="h-4 w-4" />
          <h2 className="text-[14.5px] font-bold">VO2 Max</h2>
        </div>
        <span className="rounded-full bg-[#F3E8FF] px-3 py-0.5 text-[11.5px] font-bold text-[#7E22CE]">
          Superior
        </span>
      </div>

      <div className="mt-3 flex items-center gap-4">
        {/* Multi-zone VO2 ring */}
        <div className="relative flex h-[116px] w-[116px] shrink-0 items-center justify-center">
          <svg width="116" height="116" viewBox="0 0 116 116" aria-hidden="true">
            <circle cx="58" cy="58" r={r} fill="none" stroke="#EDEDF2" strokeWidth="9.5" />
            <g transform="rotate(122 58 58)">
              {segments.map((seg) => (
                <circle
                  key={seg.color}
                  cx="58"
                  cy="58"
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="9.5"
                  strokeDasharray={`${segLen} ${c}`}
                  strokeDashoffset={seg.offset}
                />
              ))}
            </g>
            {/* Active marker dot on purple segment */}
            <circle
              cx="101"
              cy="73"
              r="5.5"
              fill="#7C3AED"
              stroke="var(--color-surface-card)"
              strokeWidth="2.5"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="tabular-nums text-[30px] font-extrabold leading-none tracking-tight text-text-primary">
              {vo2Value}
            </span>
            <span className="mt-0.5 text-[10.5px] font-medium text-text-muted">mL/kg</span>
            <span className="mt-0.5 text-[11px] font-bold text-[#7E22CE]">Superior</span>
          </div>
        </div>

        {/* Right KPI column */}
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F8EE] px-2.5 py-1 text-[11.5px] font-bold text-macro-carbs">
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path
                  d="M2.5 9.5L9.5 2.5M9.5 2.5H4.8M9.5 2.5V7.2"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              +1,2 mL/kg
            </span>
            <p className="mt-1 text-[11.5px] font-medium text-text-muted">Últimos 30 días</p>
          </div>
          <div className="h-px bg-border-hairline" />
          <div>
            <p className="text-[14.5px] font-extrabold leading-tight text-text-primary">Top 10 %</p>
            <p className="text-[11.5px] font-medium text-text-muted">para tu edad</p>
          </div>
        </div>
      </div>

      {/* 12-week trend chart */}
      <div className="mt-3.5 border-t border-border-hairline pt-3">
        <p className="text-[11.5px] font-medium text-text-muted">Tendencia · 12 semanas</p>
        <svg
          viewBox="0 0 326 88"
          className="mt-1.5 h-[84px] w-full"
          role="img"
          aria-label="Tendencia de VO2 Max de las últimas 12 semanas"
        >
          <defs>
            <linearGradient id="vo2LineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--color-domain-running)" />
              <stop offset="55%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#7C3AED" />
            </linearGradient>
            <linearGradient id="vo2AreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          <line x1="8" y1="12" x2="294" y2="12" stroke="#EDEDF2" strokeWidth="1" />
          <line
            x1="8"
            y1="38"
            x2="294"
            y2="38"
            stroke="#C7C7CC"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <line x1="8" y1="64" x2="294" y2="64" stroke="#EDEDF2" strokeWidth="1" />

          <path
            d="M8 52 C46 50 76 47 108 42 C142 39 172 34 206 30 C238 26 266 25 294 23 L294 64 L8 64 Z"
            fill="url(#vo2AreaGrad)"
          />
          <path
            d="M8 52 C46 50 76 47 108 42 C142 39 172 34 206 30 C238 26 266 25 294 23"
            fill="none"
            stroke="url(#vo2LineGrad)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle
            cx="294"
            cy="23"
            r="4"
            fill="#7C3AED"
            stroke="var(--color-surface-card)"
            strokeWidth="1.8"
          />

          <text x="304" y="15" fill="var(--color-text-tertiary)" fontSize="10" fontWeight="500">
            56
          </text>
          <text x="304" y="41" fill="#7E22CE" fontSize="10" fontWeight="700">
            53
          </text>
          <text x="304" y="67" fill="var(--color-text-tertiary)" fontSize="10" fontWeight="500">
            50
          </text>

          <text x="8" y="82" fill="var(--color-text-tertiary)" fontSize="10" fontWeight="500">
            Sep
          </text>
          <text x="102" y="82" fill="var(--color-text-tertiary)" fontSize="10" fontWeight="500">
            Oct
          </text>
          <text x="196" y="82" fill="var(--color-text-tertiary)" fontSize="10" fontWeight="500">
            Nov
          </text>
          <text x="278" y="82" fill="var(--color-text-primary)" fontSize="10" fontWeight="700">
            Hoy
          </text>
        </svg>
      </div>
    </section>
  );
}

export function EntrenoProgresionView({
  profile,
  onOpenRoutines,
}: {
  profile: ScenarioProfile;
  onOpenRoutines: () => void;
}) {
  const isVeto = profile.briefing.hasSafetyVeto;
  const activeRoutine =
    profile.savedRoutines.find((r) => r.id === profile.activeRoutineId) ??
    profile.savedRoutines[0] ??
    null;
  const muscleGroups: MuscleGroupTag[] = activeRoutine?.muscleGroups ?? [
    "chest",
    "shoulders",
    "back",
    "arms",
    "core",
  ];
  const maxKm = 50;

  return (
    <div data-testid="entreno-progresion-view" className="space-y-3 pb-1">
      {/* 1. VO2 Max card */}
      <Vo2MaxCard isVeto={isVeto} />

      {/* 2. Volumen semanal de running (6 weeks) */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#005EC4]">
            <RunnerIcon className="h-4 w-4" />
            <h2 className="text-[14px] font-bold">Volumen semanal de running</h2>
          </div>
          <span className="text-[11px] font-medium text-text-muted">Últimas 6 sem.</span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1">
            <span className="tabular-nums text-[28px] font-extrabold leading-none tracking-tight text-text-primary">
              38,4
            </span>
            <span className="text-[13px] font-semibold text-text-muted">km</span>
          </div>
          <span className="rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[11px] font-bold text-[#005EC4]">
            96 % meta
          </span>
        </div>

        {/* 6-week bar chart with dashed 40 km target line & aligned right Y-axis */}
        <div
          className="mt-3"
          role="img"
          aria-label="Volumen semanal de running de las últimas 6 semanas"
        >
          <div className="flex items-stretch gap-2">
            {/* Bar area + horizontal grid lines */}
            <div className="relative h-[96px] flex-1">
              <div
                className="pointer-events-none absolute inset-x-0 top-0 border-t border-[#EDEDF2]"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-x-0 top-[20%] border-t border-dashed border-[#A8C9FA]"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-x-0 top-[60%] border-t border-[#EDEDF2]"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-[#EDEDF2]"
                aria-hidden="true"
              />

              <div className="relative z-10 grid h-full grid-cols-6 items-end gap-2 px-1">
                {WEEKLY_RUNNING_BARS.map((bar) => {
                  const heightPct = Math.round((bar.km / maxKm) * 100);
                  const projectedPct = bar.projectedKm
                    ? Math.round((bar.projectedKm / maxKm) * 100)
                    : null;

                  return (
                    <div key={bar.label} className="relative flex h-full items-end justify-center">
                      {projectedPct !== null && (
                        <div
                          className="absolute bottom-0 w-7 rounded-t-[8px] border-[1.5px] border-dashed border-domain-running bg-[#EAF3FF]/65"
                          style={{ height: `${projectedPct}%` }}
                          aria-hidden="true"
                        />
                      )}
                      <div
                        className={`relative z-10 w-7 rounded-t-[8px] ${
                          bar.highlight ? "bg-domain-running" : "bg-[#85BEFF]"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Y-axis ticks positioned exactly on 50 / 40 / 20 / 0 gridlines */}
            <div className="relative h-[96px] w-5 shrink-0 text-right text-[9.5px] tabular-nums">
              <span className="absolute right-0 -top-1.5 text-text-tertiary">50</span>
              <span className="absolute right-0 top-[20%] -translate-y-1/2 font-bold text-[#005EC4]">
                40
              </span>
              <span className="absolute right-0 top-[60%] -translate-y-1/2 text-text-tertiary">
                20
              </span>
              <span className="absolute right-0 -bottom-1 text-text-tertiary">0</span>
            </div>
          </div>

          {/* X-axis labels */}
          <div className="mt-1.5 grid grid-cols-6 gap-1 pr-7 text-center">
            {WEEKLY_RUNNING_BARS.map((bar) => (
              <span
                key={bar.label}
                className={`tabular-nums text-[9.5px] ${
                  bar.label === "Hoy" ? "font-bold text-[#005EC4]" : "font-medium text-text-muted"
                }`}
              >
                {bar.label}
              </span>
            ))}
          </div>
        </div>

        <p className="mt-2.5 text-[11px] font-medium text-text-muted">
          38,4 km hechos · 7,8 km pendientes hoy
        </p>
      </section>

      {/* 3. Progresión de fuerza */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-domain-strength-ink">
            <DumbbellIcon className="h-4 w-4 text-domain-strength" />
            <h2 className="text-[14px] font-bold">Progresión de fuerza</h2>
          </div>
          <span className="tabular-nums rounded-full bg-[#E8F8EE] px-2.5 py-0.5 text-[11px] font-bold text-macro-carbs">
            +6,8 % · 30D
          </span>
        </div>

        <div className="mt-2">
          <MuscleMapSvg muscleGroups={muscleGroups} />
          <p className="mt-1 text-center text-[11px] font-medium text-text-muted">
            Estímulo últimos 7 días
          </p>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {STRENGTH_GROUP_TILES.map((tile) => (
            <button
              key={tile.label}
              type="button"
              onClick={onOpenRoutines}
              className="rounded-[16px] bg-[#F7F7FA] p-3 text-left transition-colors hover:bg-[#EFEFF5]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[11.5px] font-semibold text-text-primary">
                  {tile.label}
                </span>
                <ChevronRightIcon className="h-3 w-3 shrink-0 text-text-tertiary" />
              </div>
              <div className="mt-2 flex items-end justify-between gap-2">
                <span
                  className={`tabular-nums text-[16px] font-extrabold leading-none ${
                    tile.positive ? "text-macro-carbs" : "text-text-primary"
                  }`}
                >
                  {tile.delta}
                </span>
                <svg width="44" height="18" viewBox="0 0 44 18" fill="none" aria-hidden="true">
                  <path
                    d={tile.path}
                    stroke={tile.positive ? "#16A34A" : "#8E8E93"}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle
                    cx="42"
                    cy={
                      tile.positive
                        ? tile.label === "Pierna"
                          ? 2
                          : tile.label === "Espalda"
                            ? 4
                            : 3
                        : 6
                    }
                    r="2.4"
                    fill={tile.positive ? "#16A34A" : "#8E8E93"}
                  />
                </svg>
              </div>
            </button>
          ))}
        </div>

        <p className="mt-2.5 text-[10.5px] font-medium text-text-muted">
          Fuerza estimada (peso × reps) · vs. hace 30 días
        </p>
      </section>

      {/* 4. Carga y fatiga combinada */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-macro-carbs">
            <TrendUpIcon className="h-4 w-4" />
            <h2 className="text-[14px] font-bold">Carga y fatiga combinada</h2>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              isVeto ? "bg-[#FDECEC] text-macro-protein" : "bg-[#E8F8EE] text-macro-carbs"
            }`}
          >
            {isVeto ? "Alerta" : "Equilibrada"}
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between text-[10.5px] font-medium text-text-muted">
          <span>Baja</span>
          <span>Zona óptima</span>
          <span>Alta</span>
        </div>

        {/* Carga Cardio */}
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-bold text-text-primary">Carga Cardio</span>
            <span className="tabular-nums text-[11.5px] font-semibold text-text-muted">
              <strong className={isVeto ? "text-macro-protein" : "text-[#005EC4]"}>
                {isVeto ? "Alta" : "Moderada"}
              </strong>{" "}
              · Ratio {getAcwrModel(profile).ratioLabel}
            </span>
          </div>
          <div className="relative h-2.5 w-full rounded-full bg-[#F0F0F5]">
            <div className="absolute top-0 bottom-0 left-[32%] right-[32%] rounded-full bg-[#DCEBFF]" />
            <div
              className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm ${
                isVeto ? "bg-domain-hr" : "bg-domain-running"
              }`}
              style={{ left: isVeto ? "82%" : "54%" }}
            />
          </div>
        </div>

        {/* Fatiga Muscular / SNC */}
        <div className="mt-3 space-y-1.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-bold text-text-primary">Fatiga Muscular / SNC</span>
            <span className="tabular-nums text-[11.5px] font-semibold text-text-muted">
              <strong className="text-[#C45500]">{isVeto ? "Elevada" : "Baja"}</strong> · sRPE{" "}
              {isVeto ? "490" : "310"}
            </span>
          </div>
          <div className="relative h-2.5 w-full rounded-full bg-[#F0F0F5]">
            <div className="absolute top-0 bottom-0 left-[32%] right-[32%] rounded-full bg-[#FDE4CF]" />
            <div
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-domain-strength shadow-sm"
              style={{ left: isVeto ? "78%" : "38%" }}
            />
          </div>
        </div>

        {/* Bottom status pill */}
        <div className="mt-3 flex items-center gap-2 rounded-[14px] bg-surface-canvas px-3 py-2 text-[11.5px] font-semibold text-text-primary">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${isVeto ? "bg-domain-hr" : "bg-[#16A34A]"}`}
            aria-hidden="true"
          />
          <span>
            {isVeto
              ? "Límite de seguridad activo · Solo aeróbico suave Z2"
              : "Buen margen · Apto para sesión exigente"}
          </span>
        </div>

        <p className="mt-2.5 border-t border-border-hairline pt-2 text-[10px] text-text-muted">
          {MOBILE_AI_NOTICE}
        </p>
      </section>
    </div>
  );
}
