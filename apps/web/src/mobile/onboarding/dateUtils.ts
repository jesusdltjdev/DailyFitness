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

export function calculateWeeksUntilRace(
  raceDateIso: string,
  referenceIso: string = CANONICAL_MOCK_DATE_ISO,
): number {
  const targetParts = parseIsoDateParts(raceDateIso);
  const refParts = parseIsoDateParts(referenceIso);
  if (!targetParts || !refParts) return 1;

  const targetMs = Date.UTC(targetParts.year, targetParts.month - 1, targetParts.day, 12, 0, 0);
  const refMs = Date.UTC(refParts.year, refParts.month - 1, refParts.day, 12, 0, 0);
  const diffDays = Math.round((targetMs - refMs) / 86_400_000);
  return Math.max(1, Math.round(diffDays / 7));
}
