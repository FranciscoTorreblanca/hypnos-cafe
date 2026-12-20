// Pure rules behind the phone app's tables, orders and payments. No database access here.

export const ACTIVE_ORDER_STATUSES = ["pending", "in_progress", "completed", "ready", "served"] as const;
const ADDABLE = ["pending", "in_progress", "ready", "served"];
const PAYABLE = ["in_progress", "ready", "served"];

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Percentage first, then the fixed amount, never below zero. */
export function lineTotal(quantity: number, unitPrice: number, pct = 0, fixed = 0): number {
  return Math.max(0, quantity * unitPrice * (1 - (pct || 0) / 100) - (fixed || 0));
}

/** What the customer owes for the order after its general discount. */
export function finalAmount(subtotal: number, pct = 0, fixed = 0): number {
  return round2(Math.max(0, subtotal * (1 - (pct || 0) / 100) - (fixed || 0)));
}

export interface Caller {
  userId: string;
  isAdmin: boolean;
}

export interface OrderFacts {
  status: string;
  createdBy: string;
  itemCount: number;
  totalQuantity: number;
}

export function orderFlags(order: OrderFacts, caller: Caller) {
  const own = order.createdBy === caller.userId;
  const canAddItems = ADDABLE.includes(order.status);
  return {
    canAddItems,
    canSend: order.status === "pending" && order.itemCount > 0,
    canPay: PAYABLE.includes(order.status) && order.itemCount > 0,
    // Staff cancel only their own orders before they are ready; admins cancel any.
    canCancel: caller.isAdmin || (own && ["pending", "in_progress"].includes(order.status)),
    canSplit: canAddItems && order.totalQuantity >= 2,
  };
}

/** Staff remove only items still pending on their own open order; admins remove any. */
export function canRemoveItem(order: OrderFacts, itemStatus: string, caller: Caller): boolean {
  if (caller.isAdmin) return true;
  return order.createdBy === caller.userId && ADDABLE.includes(order.status) && itemStatus === "pending";
}

export interface PaymentPart {
  amount: number;
  tip: number;
}

/** The charged amounts must add up to the order's final amount, within 50 cents. */
export function paymentProblem(parts: PaymentPart[], due: number): "empty" | "mismatch" | null {
  const real = parts.filter((p) => p.amount > 0 || p.tip > 0);
  if (real.length === 0) return "empty";
  const sum = round2(real.reduce((s, p) => s + p.amount, 0));
  return Math.abs(sum - due) > 0.5 ? "mismatch" : null;
}

export interface SplitSource {
  id: string;
  quantity: number;
}

export interface SplitPlan {
  fullMoveIds: string[];
  partialMoves: { sourceId: string; moveQty: number; remainingQty: number }[];
}

/** Which rows move whole and which are divided. At least one unit stays behind and one moves. */
export function planSplit(items: SplitSource[], selections: { itemId: string; qty: number }[]): SplitPlan | null {
  const plan: SplitPlan = { fullMoveIds: [], partialMoves: [] };
  let moved = 0;
  for (const sel of selections) {
    const src = items.find((i) => i.id === sel.itemId);
    if (!src || !Number.isInteger(sel.qty) || sel.qty <= 0 || sel.qty > src.quantity) return null;
    if (plan.fullMoveIds.includes(src.id) || plan.partialMoves.some((m) => m.sourceId === src.id)) return null;
    moved += sel.qty;
    if (sel.qty === src.quantity) plan.fullMoveIds.push(src.id);
    else plan.partialMoves.push({ sourceId: src.id, moveQty: sel.qty, remainingQty: src.quantity - sel.qty });
  }
  const total = items.reduce((s, i) => s + i.quantity, 0);
  if (moved === 0 || moved >= total) return null;
  return plan;
}

export interface TableOrderRef {
  id: string;
  tableNumber: number;
  parentOrderId: string | null;
  createdAt: string;
}

/** Tables are the named ones plus any with an open order, in the saved order, then by number. */
export function buildTables<T extends TableOrderRef>(
  orders: T[],
  names: Record<string, string>,
  savedOrder: number[],
): { number: number; label: string; order: T | null; subOrders: T[] }[] {
  const numbers = new Set<number>();
  orders.forEach((o) => numbers.add(o.tableNumber));
  Object.keys(names).forEach((k) => {
    if (names[k]) numbers.add(Number(k));
  });
  const sorted: number[] = [];
  for (const n of savedOrder) {
    if (numbers.delete(n)) sorted.push(n);
  }
  sorted.push(...Array.from(numbers).sort((a, b) => a - b));
  return sorted.map((number) => {
    const here = orders.filter((o) => o.tableNumber === number);
    const primary =
      here.find((o) => !o.parentOrderId) ?? [...here].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0] ?? null;
    return {
      number,
      label: names[String(number)] || String(number),
      order: primary,
      subOrders: here.filter((o) => o.id !== primary?.id),
    };
  });
}

export function nextTableNumber(existing: number[]): number {
  return Math.max(0, ...existing) + 1;
}

/** Selected extras ride in the kitchen note, before what the waiter typed. */
export function composeNotes(addonNames: string[], notes: string): string {
  const extras = addonNames.map((n) => `+ ${n}`).join(", ");
  return [extras, notes.trim()].filter((p) => p.length > 0).join(" — ");
}
