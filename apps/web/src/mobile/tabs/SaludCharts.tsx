import type { DashboardHrvPoint, DashboardSleepBar } from "../data";

interface SleepBarItem {
  key: string;
  day: string;
  hours: number | null;
  metGoal: boolean;
  isToday?: boolean;
}

const DEFAULT_SLEEP_7D: readonly SleepBarItem[] = [
  { key: "L", day: "L", hours: 7.7, metGoal: true },
  { key: "M", day: "M", hours: 6.8, metGoal: false },
  { key: "X", day: "X", hours: 7.8, metGoal: true },
  { key: "J", day: "J", hours: 7.5, metGoal: true },
  { key: "V", day: "V", hours: 7.4, metGoal: false, isToday: true },
  { key: "S", day: "S", hours: 8.1, metGoal: true },
  { key: "D", day: "D", hours: 7.6, metGoal: true },
];

export function SleepSevenDayChart({
  isLowSleep = false,
  bars: apiBars,
  targetHours = 7.5,
}: {
  isLowSleep?: boolean;
  bars?: readonly DashboardSleepBar[];
  targetHours?: number;
}) {
  const bars: readonly SleepBarItem[] =
    apiBars && apiBars.length > 0
      ? apiBars.map((bar) => ({
          key: bar.isoDate,
          day: bar.day,
          hours: bar.hours,
          metGoal: bar.metGoal,
          isToday: bar.isToday,
        }))
      : isLowSleep
        ? [
            { key: "L", day: "L", hours: 7.1, metGoal: false },
            { key: "M", day: "M", hours: 6.4, metGoal: false },
            { key: "X", day: "X", hours: 6.9, metGoal: false },
            { key: "J", day: "J", hours: 5.8, metGoal: false },
            { key: "V", day: "V", hours: 4.75, metGoal: false, isToday: true },
            { key: "S", day: "S", hours: 7.6, metGoal: true },
            { key: "D", day: "D", hours: 7.5, metGoal: true },
          ]
        : DEFAULT_SLEEP_7D;

  const maxH = 9;
  const goalH = targetHours;
  const chartHeight = 96;
  const goalY = chartHeight - (goalH / maxH) * chartHeight;
  const goalLabelEs = goalH.toLocaleString("es-ES", {
    minimumFractionDigits: goalH % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  });

  return (
    <div className="mt-3">
      <div className="flex items-end gap-2">
        {/* Bars area */}
        <div className="relative flex-1">
          {/* Reference horizontal lines */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 border-t border-[#EFEFF4]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#5856D6]/45"
            style={{ top: `${goalY}px` }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-[#EFEFF4]"
            style={{ top: `${chartHeight * 0.5}px` }}
            aria-hidden="true"
          />

          <div
            className="relative grid items-end gap-2"
            style={{
              height: `${chartHeight}px`,
              gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))`,
            }}
            role="img"
            aria-label="Historial de sueño de los últimos 7 días"
          >
            {bars.map((item) => {
              const hours = item.hours ?? 0;
              const barPx =
                item.hours == null
                  ? 4
                  : Math.max(12, Math.min(chartHeight, Math.round((hours / maxH) * chartHeight)));
              const goalPx = Math.round((goalH / maxH) * chartHeight);
              const deficitPx =
                item.hours == null || item.metGoal ? 0 : Math.max(0, goalPx - barPx);

              return (
                <div key={item.key} className="flex h-full flex-col items-center justify-end">
                  <div className="flex w-[18px] flex-col overflow-hidden rounded-[6px]">
                    {deficitPx > 0 && (
                      <div className="w-full bg-[#D8D8E0]" style={{ height: `${deficitPx}px` }} />
                    )}
                    <div
                      className="w-full rounded-[6px]"
                      style={{
                        height: `${barPx}px`,
                        backgroundColor:
                          item.hours == null ? "#E5E5EA" : item.metGoal ? "#5856D6" : "#7A78E3",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Y-axis labels matching Penpot */}
        <div
          className="tabular-nums flex flex-col justify-between text-right text-[10px] font-medium"
          style={{ height: `${chartHeight}px` }}
          aria-hidden="true"
        >
          <span className="text-[#6C6C72]">9h</span>
          <span className="-mt-2 font-bold text-[#4340B8]">{goalLabelEs}h</span>
          <span className="text-[#6C6C72]">4,5h</span>
          <span className="h-2" />
        </div>
      </div>

      {/* Day labels */}
      <div
        className="mt-1.5 grid pr-8 text-center text-[11px]"
        style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}
      >
        {bars.map((item) => (
          <span
            key={item.key}
            className={item.isToday ? "font-bold text-[#4340B8]" : "font-medium text-[#6C6C72]"}
          >
            {item.day}
          </span>
        ))}
      </div>

      {/* Legend */}
      <div className="mt-2.5 flex items-center gap-4 text-[10.5px] font-medium text-[#5A5A60]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#5856D6]" aria-hidden="true" />
          Meta cumplida (≥7h 30m)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#D8D8E0]" aria-hidden="true" />
          Déficit pendiente
        </span>
      </div>
    </div>
  );
}

interface HrvChartPoint {
  key: string;
  day: string;
  value: number;
  low: number;
  high: number;
  isOutOfRange?: boolean;
  isToday?: boolean;
}

const HRV_7D_OPTIMAL: readonly HrvChartPoint[] = [
  { key: "S", day: "S", value: 69, low: 63, high: 75 },
  { key: "D", day: "D", value: 55, low: 50, high: 61, isOutOfRange: true },
  { key: "L", day: "L", value: 71, low: 65, high: 77 },
  { key: "M", day: "M", value: 68, low: 62, high: 74 },
  { key: "X", day: "X", value: 72, low: 66, high: 78 },
  { key: "J", day: "J", value: 67, low: 61, high: 73 },
  { key: "Hoy", day: "Hoy", value: 68, low: 62, high: 74, isToday: true },
];

const HRV_7D_VETO: readonly HrvChartPoint[] = [
  { key: "S", day: "S", value: 64, low: 59, high: 69 },
  { key: "D", day: "D", value: 62, low: 57, high: 67 },
  { key: "L", day: "L", value: 58, low: 53, high: 63, isOutOfRange: true },
  { key: "M", day: "M", value: 54, low: 49, high: 59, isOutOfRange: true },
  { key: "X", day: "X", value: 51, low: 47, high: 56, isOutOfRange: true },
  { key: "J", day: "J", value: 46, low: 42, high: 51, isOutOfRange: true },
  { key: "Hoy", day: "Hoy", value: 41, low: 38, high: 46, isOutOfRange: true, isToday: true },
];

const HRV_30D_POINTS: readonly HrvChartPoint[] = [
  { key: "S1", day: "S1", value: 66, low: 61, high: 72 },
  { key: "S2", day: "S2", value: 70, low: 64, high: 76 },
  { key: "S3", day: "S3", value: 63, low: 58, high: 69 },
  { key: "S4", day: "S4", value: 73, low: 67, high: 79 },
  { key: "S5", day: "S5", value: 59, low: 54, high: 64, isOutOfRange: true },
  { key: "S6", day: "S6", value: 69, low: 64, high: 75 },
  { key: "Hoy", day: "Hoy", value: 68, low: 62, high: 74, isToday: true },
];

export function HrvRangeBandChart({
  range = "7D",
  isVeto = false,
  basalLabel = "Basal 62–76 ms",
  basalRangeMs,
  apiPoints,
}: {
  range?: "7D" | "14D" | "30D";
  isVeto?: boolean;
  basalLabel?: string;
  basalRangeMs?: [number, number] | null;
  apiPoints?: readonly DashboardHrvPoint[];
}) {
  const validApiPoints: HrvChartPoint[] =
    apiPoints
      ?.filter((pt): pt is DashboardHrvPoint & { valueMs: number } => pt.valueMs != null)
      .map((pt) => ({
        key: pt.isoDate,
        day: pt.label,
        value: pt.valueMs,
        low: Math.max(10, pt.valueMs - 4),
        high: pt.valueMs + 4,
        isOutOfRange: pt.isOutOfRange,
        isToday: pt.isToday,
      })) ?? [];

  const points: readonly HrvChartPoint[] =
    validApiPoints.length > 0
      ? validApiPoints
      : range === "30D"
        ? HRV_30D_POINTS
        : isVeto
          ? HRV_7D_VETO
          : HRV_7D_OPTIMAL;

  const width = 286;
  const height = 112;
  const basalLow = basalRangeMs?.[0] ?? 62;
  const basalHigh = basalRangeMs?.[1] ?? 76;
  const allValues = [...points.map((p) => p.value), basalLow, basalHigh];
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const minVal = Math.max(15, Math.floor((rawMin - 8) / 2) * 2);
  const maxVal = Math.ceil((rawMax + 10) / 2) * 2;
  const span = Math.max(10, maxVal - minVal);

  const toY = (v: number) =>
    14 + ((maxVal - Math.min(maxVal, Math.max(minVal, v))) / span) * (height - 22);

  const bandTop = toY(basalHigh);
  const bandBottom = toY(basalLow);
  const showAllLabels = points.length <= 7;

  return (
    <div className="mt-2.5">
      <div className="flex items-stretch gap-2">
        <div className="flex-1">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-[112px] w-full overflow-visible"
            role="img"
            aria-label="Gráfica de variabilidad de frecuencia cardíaca respecto al rango basal"
          >
            {/* Top & bottom gridlines */}
            <line x1="0" y1="14" x2={width} y2="14" stroke="#E5E5EA" strokeWidth="1" />
            <line
              x1="0"
              y1={height - 8}
              x2={width}
              y2={height - 8}
              stroke="#E5E5EA"
              strokeWidth="1"
            />

            {/* Basal band */}
            {basalRangeMs !== null && (
              <>
                <rect
                  x="0"
                  y={bandTop}
                  width={width}
                  height={Math.max(12, bandBottom - bandTop)}
                  fill="#EAF3FF"
                  opacity="0.82"
                />
                <line
                  x1="0"
                  y1={bandTop}
                  x2={width}
                  y2={bandTop}
                  stroke="#007AFF"
                  strokeOpacity="0.35"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <line
                  x1="0"
                  y1={bandBottom}
                  x2={width}
                  y2={bandBottom}
                  stroke="#007AFF"
                  strokeOpacity="0.35"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              </>
            )}
            <text
              x="4"
              y={Math.max(10, bandTop - 4)}
              fill="#005EC4"
              fontSize="9.5"
              fontWeight="600"
            >
              {basalLabel}
            </text>

            {/* Range capsules + dots */}
            {points.map((pt, idx) => {
              const denom = Math.max(1, points.length - 1);
              const cx = 18 + (idx / denom) * (width - 36);
              const cy = toY(pt.value);
              const capTop = toY(pt.high);
              const capBottom = toY(pt.low);
              const capH = Math.max(14, capBottom - capTop);
              const capW = points.length > 7 ? 7 : 11;
              const isAlert = Boolean(pt.isOutOfRange);

              return (
                <g key={pt.key}>
                  <rect
                    x={cx - capW / 2}
                    y={capTop}
                    width={capW}
                    height={capH}
                    rx={capW / 2}
                    fill={isAlert ? "#F8C8D2" : "#B8D8FF"}
                    opacity="0.88"
                  />
                  {pt.isToday ? (
                    <>
                      <circle cx={cx} cy={cy} r="5.5" fill="#FFFFFF" />
                      <circle cx={cx} cy={cy} r="3.6" fill={isAlert ? "#D7193C" : "#005FD6"} />
                    </>
                  ) : (
                    <circle cx={cx} cy={cy} r="3.4" fill={isAlert ? "#D7193C" : "#007AFF"} />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right Y-axis ticks */}
        <div
          className="tabular-nums flex w-6 flex-col justify-between py-2 text-right text-[10px] font-medium"
          aria-hidden="true"
        >
          <span className="text-[#8E8E93]">{maxVal}</span>
          <span className="font-bold text-[#005FD6]">{basalHigh}</span>
          <span className="font-bold text-[#005FD6]">{basalLow}</span>
          <span className="text-[#8E8E93]">{minVal}</span>
        </div>
      </div>

      {showAllLabels ? (
        <div
          className="mt-1 grid pr-8 text-center text-[11px]"
          style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}
        >
          {points.map((pt) => (
            <span
              key={pt.key}
              className={
                pt.isToday
                  ? "font-bold text-text-primary"
                  : pt.isOutOfRange
                    ? "font-bold text-[#D7193C]"
                    : "font-medium text-[#6C6C72]"
              }
            >
              {pt.day}
            </span>
          ))}
        </div>
      ) : (
        <div className="mt-1 flex items-center justify-between pr-8 text-[10.5px] font-medium text-[#6C6C72]">
          <span>{points[0]?.day}</span>
          <span>{points[Math.floor(points.length / 2)]?.day}</span>
          <span className="font-bold text-text-primary">{points.at(-1)?.day ?? "Hoy"}</span>
        </div>
      )}
    </div>
  );
}
