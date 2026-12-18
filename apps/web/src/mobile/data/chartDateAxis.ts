import type { WeekdayKey } from "../types";

export const EUROPE_MADRID_TIMEZONE = "Europe/Madrid";

const WEEKDAY_KEYS_MON_FIRST: readonly WeekdayKey[] = ["L", "M", "X", "J", "V", "S", "D"];

const SHORT_MONTHS_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

const LONG_MONTHS_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

const LONG_WEEKDAYS_SUN_FIRST = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

const SHORT_WEEKDAYS_SUN_FIRST = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;

export interface AxisDaySlot {
  readonly isoDate: string;
  readonly dayNumber: number;
  readonly weekdayKey: WeekdayKey;
  readonly shortDateLabel: string;
  readonly isToday: boolean;
}

/**
 * Resolves the calendar date (YYYY-MM-DD) in Europe/Madrid timezone.
 * Uses formatToParts so output is deterministic across browsers and jsdom.
 */
export function getTodayIsoMadrid(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: EUROPE_MADRID_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "12";
  const day = parts.find((p) => p.type === "day")?.value ?? "05";
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD calendar date at 12:00 UTC so weekday/day arithmetic
 * never drifts across DST boundaries or local machine timezones.
 */
export function parseIsoDateUtcNoon(isoDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    throw new RangeError(`Invalid ISO calendar date: "${isoDate}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new RangeError(`Non-existent calendar date: "${isoDate}"`);
  }
  return date;
}

function formatUtcNoonIso(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, "0");
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Shifts a YYYY-MM-DD calendar date by `deltaDays` (positive or negative). */
export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const base = parseIsoDateUtcNoon(isoDate);
  base.setUTCDate(base.getUTCDate() + Math.trunc(deltaDays));
  return formatUtcNoonIso(base);
}

/** Returns the real Spanish single-letter weekday key ("L".."D") for an ISO date. */
export function getWeekdayKeyFromIso(isoDate: string): WeekdayKey {
  const utcDay = parseIsoDateUtcNoon(isoDate).getUTCDay();
  const monFirstIdx = (utcDay + 6) % 7;
  return WEEKDAY_KEYS_MON_FIRST[monFirstIdx] ?? "L";
}

export function formatDayMonthShortEs(isoDate: string): string {
  const d = parseIsoDateUtcNoon(isoDate);
  const month = SHORT_MONTHS_ES[d.getUTCMonth()] ?? "dic";
  return `${d.getUTCDate()} ${month}`;
}

export function formatLongDateEs(isoDate: string): string {
  const d = parseIsoDateUtcNoon(isoDate);
  const weekday = LONG_WEEKDAYS_SUN_FIRST[d.getUTCDay()] ?? "Sábado";
  const month = LONG_MONTHS_ES[d.getUTCMonth()] ?? "diciembre";
  return `${weekday}, ${d.getUTCDate()} de ${month} de ${d.getUTCFullYear()}`;
}

export function formatLongDateNoYearEs(isoDate: string): string {
  const d = parseIsoDateUtcNoon(isoDate);
  const weekday = LONG_WEEKDAYS_SUN_FIRST[d.getUTCDay()] ?? "Sábado";
  const month = LONG_MONTHS_ES[d.getUTCMonth()] ?? "diciembre";
  return `${weekday}, ${d.getUTCDate()} de ${month}`;
}

export function formatWeekdayDayShortEs(isoDate: string): string {
  const d = parseIsoDateUtcNoon(isoDate);
  const weekday = LONG_WEEKDAYS_SUN_FIRST[d.getUTCDay()] ?? "Sábado";
  const month = SHORT_MONTHS_ES[d.getUTCMonth()] ?? "dic";
  return `${weekday}, ${d.getUTCDate()} ${month}`;
}

export function formatCompactWorkoutDateEs(isoDate: string): string {
  const d = parseIsoDateUtcNoon(isoDate);
  const weekday = SHORT_WEEKDAYS_SUN_FIRST[d.getUTCDay()] ?? "Sáb";
  const month = SHORT_MONTHS_ES[d.getUTCMonth()] ?? "dic";
  return `${weekday}, ${d.getUTCDate()} ${month}`;
}

/**
 * Shared chart date axis helper: returns the last `count` calendar days ending on
 * `todayIso` (today is ALWAYS the rightmost slot, index === count - 1), ordered oldest -> today,
 * with real Spanish weekday keys and short date labels matching each calendar date.
 */
export function lastNDays(todayIso: string, count: number): AxisDaySlot[] {
  const safeCount = Math.max(1, Math.trunc(count));
  const endDate = parseIsoDateUtcNoon(todayIso);

  return Array.from({ length: safeCount }, (_, index) => {
    const offsetFromEnd = safeCount - 1 - index;
    const current = new Date(endDate.getTime());
    current.setUTCDate(endDate.getUTCDate() - offsetFromEnd);
    const isoDate = formatUtcNoonIso(current);
    const monFirstIdx = (current.getUTCDay() + 6) % 7;
    const month = SHORT_MONTHS_ES[current.getUTCMonth()] ?? "dic";
    const dayNumber = current.getUTCDate();

    return {
      isoDate,
      dayNumber,
      weekdayKey: WEEKDAY_KEYS_MON_FIRST[monFirstIdx] ?? "L",
      shortDateLabel: `${dayNumber} ${month}`,
      isToday: index === safeCount - 1,
    };
  });
}

/**
 * Exact horizontal center (%) of column `index` inside a `count`-column equal-width grid.
 * Used by both SVG chart series and CSS grid weekday/date axes so markers and labels
 * stay pixel-aligned at every viewport width.
 */
export function columnCenterPct(index: number, count: number): number {
  const safeCount = Math.max(1, Math.trunc(count));
  return ((index + 0.5) / safeCount) * 100;
}
