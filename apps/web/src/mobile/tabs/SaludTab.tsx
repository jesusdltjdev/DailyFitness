import { useMockStore } from "../MockStoreContext";
import { CANONICAL_MOCK_DATE, MOBILE_AI_NOTICE, type ScenarioId } from "../types";
import { HrvRangeBandChart, SleepSevenDayChart } from "./SaludCharts";
import {
  BoltIcon,
  ChevronRightIcon,
  HeartOutlineIcon,
  HeartPulseIcon,
  MoonIcon,
  ScaleIcon,
  StepsIcon,
  TrendUpIcon,
} from "./tabShared";

const WEEKLY_ACWR_SERIES: Record<ScenarioId, readonly number[]> = {
  hybrid_optimal: [0.96, 1.0, 0.98, 1.04, 1.06, 1.12, 1.08],
  fatigue_veto: [1.14, 1.18, 1.29, 1.35, 1.38, 1.28, 1.21],
  moderate_change: [1.02, 1.07, 1.11, 1.16, 1.19, 1.18, 1.13],
  missed_session: [0.95, 1.01, 0.99, 0.91, 0.98, 1.05, 1.02],
  onboarding: [0.9, 0.9, 0.9, 0.9, 0.95, 0.98, 0.96],
};

const SPARKLINE_DAYS = ["L", "M", "X", "J", "V", "S", "D"] as const;

