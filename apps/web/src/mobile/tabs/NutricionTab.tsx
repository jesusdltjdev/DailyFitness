import { useState } from "react";
import {
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  type DashboardWeekBalanceDay,
  formatChoRangeEs,
  formatSignedIntegerEs,
  REACTIVE_REST_TITLE,
} from "../data";
import { NUTRITION_GOAL_CONFIG, useMockStore } from "../MockStoreContext";
import { isDemoScenario, MOBILE_AI_NOTICE } from "../types";
import { NutritionGoalModal } from "./NutritionGoalModal";
import {
  AppleIcon,
  BoltIcon,
  CalendarIcon,
  ChevronRightIcon,
  DashboardErrorCard,
  DashboardLoadingCard,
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

const COLD_START_BANK_DAYS: readonly DashboardWeekBalanceDay[] = [
  { day: "L", isoDate: "cold-1", balanceKcal: null, label: "", kind: "empty", isToday: false },
  { day: "M", isoDate: "cold-2", balanceKcal: null, label: "", kind: "empty", isToday: false },
  { day: "X", isoDate: "cold-3", balanceKcal: null, label: "", kind: "empty", isToday: false },
  { day: "J", isoDate: "cold-4", balanceKcal: null, label: "", kind: "empty", isToday: false },
  { day: "V", isoDate: "cold-5", balanceKcal: null, label: "", kind: "today", isToday: true },
  { day: "S", isoDate: "cold-6", balanceKcal: null, label: "", kind: "empty", isToday: false },
  { day: "D", isoDate: "cold-7", balanceKcal: null, label: "", kind: "empty", isToday: false },
];

export function NutricionTab() {
  const { state, setDetail, reloadDashboard, recalculateDayNutrition } = useMockStore();
  const {
    activeScenarioId,
    profile,
    nutritionGoalMode,
    weightEntries,
    dashboard,
    dashboardStatus,
    dashboardError,
    isRestMode,
    nutritionRecalculateStatus,
    nutritionRecalculateError,
    nutritionRecalculateLastVariant,
  } = state;
  const { nutrition, briefing } = profile;
  const isDemo = isDemoScenario(activeScenarioId);

  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);

  const isRecalculating = nutritionRecalculateStatus === "submitting";
  const goalCfg = NUTRITION_GOAL_CONFIG[nutritionGoalMode];

  const latestWeight = weightEntries[0] ?? {
    id: "fallback",
    weightKg: 73.2,
    bodyFatPct: 14.8,
    source: "Apple Salud",
    dateLabel: "Hoy 07:30",
  };

  const renderContent = () => {
    const intake = dashboard ? dashboard.nutrition.intake.value : null;
    const kcalTarget = nutrition.kcalTarget;
    const kcalRest = nutrition.kcalRest;
    const extraTrainingKcal = isRestMode
      ? 0
      : (nutrition.trainingExtraKcal ??
        (dashboard ? dashboard.nutrition.trainingKcal.value : Math.max(0, kcalTarget - kcalRest)));
    const remainingKcal = intake ? kcalTarget - intake.kcal : null;

    const proteinPct = intake
      ? Math.min(100, Math.round((intake.proteinG / Math.max(1, nutrition.proteinG)) * 100))
      : 0;
    const carbsPct = intake
      ? Math.min(100, Math.round((intake.carbsG / Math.max(1, nutrition.carbsG)) * 100))
      : 0;
    const fatPct = intake
      ? Math.min(100, Math.round((intake.fatG / Math.max(1, nutrition.fatG)) * 100))
      : 0;

    const markerPct = intake
      ? Math.min(92, Math.max(12, Math.round((intake.kcal / Math.max(1, kcalTarget)) * 56)))
      : 50;
    const lowBand = Math.max(1200, kcalTarget - 150);
    const highBand = kcalTarget + 150;

    const sessionTitle = isRestMode
      ? REACTIVE_REST_TITLE
      : briefing.decision === "kept_plan"
        ? briefing.storedPlanTitle
        : briefing.proposedTitle;
    const shortSession = isRestMode
      ? REACTIVE_REST_TITLE
      : sessionTitle.split("+")[0]?.trim() || "Sesión de hoy";

    const fueling = dashboard?.nutrition.fueling;
    const hasRecalcFueling = nutrition.preWorkoutChoRangeG !== undefined;
    const preRange = hasRecalcFueling
      ? (nutrition.preWorkoutChoRangeG ?? [0, 0])
      : (fueling?.preChoRangeG.value ?? [45, 45]);
    const postPro = hasRecalcFueling
      ? (nutrition.postWorkoutProG ?? 0)
      : (fueling?.postProG.value ?? 30);
    const postChoRange = hasRecalcFueling
      ? (nutrition.postWorkoutChoRangeG ?? [0, 0])
      : (fueling?.postChoRangeG.value ?? [40, 40]);
    const hasPre = preRange[1] > 0;
    const hasPost = postPro > 0 || postChoRange[1] > 0;
    const showNoFueling = isRestMode || (hasRecalcFueling && !hasPre && !hasPost);
    const preLabel = hasPre ? `${formatChoRangeEs(preRange)} g CH` : "Sin toma previa";
    const postLabel = hasPost
      ? postChoRange[1] > 0
        ? `${postPro} g P + ${formatChoRangeEs(postChoRange)} g CH`
        : `${postPro} g P`
      : "Sin pauta post";
    const showRedsFloor =
      nutrition.redsFloorTriggered ?? Boolean(dashboard?.nutrition.redsFloorTriggered.value);

    const weekBalanceDays = dashboard
      ? dashboard.nutrition.weekBalanceDays.value
      : COLD_START_BANK_DAYS;
    const weeklyBankNet = dashboard ? dashboard.nutrition.weeklyBankNetKcal.value : 0;
    const maxAbsBalance = Math.max(
      140,
      ...weekBalanceDays.map((d) => Math.abs(d.balanceKcal ?? 0)),
    );
    const totalSaved = weekBalanceDays.reduce(
      (sum, d) => (d.balanceKcal != null && d.balanceKcal < 0 ? sum + d.balanceKcal : sum),
      0,
    );
    const totalReserved = weekBalanceDays.reduce(
      (sum, d) => (d.balanceKcal != null && d.balanceKcal > 0 ? sum + d.balanceKcal : sum),
      0,
    );

    const hydrationLabel = dashboard
      ? dashboard.nutrition.illustrativeHydrationL.value
      : nutrition.hydrationL;

    // Weight section (illustrative — not in Dashboard API)
    const weightMeta = dashboard?.illustrativeHealthExtras.weight.value ?? {
      startKg: 76.2,
      goalKg: 72.0,
      weeklyRateLabel: "−0,30 kg/sem",
      heightM: 1.78,
      bodyWaterPct: 61.4,
      bodyWaterKg: 45.1,
    };
    const trendKg = Math.round((latestWeight.weightKg + 0.2) * 10) / 10;
    const startKg = weightMeta.startKg;
    const goalKg = weightMeta.goalKg;
    const lostKg = Math.round((startKg - trendKg) * 10) / 10;
    const progressPct = Math.min(
      100,
      Math.max(5, Math.round(((startKg - trendKg) / (startKg - goalKg)) * 100)),
    );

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
      <>
        {isRestMode && (
          <section
            aria-label="Modo descanso activo"
            data-testid="nutrition-rest-banner"
            className="space-y-2 rounded-[20px] border border-[#BFE6CB] bg-[#E9F8EE] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[12.5px] font-bold text-[#157A34]">{REACTIVE_REST_TITLE}</p>
                <p className="text-[11px] font-medium text-[#1C1C1E]">
                  Presupuesto recalculado sin combustible de entreno (solo en esta sesión).
                </p>
              </div>
              <button
                type="button"
                disabled={isRecalculating}
                aria-busy={isRecalculating || undefined}
                onClick={() => {
                  void recalculateDayNutrition("planned_workout");
                }}
                className="shrink-0 rounded-full bg-[#0066DB] px-3 py-1.5 text-[11.5px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isRecalculating ? "Restaurando…" : "Restaurar sesión"}
              </button>
            </div>
            {nutritionRecalculateError && (
              <div
                role="alert"
                data-testid="nutrition-recalculate-error"
                className="space-y-1.5 rounded-[14px] border border-[#F3B6BE] bg-[#FDECEC] p-2.5 text-left"
              >
                <p className="text-[11.5px] font-semibold text-[#C41E16]">
                  {nutritionRecalculateError}
                </p>
                <button
                  type="button"
                  disabled={isRecalculating}
                  onClick={() => {
                    void recalculateDayNutrition(
                      nutritionRecalculateLastVariant ?? "planned_workout",
                    );
                  }}
                  className="rounded-full bg-[#C41E16] px-3 py-1 text-[11.5px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  Reintentar
                </button>
              </div>
            )}
          </section>
        )}

        {/* Card 1: Presupuesto de hoy (API budget + today intake) */}
        <section
          aria-label="Presupuesto de hoy"
          data-testid="nutrition-budget-card"
          className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
        >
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
              {isRestMode ? REACTIVE_REST_TITLE : `${goalCfg.label} · ${goalCfg.shortDelta}`}
            </button>
          </div>

          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <p className="tabular-nums text-[26px] font-extrabold leading-none tracking-tight text-text-primary">
              {formatNumberEs(intake ? intake.kcal : kcalTarget)}
              <span className="ml-1 text-[14.5px] font-medium text-[#6C6C72]">
                {intake ? `/ ${formatNumberEs(kcalTarget)} kcal` : "kcal objetivo"}
              </span>
            </p>
            <span className="tabular-nums text-[12px] font-medium text-[#5A5A60]">
              {remainingKcal == null
                ? "Sin ingesta"
                : remainingKcal >= 0
                  ? `Restan ${formatNumberEs(remainingKcal)} kcal`
                  : `${formatNumberEs(Math.abs(remainingKcal))} kcal por encima`}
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
            Base {formatNumberEs(kcalRest)} · Entreno +{formatNumberEs(extraTrainingKcal)} ·
            Hidratación {hydrationLabel}
          </p>

          {showRedsFloor && (
            <p className="mt-1 text-[11px] font-medium text-[#B54708]">
              Meta elevada al mínimo de energía disponible.
            </p>
          )}

          {/* 3-column macro breakdown */}
          <div className="mt-3.5 grid grid-cols-3 gap-2.5">
            <div>
              <p className="text-[11.5px] font-semibold text-[#C41E16]">Proteína</p>
              <p className="tabular-nums mt-0.5 text-[12.5px] font-bold text-text-primary">
                {intake
                  ? `${intake.proteinG} / ${nutrition.proteinG} g`
                  : `${nutrition.proteinG} g`}
              </p>
              <div className="mt-1.5 h-[4.5px] w-full overflow-hidden rounded-full bg-[#F0F0F5]">
                <div
                  className="h-full rounded-full bg-[#E02820]"
                  style={{ width: `${proteinPct}%` }}
                />
              </div>
            </div>

            <div>
              <p className="text-[11.5px] font-semibold text-[#157A34]">Carbos</p>
              <p className="tabular-nums mt-0.5 text-[12.5px] font-bold text-text-primary">
                {intake ? `${intake.carbsG} / ${nutrition.carbsG} g` : `${nutrition.carbsG} g`}
              </p>
              <div className="mt-1.5 h-[4.5px] w-full overflow-hidden rounded-full bg-[#F0F0F5]">
                <div
                  className="h-full rounded-full bg-[#24A148]"
                  style={{ width: `${carbsPct}%` }}
                />
              </div>
            </div>

            <div>
              <p className="text-[11.5px] font-semibold text-[#9A6700]">Grasas</p>
              <p className="tabular-nums mt-0.5 text-[12.5px] font-bold text-text-primary">
                {intake ? `${intake.fatG} / ${nutrition.fatG} g` : `${nutrition.fatG} g`}
              </p>
              <div className="mt-1.5 h-[4.5px] w-full overflow-hidden rounded-full bg-[#F0F0F5]">
                <div className="h-full rounded-full bg-[#EAB308]" style={{ width: `${fatPct}%` }} />
              </div>
            </div>
          </div>
        </section>

        {/* Card 2: Combustible de entreno (API pre/post ranges) -> pushes FuelingDetailView */}
        <button
          type="button"
          data-testid="nutrition-fueling-card"
          onClick={() => setDetail("fueling_detail")}
          className="w-full rounded-[24px] bg-white p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex shrink-0 items-center gap-1.5 text-[#005EC4]">
              <BoltIcon className="h-4 w-4 shrink-0" />
              <h2 className="whitespace-nowrap text-[13.5px] font-bold">Combustible de entreno</h2>
            </div>
            <span className="inline-flex min-w-0 max-w-[136px] items-center gap-0.5 text-[11.5px] font-medium text-[#5A5A60]">
              <span className="truncate">{shortSession}</span>
              <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-[#8E8E93]" />
            </span>
          </div>

          {showNoFueling ? (
            <p className="mt-3 rounded-[16px] bg-[#F5F5F9] px-3 py-2.5 text-[12px] font-medium text-[#5A5A60]">
              Día de descanso: sin combustible de entreno.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-[16px] bg-[#F5F5F9] p-3">
                <p className="text-[11px] font-medium text-[#6C6C72]">Pre · 60 min antes</p>
                <p className="tabular-nums mt-1 text-[16px] font-extrabold leading-tight text-[#157A34]">
                  {preLabel}
                </p>
                <p className="mt-0.5 text-[11px] text-[#5A5A60]">
                  {hasPre ? "Energía para la sesión" : "Día sin carga previa"}
                </p>
              </div>

              <div className="rounded-[16px] bg-[#F5F5F9] p-3">
                <p className="text-[11px] font-medium text-[#6C6C72]">Post · &lt; 45 min</p>
                <p className="tabular-nums mt-1 text-[14.5px] font-extrabold leading-tight text-text-primary">
                  {postLabel}
                </p>
                <p className="mt-0.5 text-[11px] text-[#5A5A60]">
                  {hasPost ? "Recuperación muscular" : "Solo nutrición diaria"}
                </p>
              </div>
            </div>
          )}
        </button>

        {/* Card 3: Balance calórico · 7 días (API week_balance + weekly_bank_net_kcal) */}
        <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-text-primary">
              <CalendarIcon className="h-4 w-4" />
              <h2 className="text-[13.5px] font-bold">Balance calórico · 7 días</h2>
            </div>
            <span className="tabular-nums text-[12px] font-bold text-[#157A34]">
              Banco {formatSignedIntegerEs(weeklyBankNet)} kcal
            </span>
          </div>

          <div className="mt-3 flex items-stretch gap-2">
            <div className="relative flex-1">
              <div
                className="pointer-events-none absolute inset-x-0 top-[56px] border-t border-dashed border-[#AEAEB2]"
                aria-hidden="true"
              />
              <div
                className="grid h-[100px] grid-cols-7 items-center"
                role="img"
                aria-label="Balance calórico de los últimos 7 días"
              >
                {weekBalanceDays.map((item) => {
                  const barHeight =
                    item.balanceKcal != null
                      ? Math.max(10, Math.round((Math.abs(item.balanceKcal) / maxAbsBalance) * 36))
                      : 0;

                  return (
                    <div
                      key={item.isoDate}
                      className={`relative flex h-full flex-col items-center ${
                        item.isToday ? "rounded-[12px] bg-[#EAF3FF]/75" : ""
                      }`}
                    >
                      {item.kind === "reserve" && (
                        <div className="absolute bottom-[44px] flex flex-col items-center">
                          <span className="tabular-nums mb-0.5 text-[9.5px] font-bold text-[#005EC4]">
                            {item.label}
                          </span>
                          <div
                            className="w-[18px] rounded-t-[5px] bg-[#007AFF]"
                            style={{ height: `${barHeight}px` }}
                          />
                        </div>
                      )}

                      {item.kind === "save" && (
                        <div className="absolute top-[56px] flex flex-col items-center">
                          <div
                            className="w-[18px] rounded-b-[5px] bg-[#24A148]/85"
                            style={{ height: `${barHeight}px` }}
                          />
                          <span className="tabular-nums mt-0.5 text-[9.5px] font-bold text-[#157A34]">
                            {item.label}
                          </span>
                        </div>
                      )}

                      {item.isToday && (
                        <span className="absolute top-[50px] h-3 w-3 rounded-full border-2 border-[#007AFF] bg-white" />
                      )}

                      {(item.kind === "target" || item.kind === "empty") && !item.isToday && (
                        <span className="absolute top-[52px] h-2 w-2 rounded-full bg-[#C7C7CC]" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              className="tabular-nums flex w-8 flex-col justify-between py-2 text-right text-[9.5px] font-medium text-[#6C6C72]"
              aria-hidden="true"
            >
              <span>+{formatNumberEs(maxAbsBalance)}</span>
              <span className="font-semibold text-text-primary">Meta</span>
              <span>−{formatNumberEs(maxAbsBalance)}</span>
            </div>
          </div>

          <div className="mt-1 grid grid-cols-7 pr-9 text-center text-[11px]">
            {weekBalanceDays.map((item) => (
              <span
                key={item.isoDate}
                aria-current={item.isToday ? "date" : undefined}
                className={item.isToday ? "font-bold text-[#005EC4]" : "font-medium text-[#6C6C72]"}
              >
                {item.day}
              </span>
            ))}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-3.5 text-[10.5px] font-medium text-[#5A5A60]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#24A148]" aria-hidden="true" />
              Ahorro ({formatSignedIntegerEs(totalSaved)})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#007AFF]" aria-hidden="true" />
              Exceso ({formatSignedIntegerEs(totalReserved)})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#C7C7CC]" aria-hidden="true" />
              En meta
            </span>
          </div>
        </section>

        {/* Card 4: Peso y etapa (illustrative — not in Dashboard API) */}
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
                Tendencia · Báscula {formatEsOneDecimal(latestWeight.weightKg)} ·{" "}
                {weightMeta.weeklyRateLabel}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[#E9F8EE] px-2.5 py-1 text-[11px] font-semibold text-[#157A34]">
              ~5 sem restantes
            </span>
          </div>

          <div className="mt-2.5 h-[6px] w-full overflow-hidden rounded-full bg-[#E5E5EA]">
            <div
              className="h-full rounded-full bg-[#24A148]"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="tabular-nums mt-1.5 flex items-center justify-between text-[11px]">
            <span className="text-[#6C6C72]">Inicio {formatEsOneDecimal(startKg)} kg</span>
            <span className="font-semibold text-[#157A34]">
              {lostKg >= 0
                ? `−${formatEsOneDecimal(lostKg)}`
                : `+${formatEsOneDecimal(Math.abs(lostKg))}`}{" "}
              kg logrados
            </span>
            <span className="font-bold text-text-primary">
              Meta {formatEsOneDecimal(goalKg)} kg
            </span>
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
                <line
                  x1="0"
                  y1={toWY(75)}
                  x2="280"
                  y2={toWY(75)}
                  stroke="#EFEFF4"
                  strokeWidth="1"
                />
                <line
                  x1="0"
                  y1={toWY(74)}
                  x2="280"
                  y2={toWY(74)}
                  stroke="#EFEFF4"
                  strokeWidth="1"
                />
                <line
                  x1="0"
                  y1={toWY(73)}
                  x2="280"
                  y2={toWY(73)}
                  stroke="#EFEFF4"
                  strokeWidth="1"
                />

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
      </>
    );
  };

  return (
    <div className="space-y-3 pb-2">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 pt-0.5">
        <div>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-text-primary">
            Nutrición
          </h1>
          {(!isDemo || dashboardStatus === "ready") && (
            <p className="text-[11px] font-medium text-[#6C6C72]">
              {dashboard ? dashboard.headerWeekdayShort.value : "Día 1 · Estimación inicial"}
            </p>
          )}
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

      {isDemo && dashboardStatus === "error" ? (
        <DashboardErrorCard
          errorMessage={dashboardError ?? DASHBOARD_NETWORK_ERROR_MESSAGE}
          onRetry={() => {
            void reloadDashboard();
          }}
        />
      ) : isDemo && (dashboardStatus !== "ready" || !dashboard) ? (
        <DashboardLoadingCard sectionLabel="Nutrición" />
      ) : (
        renderContent()
      )}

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
