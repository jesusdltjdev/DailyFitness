export const decimal = (value: number) =>
  value.toLocaleString("es-ES", { maximumFractionDigits: 1 });
