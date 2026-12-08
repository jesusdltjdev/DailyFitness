export const decimal = (value: number, digits = 1) =>
  value.toLocaleString("es-ES", { maximumFractionDigits: digits });

export const signedPct = (value: number) => `${value > 0 ? "+" : ""}${decimal(value)} %`;
