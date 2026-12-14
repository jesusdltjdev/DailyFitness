import {
  type DashboardHrvPoint,
  type DashboardSleepBar,
  formatSleepDurationEs,
  getTodayIsoMadrid,
  lastNDays,
} from "../data";

export function SleepSevenDayChart({
  bars: apiBars,
  targetHours = 7.5,
  todayIso,
}: {
  bars?: readonly DashboardSleepBar[];
  targetHours?: number;
  todayIso?: string;
}) {
  const bars: readonly DashboardSleepBar[] =
    apiBars && apiBars.length > 0
      ? apiBars
      : lastNDays(todayIso ?? getTodayIsoMadrid(), 7).map((slot) => ({
          day: slot.weekdayKey,
          isoDate: slot.isoDate,
          shortDateLabel: slot.shortDateLabel,
          hours: null,
          metGoal: false,
          isToday: slot.isToday,
        }));

  const hasAnySleep = bars.some((bar) => bar.hours != null);
  const maxH = 9;
  const goalH = targetHours;
  const chartHeight = 96;
  const goalYPct = Math.max(8, Math.min(88, (1 - goalH / maxH) * 100));
  const midYPct = 50;
  const goalLabelEs = goalH.toLocaleString("es-ES", {
    minimumFractionDigits: goalH % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  });

  return (
    <div className="mt-3" data-testid="sleep-seven-day-chart">
      <div className="flex items-stretch gap-2">
        {/* Bars plot area */}
        <div className="relative flex-1" style={{ height: `${chartHeight}px` }}>
          {/* Reference horizontal lines */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 border-t border-surface-subtle"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-domain-sleep/45"
            style={{ top: `${goalYPct}%` }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-surface-subtle"
            style={{ top: `${midYPct}%` }}
            aria-hidden="true"
          />

          <div
            className="relative grid h-full items-end gap-1.5"
            style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}
            role="img"
            aria-label="Historial de sueño de los últimos 7 días"
          >
            {bars.map((item) => {
              const hours = item.hours ?? 0;
              const barPx =
                item.hours == null
                  ? 4
                  : Math.max(10, Math.min(chartHeight, Math.round((hours / maxH) * chartHeight)));
              const goalPx = Math.round((goalH / maxH) * chartHeight);
              const deficitPx =
                item.hours == null || item.metGoal ? 0 : Math.max(0, goalPx - barPx);

              return (
                <div
                  key={item.isoDate}
                  data-testid="sleep-bar"
                  data-iso-date={item.isoDate}
                  data-hours={item.hours != null ? String(item.hours) : ""}
                  data-today={item.isToday ? "true" : undefined}
                  title={`${item.shortDateLabel}: ${
                    item.hours != null ? formatSleepDurationEs(item.hours, true) : "Sin datos"
                  }`}
                  className={`flex h-full flex-col items-center justify-end rounded-lg ${
                    item.isToday ? "bg-domain-sleep/8" : ""
                  }`}
                >
                  <div className="flex w-[18px] max-w-full flex-col overflow-hidden rounded-[6px]">
                    {deficitPx > 0 && (
                      <div
                        className="w-full bg-border-hairline"
                        style={{ height: `${deficitPx}px` }}
                      />
                    )}
                    <div
                      className={`w-full rounded-[6px] ${
                        item.hours == null
                          ? "bg-border-hairline"
                          : item.metGoal
                            ? "bg-domain-sleep"
                            : "bg-domain-sleep/70"
                      }`}
                      style={{ height: `${barPx}px` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Y-axis ticks positioned at exact reference heights */}
        <div
          className="tabular-nums relative w-8 shrink-0 text-right text-[10px] font-medium"
          style={{ height: `${chartHeight}px` }}
          aria-hidden="true"
        >
          <span className="absolute right-0 -top-1.5 leading-none text-text-muted">9h</span>
          <span
            className="absolute right-0 -translate-y-1/2 leading-none font-bold text-domain-sleep"
            style={{ top: `${goalYPct}%` }}
          >
            {goalLabelEs}h
          </span>
          <span
            className="absolute right-0 -translate-y-1/2 leading-none text-text-muted"
            style={{ top: `${midYPct}%` }}
          >
            4,5h
          </span>
        </div>
      </div>

      {/* Day labels aligned pixel-for-pixel with the bars grid */}
      <div className="mt-1.5 flex items-start gap-2">
        <div
          className="grid flex-1 gap-1.5 text-center text-[11px]"
          style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}
        >
          {bars.map((item) => (
            <div
              key={item.isoDate}
              data-testid="sleep-axis-day"
              data-iso-date={item.isoDate}
              className="flex flex-col items-center"
            >
              <span
                aria-current={item.isToday ? "date" : undefined}
                className={
                  item.isToday ? "font-bold text-domain-sleep" : "font-medium text-text-muted"
                }
              >
                {item.day}
              </span>
              {item.isToday && (
                <span className="text-[9px] font-bold leading-tight text-domain-sleep">Hoy</span>
              )}
            </div>
          ))}
        </div>
        <div className="w-8 shrink-0" aria-hidden="true" />
      </div>

      {!hasAnySleep && (
        <p className="mt-2 text-[11px] font-medium text-text-muted">
          Sin noches registradas en los últimos 7 días.
        </p>
      )}

      {/* Legend */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] font-medium text-text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-domain-sleep" aria-hidden="true" />
          Meta ilustrativa (≥7h 30m)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-border-hairline" aria-hidden="true" />
          Déficit pendiente
        </span>
      </div>
    </div>
  );
}

interface PositionedYTick {
  key: string;
  label: string;
  topPct: number;
  accent: boolean;
}

function resolveHrvYTicks(
  minVal: number,
  maxVal: number,
  basalLow: number | null,
  basalHigh: number | null,
  toYPct: (value: number) => number,
): PositionedYTick[] {
  const maxTopPct = toYPct(maxVal);
  const candidates: PositionedYTick[] = [
    { key: "max", label: String(maxVal), topPct: maxTopPct, accent: false },
  ];

  if (basalHigh != null && basalLow != null) {
    const highPct = toYPct(basalHigh);
    const lowPct = toYPct(basalLow);
    if (Math.abs(highPct - maxTopPct) >= 13) {
      candidates.push({
        key: "basal-high",
        label: String(basalHigh),
        topPct: highPct,
        accent: true,
      });
    }
    const lastPct = candidates.at(-1)?.topPct ?? 0;
    if (Math.abs(lowPct - lastPct) >= 13 && Math.abs(toYPct(minVal) - lowPct) >= 13) {
      candidates.push({ key: "basal-low", label: String(basalLow), topPct: lowPct, accent: true });
    }
  }

  const minPct = toYPct(minVal);
  if (Math.abs(minPct - (candidates.at(-1)?.topPct ?? 0)) >= 11) {
    candidates.push({ key: "min", label: String(minVal), topPct: minPct, accent: false });
  }

  return candidates;
}

export function HrvRangeBandChart({
  range = "7D",
  basalLabel = "Calibrando",
  basalRangeMs = null,
  apiPoints,
  todayIso,
}: {
  range?: "7D" | "14D" | "30D";
  basalLabel?: string;
  basalRangeMs?: [number, number] | null;
  apiPoints?: readonly DashboardHrvPoint[];
  todayIso?: string;
}) {
  const fallbackCount = range === "30D" ? 30 : range === "14D" ? 14 : 7;
  const points: readonly DashboardHrvPoint[] =
    apiPoints && apiPoints.length > 0
      ? apiPoints
      : lastNDays(todayIso ?? getTodayIsoMadrid(), fallbackCount).map((slot) => ({
          day: slot.weekdayKey,
          label: fallbackCount > 7 ? slot.shortDateLabel : slot.weekdayKey,
          shortDateLabel: slot.shortDateLabel,
          isoDate: slot.isoDate,
          valueMs: null,
          isOutOfRange: false,
          isToday: slot.isToday,
        }));

  const numericValues = points
    .map((pt) => pt.valueMs)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const hasAnyPoints = numericValues.length > 0;
  const missingLeadingCount = points.filter((pt) => pt.valueMs == null).length;

  const basalLow = basalRangeMs?.[0] ?? null;
  const basalHigh = basalRangeMs?.[1] ?? null;

  const allValues = [
    ...numericValues,
    ...(basalLow != null ? [basalLow] : []),
    ...(basalHigh != null ? [basalHigh] : []),
  ];
  const rawMin = allValues.length > 0 ? Math.min(...allValues) : 40;
  const rawMax = allValues.length > 0 ? Math.max(...allValues) : 80;
  const minVal = Math.max(15, Math.floor((rawMin - 8) / 2) * 2);
  const maxVal = Math.ceil((rawMax + 10) / 2) * 2;
  const span = Math.max(10, maxVal - minVal);

  const chartHeight = 116;
  const padTopPct = 15;
  const padBottomPct = 10;
  const usablePct = 100 - padTopPct - padBottomPct;

  const toYPct = (value: number) =>
    padTopPct + ((maxVal - Math.min(maxVal, Math.max(minVal, value))) / span) * usablePct;

  const bandTopPct = basalHigh != null ? toYPct(basalHigh) : 0;
  const bandBottomPct = basalLow != null ? toYPct(basalLow) : 0;
  const bandHeightPct = Math.max(8, bandBottomPct - bandTopPct);

  const yTicks = resolveHrvYTicks(minVal, maxVal, basalLow, basalHigh, toYPct);
  const showAllLabels = points.length <= 7;
  const midIdx = Math.floor((points.length - 1) / 2);

  return (
    <div className="mt-2.5" data-testid="hrv-range-chart" data-range={range}>
      <div className="flex items-stretch gap-2">
        {/* Grid-aligned plot area — zero SVG preserveAspectRatio drift */}
        <div
          className="relative flex-1"
          style={{ height: `${chartHeight}px` }}
          role="img"
          aria-label="Gráfica de variabilidad de frecuencia cardíaca respecto al rango basal"
        >
          {/* Top & bottom gridlines */}
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-border-hairline"
            style={{ top: `${padTopPct}%` }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-border-hairline"
            style={{ top: `${100 - padBottomPct}%` }}
            aria-hidden="true"
          />

          {/* Basal band */}
          {basalLow != null && basalHigh != null && (
            <div
              data-testid="hrv-basal-band"
              className="pointer-events-none absolute inset-x-0 border-y border-dashed border-domain-running/40 bg-domain-running/10"
              style={{
                top: `${bandTopPct}%`,
                height: `${bandHeightPct}%`,
              }}
              aria-hidden="true"
            />
          )}

          {/* Basal label anchored cleanly at top-left */}
          <span
            className="pointer-events-none absolute left-0.5 top-0 text-[9.5px] font-semibold leading-none text-domain-running-ink"
            aria-hidden="true"
          >
            {basalLabel}
          </span>

          {/* N equal-width columns matching the X-axis grid 1:1 */}
          <div
            className="relative grid h-full"
            style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}
          >
            {points.map((pt) => {
              const hasValue = pt.valueMs != null;
              const val = pt.valueMs ?? 0;
              const centerPct = hasValue ? toYPct(val) : 50;
              const capTopPct = hasValue ? toYPct(val + 4) : 50;
              const capBottomPct = hasValue ? toYPct(Math.max(10, val - 4)) : 50;
              const capHeightPct = Math.max(11, capBottomPct - capTopPct);
              const isAlert = Boolean(pt.isOutOfRange);
              const compact = points.length > 7;

              return (
                <div
                  key={pt.isoDate}
                  data-testid="hrv-point"
                  data-iso-date={pt.isoDate}
                  data-value-ms={hasValue ? String(pt.valueMs) : ""}
                  data-today={pt.isToday ? "true" : undefined}
                  data-out-of-range={isAlert ? "true" : "false"}
                  title={`${pt.shortDateLabel}: ${hasValue ? `${pt.valueMs} ms` : "Sin datos"}`}
                  className="relative h-full"
                >
                  {pt.isToday && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-0.5 rounded-md ${
                        isAlert ? "bg-domain-hr/8" : "bg-domain-running/8"
                      }`}
                      style={{ top: `${padTopPct}%`, bottom: `${padBottomPct}%` }}
                    />
                  )}
                  {hasValue && (
                    <>
                      <div
                        className={`absolute left-1/2 -translate-x-1/2 rounded-full ${
                          compact ? "w-[4px]" : "w-[11px]"
                        } ${isAlert ? "bg-domain-hr/25" : "bg-domain-running/25"}`}
                        style={{
                          top: `${capTopPct}%`,
                          height: `${capHeightPct}%`,
                        }}
                      />
                      <span
                        data-testid={pt.isToday ? "hrv-today-marker" : undefined}
                        className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                          pt.isToday
                            ? compact
                              ? "h-[8px] w-[8px] ring-2 ring-surface-card"
                              : "h-[10px] w-[10px] ring-2 ring-surface-card"
                            : compact
                              ? "h-[5px] w-[5px]"
                              : "h-[7px] w-[7px]"
                        } ${
                          isAlert
                            ? "bg-domain-hr"
                            : pt.isToday
                              ? "bg-domain-running-ink"
                              : "bg-domain-running"
                        }`}
                        style={{ top: `${centerPct}%` }}
                      />
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Y-axis ticks positioned at exact data heights */}
        <div
          className="tabular-nums relative w-7 shrink-0 text-right text-[10px] font-medium"
          style={{ height: `${chartHeight}px` }}
          aria-hidden="true"
        >
          {yTicks.map((tick) => (
            <span
              key={tick.key}
              className={`absolute right-0 -translate-y-1/2 leading-none ${
                tick.accent ? "font-bold text-domain-running-ink" : "text-text-muted"
              }`}
              style={{ top: `${tick.topPct}%` }}
            >
              {tick.label}
            </span>
          ))}
        </div>
      </div>

      {/* X-axis aligned pixel-for-pixel with the plot columns */}
      <div className="mt-1.5 flex items-start gap-2">
        {showAllLabels ? (
          <div
            className="grid flex-1 text-center text-[11px]"
            style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}
          >
            {points.map((pt) => (
              <div
                key={pt.isoDate}
                data-testid="hrv-axis-day"
                data-iso-date={pt.isoDate}
                className="flex flex-col items-center"
              >
                <span
                  aria-current={pt.isToday ? "date" : undefined}
                  className={
                    pt.isToday
                      ? pt.isOutOfRange
                        ? "font-bold text-domain-hr"
                        : "font-bold text-domain-running-ink"
                      : pt.isOutOfRange
                        ? "font-bold text-domain-hr"
                        : "font-medium text-text-muted"
                  }
                >
                  {pt.day}
                </span>
                {pt.isToday && (
                  <span
                    className={`text-[9px] font-bold leading-tight ${
                      pt.isOutOfRange ? "text-domain-hr" : "text-domain-running-ink"
                    }`}
                  >
                    Hoy
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-between text-[10.5px] font-medium text-text-muted">
            <span data-testid="hrv-axis-start" data-iso-date={points[0]?.isoDate}>
              {points[0]?.shortDateLabel}
            </span>
            <span data-testid="hrv-axis-mid" data-iso-date={points[midIdx]?.isoDate}>
              {points[midIdx]?.shortDateLabel}
            </span>
            <span
              data-testid="hrv-axis-end"
              data-iso-date={points.at(-1)?.isoDate}
              aria-current="date"
              className="font-bold text-text-primary"
            >
              {points.at(-1)?.shortDateLabel} · Hoy
            </span>
          </div>
        )}
        <div className="w-7 shrink-0" aria-hidden="true" />
      </div>

      {!hasAnyPoints ? (
        <p className="mt-1.5 text-[11px] font-medium text-text-muted">
          Sin noches con VHR registrada en este periodo.
        </p>
      ) : (
        range === "30D" &&
        missingLeadingCount > 0 && (
          <p className="mt-1.5 text-[10.5px] font-medium text-text-muted">
            Mostrando los {numericValues.length} días disponibles desde la API en la ventana de{" "}
            {points.length} días.
          </p>
        )
      )}
    </div>
  );
}
