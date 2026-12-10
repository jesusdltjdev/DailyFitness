import { useState } from "react";
import { NUTRITION_GOAL_CONFIG, useMockStore } from "../MockStoreContext";
import { MOBILE_AI_NOTICE } from "../types";
import { NutritionGoalModal } from "./NutritionGoalModal";
import {
  AppleIcon,
  BoltIcon,
  CalendarIcon,
  ChevronRightIcon,
  formatNumberEs,
  ScaleIcon,
  SettingsSunIcon,
} from "./tabShared";
import { WeightLogModal } from "./WeightLogModal";

function formatEsOneDecimal(value: number): string {
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

const CALORIE_BANK_DAYS = [
  { day: "L", delta: -100, label: "-100", kind: "save" as const },
  { day: "M", delta: -70, label: "-70", kind: "save" as const },
  { day: "X", delta: -50, label: "-50", kind: "save" as const },
  { day: "J", delta: 0, label: "", kind: "target" as const },
  { day: "V", delta: 0, label: "", kind: "today" as const },
  { day: "S", delta: 220, label: "+220", kind: "reserve" as const },
  { day: "D", delta: 0, label: "", kind: "target" as const },
] as const;

export function NutricionTab() {
  const { state, setDetail } = useMockStore();
  const { profile, nutritionGoalMode, weightEntries } = state;
  const { nutrition, briefing } = profile;

  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);

  const goalCfg = NUTRITION_GOAL_CONFIG[nutritionGoalMode];
  const extraTrainingKcal = Math.max(0, nutrition.kcalTarget - nutrition.kcalRest);
  const consumedKcal = Math.max(0, nutrition.kcalTarget - 660);
  const remainingKcal = Math.max(0, nutrition.kcalTarget - consumedKcal);

  const consumedProtein = Math.round(nutrition.proteinG * 0.84);
  const consumedCarbs = Math.round(nutrition.carbsG * 0.74);
  const consumedFat = Math.round(nutrition.fatG * 0.74);

  const markerPct = Math.min(
    92,
    Math.max(12, Math.round((consumedKcal / nutrition.kcalTarget) * 56)),
  );
  const lowBand = Math.max(1200, nutrition.kcalTarget - 150);
  const highBand = nutrition.kcalTarget + 150;

  const sessionTitle =
    briefing.decision === "kept_plan" ? briefing.storedPlanTitle : briefing.proposedTitle;
  const shortSession = sessionTitle.split("+")[0]?.trim() || "Series 5×800 m";

  const latestWeight = weightEntries[0] ?? {
    id: "fallback",
    weightKg: 73.2,
    bodyFatPct: 14.8,
    source: "Apple Salud",
    dateLabel: "Hoy 07:30",
  };
  const trendKg = Math.round((latestWeight.weightKg + 0.2) * 10) / 10;
  const startKg = 76.2;
  const goalKg = 72.0;
  const lostKg = Math.round((startKg - trendKg) * 10) / 10;
  const progressPct = Math.min(
    100,
    Math.max(5, Math.round(((startKg - trendKg) / (startKg - goalKg)) * 100)),
  );

  // Weight spark curve matching Tab_04_Nutricion.png
  const wPoints = [
    { label: "S1", x: 10, trend: 74.3, raw: 74.5 },
    { label: "S2", x: 54, trend: 74.1, raw: 74.0 },
    { label: "S3", x: 98, trend: 73.9, raw: 74.2 },
    { label: "S4", x: 142, trend: 73.8, raw: 73.7 },
    { label: "S5", x: 186, trend: 73.6, raw: 73.8 },
    { label: "S6", x: 230, trend: 73.5, raw: 73.3 },
    { label: "Hoy", x: 274, trend: trendKg, raw: latestWeight.weightKg },
  ];
  const minW = 71.7;
  const maxW = 75.2;
  const wSvgH = 98;
  const toWY = (v: number) =>
    8 + ((maxW - Math.min(maxW, Math.max(minW, v))) / (maxW - minW)) * (wSvgH - 16);
  const wPolyline = wPoints.map((p) => `${p.x},${toWY(p.trend).toFixed(1)}`).join(" ");
  const wArea = `10,${wSvgH - 8} ${wPolyline} 274,${wSvgH - 8}`;
  const goalLineY = toWY(goalKg);

  return (
    <div className="space-y-3 pb-2">
      {/* Header matching Tab_04_Nutricion.png */}
      <header className="flex items-center justify-between gap-2 pt-0.5">
        <div>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-text-primary">
            Nutrición
          </h1>
          <p className="text-[11px] font-medium text-[#6C6C72]">Viernes, 4 dic</p>
        </div>
        <button
          type="button"
          aria-label="Ajustar meta nutricional"
          onClick={() => setShowGoalModal(true)}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border-hairline/70 bg-white text-text-primary shadow-[0_2px_8px_rgba(28,28,30,0.06)] transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          <SettingsSunIcon className="h-[18px] w-[18px]" />
        </button>
      </header>

      {/* Card 1: Presupuesto de hoy matching Tab_04_Nutricion.png */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#157A34]">
            <AppleIcon className="h-4 w-4" />
            <h2 className="text-[13.5px] font-bold">Presupuesto de hoy</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowGoalModal(true)}
            className="rounded-full bg-[#E9F8EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#157A34] transition-opacity hover:opacity-80"
          >
            {goalCfg.label} · {goalCfg.shortDelta}
          </button>
        </div>

        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <p className="tabular-nums text-[26px] font-extrabold leading-none tracking-tight text-text-primary">
            {formatNumberEs(consumedKcal)}
            <span className="ml-1 text-[14.5px] font-medium text-[#6C6C72]">
              / {formatNumberEs(nutrition.kcalTarget)} kcal
            </span>
          </p>
          <span className="tabular-nums text-[12px] font-medium text-[#5A5A60]">
            Restan {formatNumberEs(remainingKcal)} kcal
          </span>
        </div>

        {/* Zone bar with black marker */}
        <div className="relative mt-3.5">
          <div className="flex h-[8px] w-full overflow-hidden rounded-full">
            <div className="h-full w-[44%] bg-[#D97706]" />
            <div className="h-full w-[34%] bg-[#24A148]" />
            <div className="h-full w-[22%] bg-[#E02820]" />
          </div>
          <div
            className="absolute top-1/2 h-[18px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-[#1C1C1E] shadow-xs"
            style={{ left: `${markerPct}%` }}
            aria-hidden="true"
          />
        </div>

        <div className="tabular-nums mt-1.5 flex items-center justify-between px-12 text-[10px] font-medium text-[#5A5A60]">
          <span>{formatNumberEs(lowBand)}</span>
          <span>{formatNumberEs(highBand)}</span>
        </div>

        <p className="tabular-nums mt-1 text-[11px] font-medium text-[#6C6C72]">
          Base {formatNumberEs(nutrition.kcalRest)} · Entreno +{formatNumberEs(extraTrainingKcal)} ·
          Hidratación {nutrition.hydrationL}
        </p>

        {/* 3-column macro breakdown */}
        <div className="mt-3.5 grid grid-cols-3 gap-2.5">
          <div>
            <p className="text-[11.5px] font-semibold text-[#C41E16]">Proteína</p>
            <p className="tabular-nums mt-0.5 text-[12.5px] font-bold text-text-primary">
              {consumedProtein} / {nutrition.proteinG} g
            </p>
            <div className="mt-1.5 h-[4.5px] w-full overflow-hidden rounded-full bg-[#F0F0F5]">
              <div className="h-full rounded-full bg-[#E02820]" style={{ width: "84%" }} />
            </div>
          </div>

          <div>
            <p className="text-[11.5px] font-semibold text-[#157A34]">Carbos</p>
            <p className="tabular-nums mt-0.5 text-[12.5px] font-bold text-text-primary">
              {consumedCarbs} / {nutrition.carbsG} g
            </p>
            <div className="mt-1.5 h-[4.5px] w-full overflow-hidden rounded-full bg-[#F0F0F5]">
              <div className="h-full rounded-full bg-[#24A148]" style={{ width: "74%" }} />
            </div>
          </div>

          <div>
            <p className="text-[11.5px] font-semibold text-[#9A6700]">Grasas</p>
            <p className="tabular-nums mt-0.5 text-[12.5px] font-bold text-text-primary">
              {consumedFat} / {nutrition.fatG} g
            </p>
            <div className="mt-1.5 h-[4.5px] w-full overflow-hidden rounded-full bg-[#F0F0F5]">
              <div className="h-full rounded-full bg-[#EAB308]" style={{ width: "74%" }} />
            </div>
          </div>
        </div>
      </section>

      {/* Card 2: Combustible de entreno -> pushes FuelingDetailView */}
      <button
        type="button"
        onClick={() => setDetail("fueling_detail")}
        className="w-full rounded-[24px] bg-white p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex shrink-0 items-center gap-1.5 text-[#005EC4]">
            <BoltIcon className="h-4 w-4 shrink-0" />
            <h2 className="whitespace-nowrap text-[13.5px] font-bold">Combustible de entreno</h2>
          </div>
          <span className="inline-flex min-w-0 max-w-[116px] items-center gap-0.5 text-[11.5px] font-medium text-[#5A5A60]">
            <span className="truncate">{shortSession}</span>
            <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-[#8E8E93]" />
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-[16px] bg-[#F5F5F9] p-3">
            <p className="text-[11px] font-medium text-[#6C6C72]">Pre · 60 min antes</p>
            <p className="tabular-nums mt-1 text-[17px] font-extrabold leading-tight text-[#157A34]">
              45 g CH
            </p>
            <p className="mt-0.5 text-[11px] text-[#5A5A60]">Energía para la sesión</p>
          </div>

          <div className="rounded-[16px] bg-[#F5F5F9] p-3">
            <p className="text-[11px] font-medium text-[#6C6C72]">Post · &lt; 45 min</p>
            <p className="tabular-nums mt-1 text-[15px] font-extrabold leading-tight text-text-primary">
              30 g P + 40 g CH
            </p>
            <p className="mt-0.5 text-[11px] text-[#5A5A60]">Recuperación muscular</p>
          </div>
        </div>
      </button>

      {/* Card 3: Balance calórico · 7 días matching Tab_04_Nutricion.png */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-text-primary">
            <CalendarIcon className="h-4 w-4" />
            <h2 className="text-[13.5px] font-bold">Balance calórico · 7 días</h2>
          </div>
          <span className="text-[12px] font-bold text-[#157A34]">Reserva +220 kcal</span>
        </div>

        <div className="mt-3 flex items-stretch gap-2">
          <div className="relative flex-1">
            {/* Baseline (Meta) */}
            <div
              className="pointer-events-none absolute inset-x-0 top-[56px] border-t border-dashed border-[#AEAEB2]"
              aria-hidden="true"
            />
            <div
              className="grid h-[100px] grid-cols-7 items-center"
              role="img"
              aria-label="Balance calórico de los últimos 7 días"
            >
              {CALORIE_BANK_DAYS.map((item) => (
                <div
                  key={item.day}
                  className={`relative flex h-full flex-col items-center ${
                    item.kind === "today" ? "rounded-[12px] bg-[#EAF3FF]/75" : ""
                  }`}
                >
                  {item.kind === "reserve" && (
                    <div className="absolute bottom-[44px] flex flex-col items-center">
                      <span className="tabular-nums mb-0.5 text-[9.5px] font-bold text-[#005EC4]">
                        {item.label}
                      </span>
                      <div className="h-[36px] w-[18px] rounded-t-[5px] bg-[#007AFF]" />
                    </div>
                  )}

                  {item.kind === "save" && (
                    <div className="absolute top-[56px] flex flex-col items-center">
                      <div
                        className="w-[18px] rounded-b-[5px] bg-[#24A148]/85"
                        style={{
                          height: `${Math.max(10, Math.round(Math.abs(item.delta) * 0.22))}px`,
                        }}
                      />
                      <span className="tabular-nums mt-0.5 text-[9.5px] font-bold text-[#157A34]">
                        {item.label}
                      </span>
                    </div>
                  )}

                  {item.kind === "today" && (
                    <span className="absolute top-[50px] h-3 w-3 rounded-full border-2 border-[#007AFF] bg-white" />
                  )}

                  {item.kind === "target" && (
                    <span className="absolute top-[52px] h-2 w-2 rounded-full bg-[#C7C7CC]" />
                  )}
                </div>
              ))}
            </div>
          </div>

          <div
            className="tabular-nums flex w-8 flex-col justify-between py-2 text-right text-[9.5px] font-medium text-[#6C6C72]"
            aria-hidden="true"
          >
            <span>+200</span>
            <span className="font-semibold text-text-primary">Meta</span>
            <span>-140</span>
          </div>
        </div>

        <div className="mt-1 grid grid-cols-7 pr-9 text-center text-[11px]">
          {CALORIE_BANK_DAYS.map((item) => (
            <span
              key={item.day}
              aria-current={item.kind === "today" ? "date" : undefined}
              className={
                item.kind === "today" ? "font-bold text-[#005EC4]" : "font-medium text-[#6C6C72]"
              }
            >
              {item.day}
            </span>
          ))}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-3.5 text-[10.5px] font-medium text-[#5A5A60]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#24A148]" aria-hidden="true" />
            Ahorro (-220)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#007AFF]" aria-hidden="true" />
            Reserva (+220)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#C7C7CC]" aria-hidden="true" />
            En meta
          </span>
        </div>
      </section>

      {/* Card 4: Peso y etapa matching Tab_04_Nutricion.png */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <button
          type="button"
          onClick={() => setDetail("weight_detail")}
          className="flex w-full items-center justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          <div className="flex items-center gap-1.5 text-[#005EC4]">
            <ScaleIcon className="h-4 w-4" />
            <h2 className="text-[13.5px] font-bold">Peso y etapa</h2>
          </div>
          <span className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-[#157A34]">
            {goalCfg.label} · {progressPct}%
            <ChevronRightIcon className="h-3.5 w-3.5 text-[#8E8E93]" />
          </span>
        </button>

        <div className="mt-2 flex items-center justify-between gap-2">
          <div>
            <p className="tabular-nums text-[26px] font-extrabold leading-none text-text-primary">
              {formatEsOneDecimal(trendKg)}{" "}
              <span className="text-[13px] font-medium text-[#6C6C72]">kg</span>
            </p>
            <p className="mt-1 text-[11.5px] font-semibold text-[#157A34]">
              Tendencia · Báscula {formatEsOneDecimal(latestWeight.weightKg)} · −0,30/sem
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[#E9F8EE] px-2.5 py-1 text-[11px] font-semibold text-[#157A34]">
            ~5 sem restantes
          </span>
        </div>

        <div className="mt-2.5 h-[6px] w-full overflow-hidden rounded-full bg-[#E5E5EA]">
          <div className="h-full rounded-full bg-[#24A148]" style={{ width: `${progressPct}%` }} />
        </div>

        <div className="tabular-nums mt-1.5 flex items-center justify-between text-[11px]">
          <span className="text-[#6C6C72]">Inicio 76,2 kg</span>
          <span className="font-semibold text-[#157A34]">
            {lostKg >= 0
              ? `−${formatEsOneDecimal(lostKg)}`
              : `+${formatEsOneDecimal(Math.abs(lostKg))}`}{" "}
            kg logrados
          </span>
          <span className="font-bold text-text-primary">Meta 72,0 kg</span>
        </div>

        {/* Weight trend curve */}
        <div className="mt-3 flex items-stretch gap-2">
          <div className="flex-1">
            <svg
              viewBox={`0 0 284 ${wSvgH}`}
              className="h-[98px] w-full overflow-visible"
              role="img"
              aria-label="Tendencia de peso hacia la meta"
            >
              <line x1="0" y1={toWY(75)} x2="280" y2={toWY(75)} stroke="#EFEFF4" strokeWidth="1" />
              <line x1="0" y1={toWY(74)} x2="280" y2={toWY(74)} stroke="#EFEFF4" strokeWidth="1" />
              <line x1="0" y1={toWY(73)} x2="280" y2={toWY(73)} stroke="#EFEFF4" strokeWidth="1" />

              <polygon points={wArea} fill="rgba(0,122,255,0.09)" />

              <line
                x1="0"
                y1={goalLineY}
                x2="280"
                y2={goalLineY}
                stroke="#24A148"
                strokeDasharray="3 3"
                strokeWidth="1.3"
              />

              {wPoints.map((pt) => (
                <circle key={pt.label} cx={pt.x} cy={toWY(pt.raw)} r="2.2" fill="#AEAEB2" />
              ))}

              <polyline
                fill="none"
                stroke="#007AFF"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={wPolyline}
              />

              <circle
                cx={274}
                cy={toWY(trendKg)}
                r="4"
                fill="#007AFF"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            </svg>
          </div>

          <div
            className="tabular-nums flex w-6 flex-col justify-between py-1 text-right text-[9.5px] font-medium text-[#6C6C72]"
            aria-hidden="true"
          >
            <span>75</span>
            <span>74</span>
            <span>73</span>
            <span className="font-bold text-[#157A34]">72</span>
          </div>
        </div>

        <div className="mt-1 grid grid-cols-7 pr-7 text-center text-[10.5px]">
          {wPoints.map((pt) => (
            <span
              key={pt.label}
              className={
                pt.label === "Hoy" ? "font-bold text-text-primary" : "font-medium text-[#6C6C72]"
              }
            >
              {pt.label}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowWeightModal(true)}
          className="mt-3 w-full rounded-[14px] bg-[#F5F5F9] py-2.5 text-[13.5px] font-semibold text-[#005EC4] transition-colors hover:bg-[#EAF3FF]"
        >
          + Registrar peso
        </button>
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>

      {showGoalModal && <NutritionGoalModal onClose={() => setShowGoalModal(false)} />}

      {showWeightModal && (
        <WeightLogModal
          initialWeightKg={latestWeight.weightKg}
          initialBodyFatPct={latestWeight.bodyFatPct}
          onClose={() => setShowWeightModal(false)}
        />
      )}
    </div>
  );
}
