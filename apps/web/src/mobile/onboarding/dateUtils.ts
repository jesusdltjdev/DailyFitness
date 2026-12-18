/**
 * The demo's single "today" (Saturday). It must equal the `as_of` of the demo API dashboards
 * (`apps/api/db/seed_base.sql`); every date label of the phone mock derives from it.
 */
export const CANONICAL_MOCK_DATE_ISO = "2026-12-05";

export const SPANISH_MONTH_NAMES: readonly string[] = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export const SPANISH_SHORT_MONTHS: readonly string[] = [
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
];

const SPANISH_UTC_WEEKDAYS: readonly string[] = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

const SPANISH_SHORT_UTC_WEEKDAYS: readonly string[] = [
  "Dom",
  "Lun",
  "Mar",
  "Mié",
  "Jue",
  "Vie",
  "Sáb",
];

export function parseIsoDateParts(
  isoDate: string,
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function toIsoDate(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

export function formatLocalIsoDate(date: Date = new Date()): string {
  return toIsoDate(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDaysIso(isoDate: string, offsetDays: number): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + offsetDays, 12, 0, 0));
  return toIsoDate(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function formatShortRaceDate(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate;
  const shortMonth = SPANISH_SHORT_MONTHS[parts.month - 1];
  return `${parts.day} ${shortMonth} ${parts.year}`;
}

export function formatFullRaceDate(isoDate: string): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0));
  const weekday = SPANISH_UTC_WEEKDAYS[date.getUTCDay()];
  const shortMonth = SPANISH_SHORT_MONTHS[parts.month - 1];
  return `${weekday}, ${parts.day} ${shortMonth} ${parts.year}`;
}

export function formatShortDayLabel(isoDate: string): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0));
  const shortWeekday = SPANISH_SHORT_UTC_WEEKDAYS[date.getUTCDay()];
  const shortMonth = SPANISH_SHORT_MONTHS[parts.month - 1];
  return `${shortWeekday} ${parts.day} ${shortMonth}`;
}

export function formatWeekDateRange(startIso: string): string {
  const startParts = parseIsoDateParts(startIso);
  if (!startParts) return startIso;
  const endIso = addDaysIso(startIso, 6);
  const endParts = parseIsoDateParts(endIso);
  if (!endParts) return startIso;
  const startMonth = SPANISH_SHORT_MONTHS[startParts.month - 1];
  const endMonth = SPANISH_SHORT_MONTHS[endParts.month - 1];
  if (startParts.month === endParts.month) {
    return `${startParts.day} – ${endParts.day} ${endMonth}`;
  }
  return `${startParts.day} ${startMonth} – ${endParts.day} ${endMonth}`;
}

/** The farthest race date the API accepts, in days from today (`app/schemas/plan_preview.py`). */
export const MAX_RACE_LEAD_DAYS = 2 * 365;

function daysBetweenIso(fromIso: string, toIso: string): number | null {
  const fromParts = parseIsoDateParts(fromIso);
  const toParts = parseIsoDateParts(toIso);
  if (!fromParts || !toParts) return null;
  const fromMs = Date.UTC(fromParts.year, fromParts.month - 1, fromParts.day, 12, 0, 0);
  const toMs = Date.UTC(toParts.year, toParts.month - 1, toParts.day, 12, 0, 0);
  return Math.round((toMs - fromMs) / 86_400_000);
}

/** Rounded weeks from `referenceIso` (today) to the race, for display. */
export function calculateWeeksUntilRace(raceDateIso: string, referenceIso: string): number {
  const diffDays = daysBetweenIso(referenceIso, raceDateIso);
  if (diffDays === null) return 1;
  return Math.max(1, Math.round(diffDays / 7));
}

/**
 * Plan weeks from `referenceIso` (today) up to and including the race week, counted as the API
 * does (`periodize`: days // 7 + 1). The short-lead notice compares this number with the minimum
 * lead time, so the web warns exactly when the API shortens the plan.
 */
export function planWeeksUntilRace(raceDateIso: string, referenceIso: string): number {
  const diffDays = daysBetweenIso(referenceIso, raceDateIso);
  if (diffDays === null || diffDays < 0) return 1;
  return Math.floor(diffDays / 7) + 1;
}
