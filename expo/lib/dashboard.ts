// Pure rules behind the Panel's numbers and charts. No react-native here, so they run under `bun test`.
import type { Period } from "./periods";

export interface Day {
  date: string;
  sales: number;
  tips: number;
  charges: number;
  events: string[];
}

export type Metric = "sales" | "tips";

const round2 = (n: number) => Math.round(n * 100) / 100;

export function total(days: Day[], metric: Metric): number {
  return round2(days.reduce((sum, day) => sum + day[metric], 0));
}

/**
 * The days a period covers and the equal stretch right before it, out of a series that ends today.
 * A calendar month has no equal stretch before it in four weeks of days, so it compares with nothing.
 */
export function periodDays(days: Day[], period: Period): { current: Day[]; previous: Day[] | null } {
  const end = days.length;
  if (period === "today") return { current: days.slice(end - 1), previous: end >= 2 ? days.slice(end - 2, end - 1) : null };
  if (period === "yesterday") return { current: days.slice(Math.max(0, end - 2), end - 1), previous: end >= 3 ? days.slice(end - 3, end - 2) : null };
  if (period === "last7") return { current: days.slice(Math.max(0, end - 7)), previous: end >= 14 ? days.slice(end - 14, end - 7) : null };
  return { current: days, previous: null };
}

/** How much more or less than before, in whole percent; null when there is nothing to compare with. */
export function changePct(current: number, previous: number | null): number | null {
  if (previous === null || previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Rows of seven days, oldest week first; with a series that ends today, today is the last cell of the last row. */
export function weeks(days: Day[]): Day[][] {
  const rows: Day[][] = [];
  for (let i = 0; i < days.length; i += 7) rows.push(days.slice(i, i + 7));
  return rows;
}

/** How strong a day is against the best day shown, from 0 to 1. */
export function intensity(value: number, max: number): number {
  return max > 0 && value > 0 ? Math.min(1, value / max) : 0;
}

/** An amount in the little room over a chart column: "$850", "$1.2k", "$12k". */
export function shortMoney(value: number): string {
  if (value < 1000) return `$${Math.round(value)}`;
  const thousands = value / 1000;
  return `$${thousands >= 10 ? Math.round(thousands) : Math.round(thousands * 10) / 10}k`;
}

/** The five strengths a heat map cell is drawn in. Steps, not a ramp: the day number stays readable on every one. */
export const HEAT_TINTS = [0.12, 0.26, 0.4, 0.75, 1] as const;

/** Which of the five strengths a day gets; 0 for a day without sales, 5 for the best day. */
export function heatStep(value: number, max: number): number {
  const strength = intensity(value, max);
  return strength === 0 ? 0 : Math.max(1, Math.ceil(strength * HEAT_TINTS.length));
}
