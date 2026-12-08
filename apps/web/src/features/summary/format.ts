const toUtc = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);

export function formatDay(isoDate: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(toUtc(isoDate));
}

/** ISO dates of the Monday-Sunday week that contains `isoDate`. */
export function weekOf(isoDate: string): string[] {
  const day = toUtc(isoDate);
  const mondayOffset = (day.getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => {
    const current = new Date(day);
    current.setUTCDate(day.getUTCDate() - mondayOffset + index);
    return current.toISOString().slice(0, 10);
  });
}

export const formatInteger = (value: number) =>
  Math.round(value).toLocaleString("es-ES", { useGrouping: "always" });

export const formatFixed = (value: number, digits: number) =>
  value.toLocaleString("es-ES", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const formatSigned = (value: number) =>
  `${Math.round(value) > 0 ? "+" : ""}${formatInteger(value)}`;

export const formatRange = ([low, high]: [number, number]) =>
  low === high ? formatInteger(low) : `${formatInteger(low)}–${formatInteger(high)}`;

export function formatSleep(hours: number): string {
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

export function formatPace(durationMin: number, distanceM: number): string {
  const secondsPerKm = Math.round((durationMin * 60_000) / distanceM);
  return `${Math.floor(secondsPerKm / 60)}:${String(secondsPerKm % 60).padStart(2, "0")} /km`;
}
