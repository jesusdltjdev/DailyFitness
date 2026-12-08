export const number = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

/** Today in the browser's calendar, as the API expects it. */
export function localToday(offsetDays = 0): string {
  const day = new Date();
  day.setDate(day.getDate() + offsetDays);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

export function goalLabel(goalDeltaKcal: number): string {
  if (goalDeltaKcal === 0) return "Mantenimiento";
  return goalDeltaKcal < 0
    ? `Definición · −${-goalDeltaKcal} kcal/día`
    : `Volumen · +${goalDeltaKcal} kcal/día`;
}

const SAVE_ERRORS: Record<string, string> = {
  PROTEIN_ABOVE_GOAL_LIMIT:
    "La proteína supera el máximo de tu objetivo: 2,4 g/kg en definición y 2,2 g/kg en el resto.",
  HR_RESERVE_TOO_LOW: "La FC máxima debe superar a la FC en reposo en al menos 40 lpm.",
  ENERGY_TARGET_TOO_LOW:
    "Con estos datos no sale un presupuesto de energía válido. Revisa el objetivo.",
  HRV_METRIC_LOCKED: "La métrica de VHR no se puede cambiar: ya hay noches registradas con ella.",
};

/** Spanish message for the error code of a rejected save. */
export function saveError(error: unknown): string {
  const detail = (error as { detail?: unknown } | null)?.detail;
  return (
    (typeof detail === "string" && SAVE_ERRORS[detail]) ||
    "No se pudo guardar. Revisa los valores e inténtalo de nuevo."
  );
}
