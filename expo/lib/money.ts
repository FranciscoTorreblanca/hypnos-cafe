/** Pesos as staff read them: "$1,240", with cents only when there are any. */
export function money(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const whole = Number.isInteger(rounded);
  const [int = "0", cents] = rounded.toFixed(whole ? 0 : 2).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `$${grouped}${cents ? `.${cents}` : ""}`;
}

/** What people type in an amount field: digits with a dot or a comma. */
export function parseAmount(text: string): number {
  const value = Number.parseFloat(text.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : 0;
}
