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
