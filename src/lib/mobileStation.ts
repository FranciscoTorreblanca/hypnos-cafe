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
