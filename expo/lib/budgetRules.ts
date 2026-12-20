// Pure Budget helpers for the phone, kept free of the network so they can be tested.

import { money } from "./money";

export type Source = "cash" | "card" | "other";

/** A balance that can go below zero, with a real minus sign in front of the peso sign. */
export function signedMoney(value: number): string {
  return value < 0 ? `−${money(-value)}` : money(value);
}

/** A cost on a statement: shown as taken away, and plain when there is none. */
export function costMoney(value: number): string {
  return value > 0 ? `−${money(value)}` : money(0);
}

export function asSource(source: string): Source {
  return source === "cash" || source === "card" ? source : "other";
}

/** How much of a bar a value fills against the largest one; anything spent shows at least a sliver. */
export function barShare(value: number, max: number): number {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.max(0.03, Math.min(1, value / max));
}

/** Income against costs as a share of the bar, never past full. */
export function coverageShare(coverage: number): number {
  if (!(coverage > 0)) return 0;
  return Math.min(1, coverage);
}

/** Late writes and Undo may finish after switching business; never apply their old balances. */
export function applyBusinessBudget<T extends { businessId: string }>(budget: T, businessId: string | null, apply: (budget: T) => void): boolean {
  if (budget.businessId !== businessId) return false;
  apply(budget);
  return true;
}

const two = (n: number) => String(n).padStart(2, "0");

/** The calendar day a date picker shows, as the server stores it. */
export function isoDay(date: Date): string {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** A stored calendar day as a date the picker can show; today when there is none. */
export function fromIsoDay(day: string | null | undefined, now = new Date()): Date {
  const [y, m, d] = (day ?? "").split("-").map(Number);
  if (!y || !m || !d) return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  return new Date(y, m - 1, d, 12);
}

/** The day an expense is filed under: never after today, and left out when it is today. */
export function paidOnDay(picked: Date, now = new Date()): string | undefined {
  const day = isoDay(picked);
  return day < isoDay(now) ? day : undefined;
}

/** What an adjustment will do to a balance: add, take away, or nothing. */
export function adjustmentPreview(current: number, targetText: string, target: number): { delta: number; kind: "up" | "down" | "same" } | null {
  if (targetText.trim() === "") return null;
  const delta = Math.round((target - current) * 100) / 100;
  return { delta: Math.abs(delta), kind: delta > 0 ? "up" : delta < 0 ? "down" : "same" };
}
