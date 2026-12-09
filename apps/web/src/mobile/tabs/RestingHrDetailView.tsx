import { useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { MOBILE_AI_NOTICE } from "../types";
import { DetailBackBar, ExpandArrowsIcon } from "./tabShared";

const RHR_7D_OPTIMAL = [
  { day: "S", val: 49 },
  { day: "D", val: 51 },
  { day: "L", val: 50 },
  { day: "M", val: 48.5 },
  { day: "X", val: 50 },
  { day: "J", val: 50.5 },
  { day: "Hoy", val: 49 },
] as const;

const RHR_30D_OPTIMAL = [
  { day: "S1", val: 50 },
  { day: "S2", val: 49.5 },
  { day: "S3", val: 51 },
  { day: "S4", val: 49 },
  { day: "S5", val: 48.5 },
  { day: "S6", val: 50 },
  { day: "Hoy", val: 49 },
] as const;

export function RestingHrDetailView() {
  const { state, setDetail } = useMockStore();
  const { profile } = state;
  const { health } = profile;
  const [range, setRange] = useState<"7D" | "30D">("7D");

  const isVeto = profile.accentTone === "hr";
  const baseSeries = range === "7D" ? RHR_7D_OPTIMAL : RHR_30D_OPTIMAL;
  const series = isVeto
    ? baseSeries.map((pt, idx) => ({
        ...pt,
        val: Math.round((pt.val + 5 + idx * 0.7) * 10) / 10,
      }))
    : baseSeries;

  const width = 286;
  const height = 104;
  const minVal = isVeto ? 48 : 44;
  const maxVal = isVeto ? 62 : 56;
  const toY = (v: number) =>
    10 + ((maxVal - Math.min(maxVal, Math.max(minVal, v))) / (maxVal - minVal)) * (height - 20);

  const bandTop = toY(52);
  const bandBottom = toY(47);

  const coords = series.map((pt, idx) => ({
    ...pt,
    x: 20 + (idx / (series.length - 1)) * (width - 40),
    y: toY(pt.val),
  }));
  const polyline = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <div data-testid="resting-hr-detail-view" className="space-y-3 pb-2">
      <DetailBackBar backLabel="Salud" title="FC en reposo" onBack={() => setDetail(null)} />

      {/* Hero metric block */}
      <div className="px-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C6C72]">
          FRECUENCIA CARDÍACA EN REPOSO
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <p className="tabular-nums text-[38px] font-extrabold leading-none tracking-tight text-text-primary">
            {health.restingHrBpm}
            <span className="ml-1.5 text-[18px] font-medium text-[#6C6C72]">lpm</span>
          </p>
          <span
            className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
              isVeto ? "bg-[#FDECEC] text-[#C41E16]" : "bg-[#E8F8EE] text-[#157A34]"
            }`}
          >
            {isVeto ? "Elevada (+7 lpm)" : "En rango basal"}
          </span>
        </div>
        <p className="mt-1.5 text-[12.5px] font-medium text-[#5A5A60]">
          Rango típico: 47–52 lpm · {isVeto ? "Pulso por encima de basal" : "Tendencia estable"}
        </p>
      </div>

      {/* Main SVG curve card */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Rango temporal de FC en reposo"
            className="inline-flex rounded-full bg-[#E5E5EA] p-0.5"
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
                    selected ? "bg-white text-text-primary shadow-xs" : "text-[#5A5A60]"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F2F7] text-[#5A5A60]"
            aria-hidden="true"
          >
            <ExpandArrowsIcon className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="mt-3 flex items-stretch gap-2">
          <div className="flex-1">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-[104px] w-full overflow-visible"
              role="img"
              aria-label="Evolución de frecuencia cardíaca en reposo"
            >
              <line x1="0" y1="10" x2={width} y2="10" stroke="#E5E5EA" strokeWidth="1" />
              <line
                x1="0"
                y1={height - 10}
                x2={width}
                y2={height - 10}
                stroke="#E5E5EA"
                strokeWidth="1"
              />

              {/* Pink baseline band */}
              <rect
                x="0"
                y={bandTop}
                width={width}
                height={Math.max(18, bandBottom - bandTop)}
                rx="6"
                fill="#FDECEC"
                opacity="0.72"
              />

              <polyline
                fill="none"
                stroke="#E0244D"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polyline}
              />

              {coords.map((pt) => (
                <circle
                  key={pt.day}
                  cx={pt.x}
                  cy={pt.y}
                  r={pt.day === "Hoy" ? 4.2 : 3.4}
                  fill="#E0244D"
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                />
              ))}
            </svg>
          </div>

          <div
            className="tabular-nums flex w-6 flex-col justify-between py-1 text-right text-[10px] font-medium"
            aria-hidden="true"
          >
            <span className="text-[#8E8E93]">{maxVal}</span>
            <span className="font-bold text-[#D7193C]">{isVeto ? "55" : "50"}</span>
            <span className="text-[#8E8E93]">{minVal}</span>
          </div>
        </div>

        <div className="mt-1 grid grid-cols-7 pr-8 text-center text-[11px]">
          {coords.map((pt) => (
            <span
              key={pt.day}
              className={
                pt.day === "Hoy" ? "font-bold text-text-primary" : "font-medium text-[#6C6C72]"
              }
            >
              {pt.day}
            </span>
          ))}
        </div>
      </section>

      {/* 3-column metrics strip */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="grid grid-cols-3 divide-x divide-border-hairline">
          <div className="pr-2">
            <p className="whitespace-nowrap text-[10.5px] font-medium text-[#6C6C72]">FC reposo</p>
            <p className="tabular-nums mt-1.5 text-[23px] font-extrabold leading-none text-text-primary">
              {health.restingHrBpm}
            </p>
            <p className="mt-1 text-[11px] text-[#5A5A60]">lpm hoy</p>
          </div>
          <div className="px-2.5">
            <p className="whitespace-nowrap text-[10.5px] font-medium text-[#6C6C72]">
              Media nocturna
            </p>
            <p className="tabular-nums mt-1.5 text-[23px] font-extrabold leading-none text-text-primary">
              {health.restingHrBpm + 2}
            </p>
            <p className="mt-1 text-[11px] text-[#5A5A60]">lpm en sueño</p>
          </div>
          <div className="pl-2.5">
            <p className="whitespace-nowrap text-[10.5px] font-medium text-[#6C6C72]">
              Recup. 1 min
            </p>
            <p className="tabular-nums mt-1.5 text-[23px] font-extrabold leading-none text-[#157A34]">
              -34
            </p>
            <p className="mt-1 text-[11px] font-semibold text-[#157A34]">lpm (HRR)</p>
          </div>
        </div>
      </section>

      {/* Interpretación fisiológica */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <h2 className="text-[14.5px] font-bold text-text-primary">Interpretación fisiológica</h2>
        <p className="mt-0.5 text-[12px] text-[#5A5A60]">
          Factores que elevan tu pulso basal (+4–6 lpm):
        </p>

        <div className="mt-3 space-y-2.5">
          <div className="rounded-[16px] bg-[#F2F2F7] p-3">
            <p className="text-[12.5px] font-bold text-text-primary">
              1. Carga acumulada sin descarga
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-[#5A5A60]">
              Suele acompañarse de VHR baja y sensación de piernas pesadas.
            </p>
          </div>

          <div className="rounded-[16px] bg-[#F2F2F7] p-3">
            <p className="text-[12.5px] font-bold text-text-primary">
              2. Sueño corto o cena tardía
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-[#5A5A60]">
              Retrasa la caída del pulso durante la primera mitad de la noche.
            </p>
          </div>

          <div className="rounded-[16px] bg-[#FDECEC] p-3">
            <p className="text-[12.5px] font-bold text-[#C41E16]">
              3. Alcohol o inicio de infección
            </p>
            <p className="mt-1 text-[11.5px] leading-snug text-[#5A5A60]">
              Si 2 o más constantes salen de rango, prioriza rodaje suave o descanso.
            </p>
          </div>
        </div>
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
    </div>
  );
}
