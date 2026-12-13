import { DASHBOARD_NETWORK_ERROR_MESSAGE, formatChoRangeEs } from "../data";
import { useMockStore } from "../MockStoreContext";
import { isDemoScenario, MOBILE_AI_NOTICE } from "../types";
import { DashboardErrorCard, DashboardLoadingCard, DetailBackBar } from "./tabShared";

function formatEsOneDecimal(value: number): string {
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

export function FuelingDetailView() {
  const { state, setDetail, reloadDashboard } = useMockStore();
  const { activeScenarioId, profile, weightEntries, dashboard, dashboardStatus, dashboardError } =
    state;
  const { briefing, nutrition } = profile;
  const isDemo = isDemoScenario(activeScenarioId);

  if (isDemo && dashboardStatus === "error") {
    return (
      <div data-testid="fueling-detail-view" className="space-y-3 pb-2">
        <DetailBackBar backLabel="Nutrición" title="Combustible" onBack={() => setDetail(null)} />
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
      <div data-testid="fueling-detail-view" className="space-y-3 pb-2">
        <DetailBackBar backLabel="Nutrición" title="Combustible" onBack={() => setDetail(null)} />
        <DashboardLoadingCard sectionLabel="Combustible" />
      </div>
    );
  }

  const latestWeight = weightEntries[0]?.weightKg ?? 73.2;
  const trendWeight = Math.round((latestWeight + 0.2) * 10) / 10;
  const todayItem =
    profile.week1Days.find((day) => day.status === "today" || day.status === "reallocated") ??
    profile.week1Days[4];

  const durationMin = todayItem?.durationMin ?? 42;
  const displayDuration = durationMin > 60 ? 40 : durationMin;
  const sessionTitle =
    briefing.decision === "kept_plan" ? briefing.storedPlanTitle : briefing.proposedTitle;
  const shortSession = sessionTitle.split("+")[0]?.trim() || "Sesión de hoy";
  const heroSessionHeading = /\d+\s*min/i.test(shortSession)
    ? shortSession
    : `${shortSession} · ${displayDuration} min`;

  const fueling = dashboard?.nutrition.fueling;
  const preRange = fueling?.preChoRangeG.value ?? [45, 60];
  const intraRange = fueling?.intraChoRangeGPerH.value ?? [0, 0];
  const requiresMix = fueling?.requiresGlucoseFructoseMix.value ?? false;
  const postPro = fueling?.postProG.value ?? 25;
  const postChoRange = fueling?.postChoRangeG.value ?? [50, 60];

  const hasPre = preRange[1] > 0;
  const hasIntra = intraRange[1] > 0;
  const hasPostPro = postPro > 0;
  const hasPostCho = postChoRange[1] > 0;

  const preExample =
    fueling?.illustrativePreExample.value ?? "1 plátano grande + 2 tostadas con miel";
  const preHydration = fueling?.illustrativePreHydrationMl.value ?? "370–515 mL";
  const postExample =
    fueling?.illustrativePostExample.value ?? "Yogur proteico + 50 g avena + fruta de temporada";
  const postHydration = fueling?.illustrativePostHydrationMl.value ?? "450–675 mL";

  return (
    <div data-testid="fueling-detail-view" className="space-y-3 pb-2">
      <DetailBackBar backLabel="Nutrición" title="Combustible" onBack={() => setDetail(null)} />

      {/* Top badge & session title */}
      <div className="px-1">
        <span className="inline-block rounded-full bg-[#EBF4FF] px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#0066DB]">
          PAUTA PERSONALIZADA · {formatEsOneDecimal(trendWeight)} KG
        </span>
        <h2 className="mt-2 text-[22px] font-extrabold leading-tight tracking-tight text-text-primary">
          {heroSessionHeading}
        </h2>
      </div>

      {/* Card 1: 1 · ANTES (PRE) (API CHO range; examples & mL illustrative) */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#EBF4FF] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#0066DB]">
            1 · ANTES (PRE)
          </span>
          <span className="text-[12px] font-medium text-[#6C6C72]">1–4 h antes</span>
        </div>

        <div className="mt-3 flex items-baseline gap-2.5">
          <p className="tabular-nums text-[26px] font-extrabold leading-none text-text-primary">
            {hasPre ? `${formatChoRangeEs(preRange)} g CH` : "Sin carga previa"}
          </p>
          {hasPre && <span className="text-[13px] font-medium text-[#6C6C72]">1 h antes</span>}
        </div>

        {hasPre && (
          <div className="mt-3 rounded-[16px] bg-[#F2F2F7] px-3.5 py-2.5">
            <p className="text-[11.5px] font-bold text-text-primary">Equivalencia real:</p>
            <p className="mt-0.5 text-[12.5px] text-[#5A5A60]">{preExample}</p>
          </div>
        )}

        <p className="mt-3 text-[12.5px]">
          <span className="font-bold text-[#0369A1]">Hidratación previa:</span>{" "}
          <span className="tabular-nums font-bold text-text-primary">{preHydration}</span>
        </p>
        <p className="mt-0.5 text-[11.5px] text-[#5A5A60]">
          {nutrition.preWorkoutNote || "Evita dosis muy concentradas justo antes de salir."}
        </p>
      </section>

      {/* Card 2: 2 · DURANTE (INTRA) (API intra CHO range & glucose/fructose mix) */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#E8F8EE] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#157A34]">
            2 · DURANTE (INTRA)
          </span>
          <span className="tabular-nums text-[12px] font-bold text-[#157A34]">
            Hoy: {displayDuration} min
          </span>
        </div>

        <p className="mt-3 text-[24px] font-extrabold leading-tight text-text-primary">
          {hasIntra ? `${formatChoRangeEs(intraRange)} g CH/h + agua` : "Solo agua hoy"}
        </p>
        <p className="mt-1 text-[12.5px] text-[#5A5A60]">
          {hasIntra
            ? requiresMix
              ? "Usa mezcla de glucosa y fructosa para favorecer la absorción intestinal."
              : "Aporta carbohidratos de rápida absorción repartidos durante la sesión."
            : "En esta sesión no necesitas geles ni carbohidratos intra-entreno."}
        </p>
      </section>

      {/* Card 3: 3 · DESPUÉS (POST) (API post protein & CHO range; examples & mL illustrative) */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#FFF2E6] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#B54708]">
            3 · DESPUÉS (POST)
          </span>
          <span className="text-[12px] font-medium text-[#6C6C72]">0–60 min tras acabar</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-[16px] bg-[#F5F5F9] p-3">
            <p className="text-[12px] font-bold text-[#C41E16]">Proteína</p>
            <p className="tabular-nums mt-1.5 text-[22px] font-extrabold leading-none text-text-primary">
              {hasPostPro ? `${postPro} g` : "—"}
            </p>
          </div>
          <div className="rounded-[16px] bg-[#F5F5F9] p-3">
            <p className="text-[12px] font-bold text-[#157A34]">Carbohidratos</p>
            <p className="tabular-nums mt-1.5 text-[22px] font-extrabold leading-none text-text-primary">
              {hasPostCho ? `${formatChoRangeEs(postChoRange)} g` : "—"}
            </p>
          </div>
        </div>

        {(hasPostPro || hasPostCho) && (
          <div className="mt-2.5 rounded-[16px] bg-[#F2F2F7] px-3.5 py-2.5">
            <p className="text-[11.5px] font-bold text-text-primary">Ejemplo rápido:</p>
            <p className="mt-0.5 text-[12.5px] text-[#5A5A60]">{postExample}</p>
          </div>
        )}

        <p className="mt-3 text-[12.5px]">
          <span className="font-bold text-[#0369A1]">Rehidratación:</span>{" "}
          <span className="tabular-nums font-bold text-text-primary">{postHydration}</span>{" "}
          <span className="text-[#5A5A60]">tras la sesión</span>
        </p>
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
    </div>
  );
}
