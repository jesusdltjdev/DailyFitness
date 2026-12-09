import { useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { MOBILE_AI_NOTICE } from "../types";
import { HrvRangeBandChart } from "./SaludCharts";
import { DetailBackBar, ExpandArrowsIcon } from "./tabShared";

export function HrvDetailView() {
  const { state, setDetail } = useMockStore();
  const { activeTab, profile } = state;
  const { health } = profile;
  const [range, setRange] = useState<"7D" | "30D">("7D");

  const backLabel = activeTab === "resumen" ? "Resumen" : "Salud";
  const isVeto = profile.accentTone === "hr";
  const markerLeftPct = isVeto ? 16 : 54;

  return (
    <div data-testid="hrv-detail-view" className="space-y-3 pb-2">
      <DetailBackBar
        backLabel={backLabel}
        title="Variabilidad (VHR)"
        onBack={() => setDetail(null)}
      />

      {/* Hero metric block */}
      <div className="px-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C6C72]">
          VARIABILIDAD NOCTURNA
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <p className="tabular-nums text-[38px] font-extrabold leading-none tracking-tight text-text-primary">
            {health.hrvMs}
            <span className="ml-1.5 text-[18px] font-medium text-[#6C6C72]">ms</span>
          </p>
          <span
            className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
              isVeto ? "bg-[#FDECEC] text-[#C41E16]" : "bg-[#E8F8EE] text-[#157A34]"
            }`}
          >
            {health.hrvStatusLabel}
          </span>
        </div>
        <p className="mt-1.5 text-[12.5px] font-medium text-[#5A5A60]">
          Basal personal: 62–76 ms · Media 7D: {isVeto ? "54 ms" : "67 ms"}
        </p>
      </div>

      {/* Main chart card with 7D / 30D toggle */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Rango temporal de VHR"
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

        <HrvRangeBandChart range={range} isVeto={isVeto} basalLabel="Basal 62–76 ms" />
      </section>

      {/* Posición respecto a tu basal */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13.5px] font-bold text-text-primary">
            Posición respecto a tu basal
          </h2>
          <span
            className={`tabular-nums text-[12px] font-bold ${
              isVeto ? "text-[#C41E16]" : "text-[#157A34]"
            }`}
          >
            {health.hrvMs} ms · {health.hrvStatusLabel}
          </span>
        </div>

        {/* 4-segment spectrum bar with indicator */}
        <div className="relative mt-3.5">
          <div className="flex h-[9px] w-full gap-0.5 overflow-hidden rounded-full">
            <div className="h-full w-[22%] bg-[#E02820]" />
            <div className="h-full w-[14%] bg-[#D97706]" />
            <div className="h-full w-[38%] bg-[#24A148]" />
            <div className="h-full w-[26%] bg-[#D97706]" />
          </div>
          <div
            className="absolute top-1/2 h-[20px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-[#1C1C1E] shadow-xs"
            style={{ left: `${markerLeftPct}%` }}
            aria-hidden="true"
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold">
          <span className="text-[#C41E16]">Bajo</span>
          <span className="text-[#157A34]">62–76 ms · Equilibrado</span>
          <span className="text-[#B45309]">Desequil.</span>
        </div>
      </section>

      {/* 2x2 Summary metrics card */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="grid grid-cols-2 divide-x divide-border-hairline">
          <div className="pb-3 pr-3">
            <p className="text-[11.5px] font-medium text-[#6C6C72]">Media 7 días</p>
            <p className="tabular-nums mt-1 text-[21px] font-extrabold leading-none text-text-primary">
              {isVeto ? "54 ms" : "67 ms"}
            </p>
            <p
              className={`mt-1 text-[11.5px] font-semibold ${
                isVeto ? "text-[#C41E16]" : "text-[#157A34]"
              }`}
            >
              {isVeto ? "Descenso sostenido" : "Tendencia estable"}
            </p>
          </div>
          <div className="pb-3 pl-3">
            <p className="text-[11.5px] font-medium text-[#6C6C72]">Pico nocturno</p>
            <p className="tabular-nums mt-1 text-[21px] font-extrabold leading-none text-text-primary">
              {isVeto ? "61 ms" : "94 ms"}
            </p>
            <p className="mt-1 text-[11.5px] font-medium text-[#5A5A60]">
              Registrado a las 03:40 h
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-border-hairline border-t border-border-hairline pt-3">
          <div className="pr-3">
            <p className="text-[11.5px] font-medium text-[#6C6C72]">Desviación vs basal</p>
            <p
              className={`tabular-nums mt-1 text-[21px] font-extrabold leading-none ${
                isVeto ? "text-[#C41E16]" : "text-[#157A34]"
              }`}
            >
              {isVeto ? "−18%" : "+1 ms"}
            </p>
            <p className="mt-1 text-[11.5px] font-medium text-[#5A5A60]">
              {isVeto ? "Por debajo de tu umbral" : "Dentro de tu rango"}
            </p>
          </div>
          <div className="pl-3">
            <p className="text-[11.5px] font-medium text-[#6C6C72]">Ventana nocturna</p>
            <p className="tabular-nums mt-1 text-[18px] font-extrabold leading-none text-text-primary">
              23:24–07:12
            </p>
            <p className="mt-1 text-[11.5px] font-medium text-[#5A5A60]">Promedio nocturno</p>
          </div>
        </div>
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
    </div>
  );
}