function AcwrSparkline({ scenarioId, isAlert }: { scenarioId: ScenarioId; isAlert: boolean }) {
  const values = WEEKLY_ACWR_SERIES[scenarioId];
  const width = 280;
  const height = 68;
  const padX = 14;
  const padY = 10;
  const minVal = 0.75;
  const maxVal = 1.5;

  const points = values.map((val, index) => {
    const x = padX + (index / (values.length - 1)) * (width - padX * 2);
    const ratio = (val - minVal) / (maxVal - minVal);
    const y = height - padY - ratio * (height - padY * 2);
    return { x, y, val, day: SPARKLINE_DAYS[index] };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPoints = `${padX},${height - padY} ${polyline} ${width - padX},${height - padY}`;
  const strokeColor = isAlert ? "#E0244D" : "#007AFF";
  const fillColor = isAlert ? "rgba(224, 36, 77, 0.12)" : "rgba(0, 122, 255, 0.12)";
  const bandTop = height - padY - ((1.3 - minVal) / (maxVal - minVal)) * (height - padY * 2);
  const bandBottom = height - padY - ((0.8 - minVal) / (maxVal - minVal)) * (height - padY * 2);

  return (
    <div className="mt-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[68px] w-full overflow-visible"
        role="img"
        aria-label="Tendencia de carga y ACWR de los últimos 7 días"
      >
        <rect
          x={padX}
          y={bandTop}
          width={width - padX * 2}
          height={bandBottom - bandTop}
          rx="6"
          fill="#E9F8EE"
          opacity="0.72"
        />
        <polygon points={areaPoints} fill={fillColor} />
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {points.map((point, index) => {
          const isToday = index === 4;
          return (
            <circle
              key={point.day}
              cx={point.x}
              cy={point.y}
              r={isToday ? 4 : 2.5}
              fill={isToday ? strokeColor : "#FFFFFF"}
              stroke={strokeColor}
              strokeWidth={isToday ? 2 : 1.5}
            />
          );
        })}
      </svg>
      <div className="mt-1 grid grid-cols-7 text-center text-[10px] font-semibold">
        {SPARKLINE_DAYS.map((day) => (
          <span key={day} className={day === "V" ? "text-[#005EC4]" : "text-[#6C6C72]"}>
            {day}
          </span>
        ))}
      </div>
    </div>
  );
}

export function SaludTab() {
  const { state, setDetail } = useMockStore();
  const { activeScenarioId, profile, weightEntries } = state;
  const { health, fitness } = profile;

  const isVetoAlert = profile.accentTone === "hr";
  const latestWeight = weightEntries[0]?.weightKg ?? 73.2;
  const trendWeight = Math.round((latestWeight + 0.2) * 10) / 10;
  const trendWeightLabel = new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(trendWeight);

  const sleepScoreLabel =
    health.sleepScore >= 80
      ? `Score ${health.sleepScore} · Alto`
      : health.sleepScore >= 60
        ? `Score ${health.sleepScore} · Medio`
        : `Score ${health.sleepScore} · Bajo`;

  const hrvBadgeClass = isVetoAlert
    ? "bg-[#FDECEC] text-[#C41E16]"
    : profile.accentTone === "strength"
      ? "bg-[#FFF2E6] text-[#B54708]"
      : "bg-[#E9F8EE] text-[#157A34]";

  const cnsPct = isVetoAlert ? 48 : 88;

  return (
    <div className="space-y-3 pb-2">
      {/* Header matching Tab_02_Salud.png */}
      <header className="flex items-baseline justify-between gap-2 pt-0.5">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-text-primary">
          Salud
        </h1>
        <span className="text-[13px] font-medium text-[#6C6C72]">Hoy, 4 dic</span>
      </header>

      {profile.isColdStart && !profile.onboardingCompleted ? (
        <section className="space-y-2 rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <h2 className="text-[15px] font-bold text-text-primary">Salud en calibración inicial</h2>
          <p className="text-[12px] leading-relaxed text-[#5A5A60]">
            Todavía no hay noches registradas. Completa el alta inicial para comenzar la calibración
            de 7 noches de sueño, VFC y frecuencia cardíaca en reposo.
          </p>
          <p className="border-t border-border-hairline pt-2 text-[10px] text-text-muted">
            {MOBILE_AI_NOTICE}
          </p>
        </section>
      ) : (
        <>
          {/* Card 1: Fitness Score · Descanso pill */}
          <button
            type="button"
            onClick={() => setDetail("sleep_detail")}
            className="flex w-full items-center justify-between gap-3 rounded-[20px] bg-white px-3.5 py-3 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="tabular-nums flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFEFFE] text-[15px] font-extrabold text-[#4340B8]">
                {fitness.rest}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-bold text-text-primary">
                  Fitness Score · Descanso
                </p>
                <p className="tabular-nums text-[11.5px] font-medium text-[#6C6C72]">
                  {fitness.rest}/100 · Peso 30%
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${hrvBadgeClass}`}
              >
                {fitness.statusLabel}
              </span>
              <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
            </div>
          </button>

          {/* Card 2: Sueño · 7 días -> pushes SleepDetailView */}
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
                Media 7h 18m
                <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="tabular-nums text-[28px] font-extrabold leading-none tracking-tight text-text-primary">
                {health.sleepDurationLabel}
              </p>
              <span className="rounded-full bg-[#EFEFFE] px-3 py-1 text-[11.5px] font-semibold text-[#4340B8]">
                {sleepScoreLabel}
              </span>
            </div>

            <SleepSevenDayChart isLowSleep={health.sleepScore < 60} />
          </button>

          {/* Card 3: Variabilidad (VHR) -> pushes HrvDetailView */}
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
                Basal 62–76 ms
                <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="tabular-nums text-[28px] font-extrabold leading-none tracking-tight text-text-primary">
                {health.hrvMs > 0 ? health.hrvMs : "—"}
                <span className="ml-1 text-[14px] font-medium text-[#6C6C72]">ms</span>
              </p>
              <span
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold ${hrvBadgeClass}`}
              >
                {health.hrvStatusLabel}
              </span>
            </div>

            <HrvRangeBandChart range="7D" isVeto={isVetoAlert} basalLabel="Basal 62–76 ms" />
          </button>

          {/* 2-col row: FC en reposo (-> RestingHrDetailView) & Sistema SNC */}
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
                {health.restingHrBpm}{" "}
                <span className="text-[12px] font-medium text-[#6C6C72]">lpm</span>
              </p>
              <p className="mt-1 text-[11px] text-[#5A5A60]">
                Media nocturna {health.restingHrBpm + 2} lpm
              </p>
              <svg
                viewBox="0 0 128 24"
                className="mt-2 h-[22px] w-full overflow-visible"
                aria-hidden="true"
              >
                <polygon
                  points="2,22 4,7 28,11 54,14 78,10 102,17 124,14 124,22"
                  fill="rgba(224,36,77,0.1)"
                />
                <polyline
                  fill="none"
                  stroke="#E0244D"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points="4,7 28,11 54,14 78,10 102,17 124,14"
                />
                <circle cx="124" cy="14" r="2.8" fill="#E0244D" />
              </svg>
            </button>

            <section className="rounded-[22px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
              <div className="flex items-center gap-1 text-[12.5px] font-bold text-[#157A34]">
                <BoltIcon className="h-3.5 w-3.5" />
                <span>Sistema SNC</span>
              </div>
              <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
                {cnsPct}%
              </p>
              <span
                className={`mt-2.5 inline-block rounded-full px-3 py-0.5 text-[11.5px] font-semibold ${
                  isVetoAlert ? "bg-[#FDECEC] text-[#C41E16]" : "bg-[#E9F8EE] text-[#157A34]"
                }`}
              >
                {isVetoAlert ? "Fatigado" : "Recuperado"}
              </span>
            </section>
          </div>

          {/* 2-col row: Edad Fitness & Predisposición */}
          <div className="grid grid-cols-2 gap-2.5">
            <section className="rounded-[22px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
              <div className="flex items-center gap-1 text-[12.5px] font-bold text-[#005EC4]">
                <TrendUpIcon className="h-3.5 w-3.5" />
                <span>Edad Fitness</span>
              </div>
              <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
                24 <span className="text-[12.5px] font-medium text-[#6C6C72]">años</span>
              </p>
              <p className="mt-2 text-[11.5px] font-semibold text-[#157A34]">−5 vs cronológica</p>
            </section>

            <section className="rounded-[22px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
              <div className="flex items-center gap-1 text-[12.5px] font-bold text-[#005EC4]">
                <BoltIcon className="h-3.5 w-3.5" />
                <span>Predisposición</span>
              </div>
              <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
                {isVetoAlert ? 46 : 82}
                <span className="ml-0.5 text-[12.5px] font-medium text-[#6C6C72]">/100</span>
              </p>
              <span
                className={`mt-2 inline-block rounded-full px-3 py-0.5 text-[11.5px] font-semibold ${
                  isVetoAlert ? "bg-[#FDECEC] text-[#C41E16]" : "bg-[#EAF3FF] text-[#005EC4]"
                }`}
              >
                {isVetoAlert ? "Baja" : "Alta"}
              </span>
            </section>
          </div>

          {/* Card: Pasos diarios */}
          <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#B54708]">
                <StepsIcon className="h-4 w-4" />
                <h2 className="text-[13.5px] font-bold">Pasos diarios</h2>
              </div>
              <span className="text-[12px] font-medium text-[#6C6C72]">Meta 10.000</span>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="tabular-nums text-[24px] font-extrabold leading-none text-text-primary">
                9.420 <span className="text-[13px] font-medium text-[#6C6C72]">pasos</span>
              </p>
              <span className="rounded-full bg-[#FFF2E6] px-2.5 py-0.5 text-[11.5px] font-bold text-[#B54708]">
                94%
              </span>
            </div>

            <div className="mt-2.5 h-[6px] w-full overflow-hidden rounded-full bg-[#EFEFF4]">
              <div className="h-full rounded-full bg-[#E06500]" style={{ width: "94%" }} />
            </div>
            <p className="mt-2 text-[11.5px] text-[#5A5A60]">
              6,8 km recorridos · +840 pasos vs media 7D
            </p>
          </section>

          {/* Card: Constantes nocturnas matching Tab_02_Salud.png */}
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
                  {health.restingHrBpm + 2} lpm
                </span>
              </li>
              <li className="flex items-center justify-between py-2">
                <span className="inline-flex items-center gap-2 font-medium text-text-primary">
                  <span className="h-2 w-2 rounded-full bg-[#0A8FC7]" aria-hidden="true" />
                  Frecuencia respiratoria
                </span>
                <span className="tabular-nums font-bold text-text-primary">13,8 rpm</span>
              </li>
              <li className="flex items-center justify-between py-2 last:pb-0">
                <span className="inline-flex items-center gap-2 font-medium text-text-primary">
                  <span className="h-2 w-2 rounded-full bg-[#24A148]" aria-hidden="true" />
                  Oxígeno en sangre (SpO₂)
                </span>
                <span className="tabular-nums font-bold text-text-primary">98%</span>
              </li>
            </ul>
          </section>

          {/* Interactive Peso y composición card -> pushes WeightDetailView */}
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
                Tendencia −0,30 kg/sem · 14,8% grasa
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-[#005EC4]">
              <span>Ver detalle</span>
              <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
            </div>
          </button>

          {/* Carga y ACWR card */}
          <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-bold text-text-primary">Carga y ACWR</h2>
              <span
                className={`tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${hrvBadgeClass}`}
              >
                {health.acwrLabel}
              </span>
            </div>

            <p className="mt-1.5 text-[12px] leading-relaxed text-[#5A5A60]">
              {health.recoverySummary}
            </p>

            <AcwrSparkline scenarioId={activeScenarioId} isAlert={isVetoAlert} />

            <p className="mt-2.5 border-t border-border-hairline pt-2 text-[10px] text-text-muted">
              Zona óptima 0,80–1,30 · {CANONICAL_MOCK_DATE}
            </p>
            <p className="mt-1 text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
          </section>
        </>
      )}
    </div>
  );
}
