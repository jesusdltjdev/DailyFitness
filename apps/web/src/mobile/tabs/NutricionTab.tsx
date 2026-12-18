import { useState } from "react";
import {
  columnCenterPct,
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  type DashboardWeekBalanceDay,
  formatChoRangeEs,
  formatSignedIntegerEs,
  getTodayIsoMadrid,
  lastNDays,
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

function buildColdStartBankDays(todayIso: string): readonly DashboardWeekBalanceDay[] {
  return lastNDays(todayIso, 7).map((slot) => ({
    day: slot.weekdayKey,
    isoDate: slot.isoDate,
    shortDateLabel: slot.shortDateLabel,
    balanceKcal: null,
    label: "",
    kind: slot.isToday ? "today" : "empty",
    isToday: slot.isToday,
  }));
}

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
    const asOfIso = dashboard?.asOf.value ?? getTodayIsoMadrid();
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
      : buildColdStartBankDays(asOfIso);
    const weeklyBankNet = dashboard ? dashboard.nutrition.weeklyBankNetKcal.value : 0;
    const maxAbsBalance = Math.max(
      100,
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

    // Weight section (illustrative — not in Dashboard API; X-axis derived via shared lastNDays)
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

    const weightAxisSlots = lastNDays(asOfIso, 7);
    const illustrativeWeights = [
      { trend: 74.0, raw: 74.1 },
      { trend: 73.9, raw: 73.8 },
      { trend: 73.8, raw: 74.0 },
      { trend: 73.7, raw: 73.6 },
      { trend: 73.6, raw: 73.7 },
      { trend: 73.5, raw: 73.3 },
      { trend: trendKg, raw: latestWeight.weightKg },
    ];
    const wPoints = weightAxisSlots.map((slot, idx) => {
      const sample = illustrativeWeights[idx] ?? { trend: trendKg, raw: latestWeight.weightKg };
      return {
        isoDate: slot.isoDate,
        day: slot.weekdayKey,
        shortDateLabel: slot.shortDateLabel,
        isToday: slot.isToday,
        xPct: columnCenterPct(idx, weightAxisSlots.length),
        trend: sample.trend,
        raw: sample.raw,
      };
    });

    const minW = 71.7;
    const maxW = 75.2;
    const wChartHeight = 98;
    const wPadTopPct = 8;
    const wPadBottomPct = 8;
    const wUsablePct = 100 - wPadTopPct - wPadBottomPct;
    const toWYPct = (v: number) =>
      wPadTopPct + ((maxW - Math.min(maxW, Math.max(minW, v))) / (maxW - minW)) * wUsablePct;
    const wPolyline = wPoints
      .map((p) => `${p.xPct.toFixed(2)},${toWYPct(p.trend).toFixed(2)}`)
      .join(" ");
    const wFirstX = wPoints[0]?.xPct.toFixed(2) ?? "7.14";
    const wLastX = wPoints.at(-1)?.xPct.toFixed(2) ?? "92.86";
    const wArea = `${wFirstX},${100 - wPadBottomPct} ${wPolyline} ${wLastX},${100 - wPadBottomPct}`;
    const goalLineYPct = toWYPct(goalKg);

    return (
      <>
        {isRestMode && (
          <section
            aria-label="Modo descanso activo"
            data-testid="nutrition-rest-banner"
            className="space-y-2 rounded-[20px] border border-domain-nutrition/30 bg-domain-nutrition/8 p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[12.5px] font-bold text-domain-nutrition-ink">
                  {REACTIVE_REST_TITLE}
                </p>
                <p className="text-[11px] font-medium text-text-primary">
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
                className="shrink-0 rounded-full bg-domain-running-ink px-3 py-1.5 text-[11.5px] font-semibold text-surface-card transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isRecalculating ? "Restaurando…" : "Restaurar sesión"}
              </button>
            </div>
            {nutritionRecalculateError && (
              <div
                role="alert"
                data-testid="nutrition-recalculate-error"
                className="space-y-1.5 rounded-[14px] border border-macro-protein/30 bg-macro-protein/10 p-2.5 text-left"
              >
                <p className="text-[11.5px] font-semibold text-macro-protein">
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
                  className="min-h-[44px] rounded-full bg-macro-protein px-3 py-1 text-[11px] font-semibold text-surface-card transition-opacity hover:opacity-90 disabled:opacity-50"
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
          className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-domain-nutrition-ink">
              <AppleIcon className="h-4 w-4" />
              <h2 className="text-[13.5px] font-bold">Presupuesto de hoy</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowGoalModal(true)}
              className="relative rounded-full bg-domain-nutrition/8 px-2.5 py-0.5 text-[11px] font-semibold text-domain-nutrition-ink transition-opacity after:absolute after:-inset-y-3 after:inset-x-0 after:content-[''] hover:opacity-80"
            >
              {isRestMode ? REACTIVE_REST_TITLE : `${goalCfg.label} · ${goalCfg.shortDelta}`}
            </button>
          </div>

          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <p className="tabular-nums text-[26px] font-extrabold leading-none tracking-tight text-text-primary">
              {formatNumberEs(intake ? intake.kcal : kcalTarget)}
              <span className="ml-1 text-[14.5px] font-medium text-text-muted">
                {intake ? `/ ${formatNumberEs(kcalTarget)} kcal` : "kcal objetivo"}
              </span>
            </p>
            <span className="tabular-nums text-[12px] font-medium text-text-secondary">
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
              <div className="h-full w-[44%] bg-domain-strength" />
              <div className="h-full w-[34%] bg-domain-nutrition" />
              <div className="h-full w-[22%] bg-domain-hr" />
            </div>
            <div
              className="absolute top-1/2 h-[18px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-surface-card bg-text-primary shadow-xs"
              style={{ left: `${markerPct}%` }}
              aria-hidden="true"
            />
          </div>

          <div className="tabular-nums mt-1.5 flex items-center justify-between px-12 text-[10px] font-medium text-text-secondary">
            <span>{formatNumberEs(lowBand)}</span>
            <span>{formatNumberEs(highBand)}</span>
          </div>

          <p className="tabular-nums mt-1 text-[11px] font-medium text-text-muted">
            Base {formatNumberEs(kcalRest)} · Entreno +{formatNumberEs(extraTrainingKcal)} ·
            Hidratación {hydrationLabel} (ilustr.)
          </p>

          {showRedsFloor && (
            <p className="mt-1 text-[11px] font-medium text-domain-strength-ink">
              Meta elevada al mínimo de energía disponible.
            </p>
          )}

          {/* 3-column macro breakdown */}
          <div className="mt-3.5 grid grid-cols-3 gap-2.5">
            <div>
              <p className="text-[11.5px] font-semibold text-macro-protein">Proteína</p>
              <p className="tabular-nums mt-0.5 text-[12.5px] font-bold text-text-primary">
                {intake
                  ? `${intake.proteinG} / ${nutrition.proteinG} g`
                  : `${nutrition.proteinG} g`}
              </p>
              <div className="mt-1.5 h-[4.5px] w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full bg-macro-protein"
                  style={{ width: `${proteinPct}%` }}
                />
              </div>
            </div>

            <div>
              <p className="text-[11.5px] font-semibold text-macro-carbs">Carbos</p>
              <p className="tabular-nums mt-0.5 text-[12.5px] font-bold text-text-primary">
                {intake ? `${intake.carbsG} / ${nutrition.carbsG} g` : `${nutrition.carbsG} g`}
              </p>
              <div className="mt-1.5 h-[4.5px] w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full bg-domain-nutrition"
                  style={{ width: `${carbsPct}%` }}
                />
              </div>
            </div>

            <div>
              <p className="text-[11.5px] font-semibold text-macro-fat-ink">Grasas</p>
              <p className="tabular-nums mt-0.5 text-[12.5px] font-bold text-text-primary">
                {intake ? `${intake.fatG} / ${nutrition.fatG} g` : `${nutrition.fatG} g`}
              </p>
              <div className="mt-1.5 h-[4.5px] w-full overflow-hidden rounded-full bg-surface-subtle">
                <div className="h-full rounded-full bg-macro-fat" style={{ width: `${fatPct}%` }} />
              </div>
            </div>
          </div>
        </section>

        {/* Card 2: Combustible de entreno (API pre/post ranges) -> pushes FuelingDetailView */}
        <button
          type="button"
          data-testid="nutrition-fueling-card"
          onClick={() => setDetail("fueling_detail")}
          className="w-full rounded-[22px] bg-surface-card p-4 text-left shadow-[0_2px_10px_rgba(28,28,30,0.04)] transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex shrink-0 items-center gap-1.5 text-domain-running-ink">
              <BoltIcon className="h-4 w-4 shrink-0" />
              <h2 className="whitespace-nowrap text-[13.5px] font-bold">Combustible de entreno</h2>
            </div>
            <span className="inline-flex min-w-0 max-w-[136px] items-center gap-0.5 text-[11.5px] font-medium text-text-secondary">
              <span className="line-clamp-2 text-right">{shortSession}</span>
              <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-text-tertiary" />
            </span>
          </div>

          {showNoFueling ? (
            <p className="mt-3 rounded-[14px] bg-surface-subtle px-3 py-2.5 text-[12px] font-medium text-text-secondary">
              Día de descanso: sin combustible de entreno.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-[14px] bg-surface-subtle p-3">
                <p className="text-[11px] font-medium text-text-muted">Pre · 60 min antes</p>
                <p className="tabular-nums mt-1 text-[16px] font-extrabold leading-tight text-domain-nutrition-ink">
                  {preLabel}
                </p>
                <p className="mt-0.5 text-[11px] text-text-secondary">
                  {hasPre ? "Energía para la sesión" : "Día sin carga previa"}
                </p>
              </div>

              <div className="rounded-[14px] bg-surface-subtle p-3">
                <p className="text-[11px] font-medium text-text-muted">Post · &lt; 45 min</p>
                <p className="tabular-nums mt-1 text-[14.5px] font-extrabold leading-tight text-text-primary">
                  {postLabel}
                </p>
                <p className="mt-0.5 text-[11px] text-text-secondary">
                  {hasPost ? "Recuperación muscular" : "Solo nutrición diaria"}
                </p>
              </div>
            </div>
          )}
        </button>

        {/* Card 3: Balance calórico · 7 días (API week_balance + weekly_bank_net_kcal on lastNDays) */}
        <section
          className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
          data-testid="nutrition-balance-chart"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-text-primary">
              <CalendarIcon className="h-4 w-4" />
              <h2 className="text-[13.5px] font-bold">Balance calórico · 7 días</h2>
            </div>
            <span className="tabular-nums text-[12px] font-bold text-domain-nutrition-ink">
              Banco {formatSignedIntegerEs(weeklyBankNet)} kcal
            </span>
          </div>

          <div className="mt-3 flex items-stretch gap-2">
            <div className="relative flex-1">
              <div
                className="pointer-events-none absolute inset-x-0 top-[54px] border-t border-dashed border-text-tertiary"
                aria-hidden="true"
              />
              <div
                className="grid h-[108px] grid-cols-7 items-center"
                role="img"
                aria-label="Balance calórico de los últimos 7 días"
              >
                {weekBalanceDays.map((item) => {
                  const barHeight =
                    item.balanceKcal != null
                      ? Math.max(10, Math.round((Math.abs(item.balanceKcal) / maxAbsBalance) * 34))
                      : 0;

                  return (
                    <div
                      key={item.isoDate}
                      data-testid="balance-bar"
                      data-iso-date={item.isoDate}
                      data-balance-kcal={item.balanceKcal != null ? String(item.balanceKcal) : ""}
                      data-kind={item.kind}
                      data-today={item.isToday ? "true" : undefined}
                      title={`${item.shortDateLabel}: ${
                        item.balanceKcal != null
                          ? `${formatSignedIntegerEs(item.balanceKcal)} kcal`
                          : item.isToday
                            ? "Hoy en curso"
                            : "Sin registro"
                      }`}
                      className={`relative flex h-full flex-col items-center ${
                        item.isToday ? "rounded-[12px] bg-domain-running/10" : ""
                      }`}
                    >
                      {item.kind === "reserve" && (
                        <div className="absolute bottom-[54px] flex flex-col items-center">
                          <span className="tabular-nums mb-0.5 text-[9.5px] font-bold text-domain-running-ink">
                            {item.label}
                          </span>
                          <div
                            className="w-[18px] max-w-full rounded-t-[5px] bg-domain-running"
                            style={{ height: `${barHeight}px` }}
                          />
                        </div>
                      )}

                      {item.kind === "save" && (
                        <div className="absolute top-[54px] flex flex-col items-center">
                          <div
                            className="w-[18px] max-w-full rounded-b-[5px] bg-domain-nutrition/85"
                            style={{ height: `${barHeight}px` }}
                          />
                          <span className="tabular-nums mt-0.5 text-[9.5px] font-bold text-domain-nutrition-ink">
                            {item.label}
                          </span>
                        </div>
                      )}

                      {item.isToday && (
                        <span className="absolute top-[48px] h-3 w-3 rounded-full border-2 border-domain-running bg-surface-card" />
                      )}

                      {item.kind === "target" && !item.isToday && (
                        <span className="absolute top-[50px] h-2.5 w-2.5 rounded-full bg-domain-nutrition/45" />
                      )}

                      {item.kind === "empty" && !item.isToday && (
                        <span className="absolute top-[51px] h-1.5 w-1.5 rounded-full bg-border-hairline" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              className="tabular-nums flex w-9 shrink-0 flex-col justify-between py-2 text-right text-[9.5px] font-medium text-text-muted"
              aria-hidden="true"
            >
              <span>+{formatNumberEs(maxAbsBalance)}</span>
              <span className="font-semibold text-text-primary">Meta</span>
              <span>−{formatNumberEs(maxAbsBalance)}</span>
            </div>
          </div>

          <div className="mt-1.5 flex items-start gap-2">
            <div className="grid flex-1 grid-cols-7 text-center text-[11px]">
              {weekBalanceDays.map((item) => (
                <div
                  key={item.isoDate}
                  data-testid="balance-axis-day"
                  data-iso-date={item.isoDate}
                  className="flex flex-col items-center"
                >
                  <span
                    aria-current={item.isToday ? "date" : undefined}
                    className={
                      item.isToday
                        ? "font-bold text-domain-running-ink"
                        : "font-medium text-text-muted"
                    }
                  >
                    {item.day}
                  </span>
                  {item.isToday && (
                    <span className="text-[9px] font-bold leading-tight text-domain-running-ink">
                      Hoy
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className="w-9 shrink-0" aria-hidden="true" />
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-3.5 text-[10.5px] font-medium text-text-secondary">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-domain-nutrition" aria-hidden="true" />
              Ahorro ({formatSignedIntegerEs(totalSaved)})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-domain-running" aria-hidden="true" />
              Exceso ({formatSignedIntegerEs(totalReserved)})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-border-hairline" aria-hidden="true" />
              En meta / sin dato
            </span>
          </div>
        </section>

        {/* Card 4: Peso y etapa (illustrative — not in Dashboard API; lastNDays axis) */}
        <section
          className="rounded-[22px] bg-surface-card p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
          data-testid="nutrition-weight-card"
        >
          <button
            type="button"
            onClick={() => setDetail("weight_detail")}
            className="flex min-h-11 w-full items-center justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            <div className="flex items-center gap-1.5 text-domain-running-ink">
              <ScaleIcon className="h-4 w-4" />
              <h2 className="text-[13.5px] font-bold">Peso y etapa</h2>
              <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[9.5px] font-semibold text-text-muted">
                Ilustrativo
              </span>
            </div>
            <span className="inline-flex items-center gap-0.5 text-[12px] font-semibold text-domain-nutrition-ink">
              {goalCfg.label} · {progressPct} %
              <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
            </span>
          </button>

          <div className="mt-2 flex items-center justify-between gap-2">
            <div>
              <p className="tabular-nums text-[26px] font-extrabold leading-none text-text-primary">
                {formatEsOneDecimal(trendKg)}{" "}
                <span className="text-[13px] font-medium text-text-muted">kg</span>
              </p>
              <p className="mt-1 text-[11.5px] font-semibold text-domain-nutrition-ink">
                Tendencia · Báscula {formatEsOneDecimal(latestWeight.weightKg)} ·{" "}
                {weightMeta.weeklyRateLabel}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-domain-nutrition/8 px-2.5 py-1 text-[11px] font-semibold text-domain-nutrition-ink">
              ~5 sem restantes
            </span>
          </div>

          <div className="mt-2.5 h-[6px] w-full overflow-hidden rounded-full bg-border-hairline">
            <div
              className="h-full rounded-full bg-domain-nutrition"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="tabular-nums mt-1.5 flex items-center justify-between text-[11px]">
            <span className="text-text-muted">Inicio {formatEsOneDecimal(startKg)} kg</span>
            <span className="font-semibold text-domain-nutrition-ink">
              {lostKg >= 0
                ? `−${formatEsOneDecimal(lostKg)}`
                : `+${formatEsOneDecimal(Math.abs(lostKg))}`}{" "}
              kg logrados
            </span>
            <span className="font-bold text-text-primary">
              Meta {formatEsOneDecimal(goalKg)} kg
            </span>
          </div>

          {/* Weight trend curve aligned with lastNDays(asOf, 7) */}
          <div className="mt-3 flex items-stretch gap-2">
            <div
              className="relative flex-1"
              style={{ height: `${wChartHeight}px` }}
              role="img"
              aria-label="Tendencia ilustrativa de peso hacia la meta"
            >
              {[75, 74, 73].map((tick) => (
                <div
                  key={tick}
                  className="pointer-events-none absolute inset-x-0 border-t border-surface-subtle"
                  style={{ top: `${toWYPct(tick)}%` }}
                  aria-hidden="true"
                />
              ))}
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-domain-nutrition"
                style={{ top: `${goalLineYPct}%` }}
                aria-hidden="true"
              />

              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full overflow-visible"
                aria-hidden="true"
              >
                <polygon points={wArea} fill="var(--color-domain-running)" fillOpacity="0.09" />
                <polyline
                  fill="none"
                  stroke="var(--color-domain-running)"
                  strokeWidth="2.3"
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={wPolyline}
                />
              </svg>

              <div className="relative grid h-full grid-cols-7">
                {wPoints.map((pt) => (
                  <div
                    key={pt.isoDate}
                    data-testid="nutrition-weight-point"
                    data-iso-date={pt.isoDate}
                    data-today={pt.isToday ? "true" : undefined}
                    title={`${pt.shortDateLabel}: ${formatEsOneDecimal(pt.trend)} kg (ilustrativo)`}
                    className="relative h-full"
                  >
                    <span
                      className="absolute left-1/2 h-[4.5px] w-[4.5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-text-tertiary"
                      style={{ top: `${toWYPct(pt.raw)}%` }}
                    />
                    {pt.isToday && (
                      <span
                        className="absolute left-1/2 h-[8px] w-[8px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-domain-running ring-2 ring-surface-card"
                        style={{ top: `${toWYPct(pt.trend)}%` }}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div
              className="tabular-nums relative w-6 shrink-0 text-right text-[9.5px] font-medium text-text-muted"
              style={{ height: `${wChartHeight}px` }}
              aria-hidden="true"
            >
              <span
                className="absolute right-0 -translate-y-1/2 leading-none"
                style={{ top: `${toWYPct(75)}%` }}
              >
                75
              </span>
              <span
                className="absolute right-0 -translate-y-1/2 leading-none"
                style={{ top: `${toWYPct(74)}%` }}
              >
                74
              </span>
              <span
                className="absolute right-0 -translate-y-1/2 leading-none"
                style={{ top: `${toWYPct(73)}%` }}
              >
                73
              </span>
              <span
                className="absolute right-0 -translate-y-1/2 leading-none font-bold text-domain-nutrition-ink"
                style={{ top: `${goalLineYPct}%` }}
              >
                72
              </span>
            </div>
          </div>

          <div className="mt-1.5 flex items-start gap-2">
            <div className="grid flex-1 grid-cols-7 text-center text-[10.5px]">
              {wPoints.map((pt) => (
                <div
                  key={pt.isoDate}
                  data-testid="nutrition-weight-axis-day"
                  data-iso-date={pt.isoDate}
                  className="flex flex-col items-center"
                >
                  <span
                    className={
                      pt.isToday ? "font-bold text-text-primary" : "font-medium text-text-muted"
                    }
                  >
                    {pt.day}
                  </span>
                  {pt.isToday && (
                    <span className="text-[9px] font-bold leading-tight text-domain-running-ink">
                      Hoy
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className="w-6 shrink-0" aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={() => setShowWeightModal(true)}
            className="mt-3 min-h-11 w-full rounded-[14px] bg-surface-subtle py-2.5 text-[13.5px] font-semibold text-domain-running-ink transition-colors hover:bg-domain-running/10"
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
            <p className="text-[11px] font-medium text-text-muted">
              {dashboard ? dashboard.headerWeekdayShort.value : "Día 1 · Estimación inicial"}
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label="Ajustar meta nutricional"
          onClick={() => setShowGoalModal(true)}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-border-hairline/70 bg-surface-card text-text-primary shadow-[0_2px_8px_rgba(28,28,30,0.06)] transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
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
