// Pure rules behind the phone app's kitchen and till screens. No database access here.

export type KitchenPace = "untimed" | "on_time" | "near_limit" | "late";

/** How a dish stands against its cooking time; the warning opens `warnSeconds` before the limit. */
export function kitchenPace(elapsedSeconds: number, targetSeconds: number | null, warnSeconds = 60): KitchenPace {
  if (!targetSeconds || targetSeconds <= 0) return "untimed";
  if (elapsedSeconds >= targetSeconds) return "late";
  if (elapsedSeconds >= targetSeconds - warnSeconds) return "near_limit";
  return "on_time";
}

/** The kitchen moves a dish forward only: pending to in preparation, either of them to ready. */
export function canMoveKitchenItem(from: string, to: "in_progress" | "ready"): boolean {
  if (to === "in_progress") return from === "pending";
  return from === "pending" || from === "in_progress";
}

export type TillMovementProblem = "forbidden" | "amount" | "note";

/** Only admins add or take cash by hand, always with an amount and a note saying why. */
export function tillMovementProblem(m: { isAdmin: boolean; amount: number; note: string }): TillMovementProblem | null {
  if (!m.isAdmin) return "forbidden";
  if (!(m.amount > 0)) return "amount";
  if (m.note.trim().length === 0) return "note";
  return null;
}

/** Cash a till movement adds (+) or takes (−): sales and deposits add, withdrawals take. */
export function tillSigned(type: string, amount: number): number {
  return type === "adjustment_out" ? -Math.abs(amount) : Math.abs(amount);
}

/** Only administrators and business billing staff see the till. */
export function canAccessTill(isAdmin: boolean, isBilling: boolean): boolean {
  return isAdmin || isBilling;
}

/** Disabled cash closing prevents opening, but never strands an existing shift. */
export function canManageTill(cashClosing: boolean, hasOpenSession: boolean): boolean {
  return cashClosing || hasOpenSession;
}

/** Budget expense categories apply only to cash withdrawals. */
export function tillCategoryId(direction: "in" | "out", categoryId?: string): string | null {
  return direction === "out" ? categoryId ?? null : null;
}

/** A general discount is a whole-order percentage from 0 to 100. */
export function clampDiscount(percent: number): number {
  if (!Number.isFinite(percent)) return 0;
  return Math.min(100, Math.max(0, Math.round(percent * 100) / 100));
}

/** A fixed general discount never takes more than what is left after the percentage. */
export function clampDiscountAmount(amount: number, subtotal: number, percent: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const left = Math.max(0, subtotal * (1 - clampDiscount(percent) / 100));
  return Math.round(Math.min(amount, left) * 100) / 100;
}

/** Bills and coins counted at closing: only known face values with a whole, positive count. */
export const DENOMINATIONS = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1] as const;

export function cleanDenominations(counts: Record<string, number> | undefined): Record<string, number> | null {
  const kept: Record<string, number> = {};
  for (const face of DENOMINATIONS) {
    const count = counts?.[String(face)];
    if (typeof count === "number" && Number.isInteger(count) && count > 0) kept[String(face)] = count;
  }
  return Object.keys(kept).length > 0 ? kept : null;
}

export function denominationTotal(counts: Record<string, number> | null | undefined): number {
  let total = 0;
  for (const [face, count] of Object.entries(counts ?? {})) total += Number(face) * count;
  return Math.round(total * 100) / 100;
}
