// Pure rules behind the phone app's tables, orders and payments. No database access here.

export const ACTIVE_ORDER_STATUSES = [
  "pending",
  "in_progress",
  "completed",
  "ready",
  "served",
] as const;
const ADDABLE = ["pending", "in_progress", "ready", "served"];
const PAYABLE = ["in_progress", "ready", "served"];

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Percentage first, then the fixed amount, never below zero. */
export function lineTotal(
  quantity: number,
  unitPrice: number,
  pct = 0,
  fixed = 0,
): number {
  return Math.max(
    0,
    quantity * unitPrice * (1 - (pct || 0) / 100) - (fixed || 0),
  );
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
    canCancel:
      caller.isAdmin ||
      (own && ["pending", "in_progress"].includes(order.status)),
    canSplit: canAddItems && order.totalQuantity >= 2,
  };
}

/** Staff remove only items still pending on their own open order; admins remove any. */
export function canRemoveItem(
  order: OrderFacts,
  itemStatus: string,
  caller: Caller,
): boolean {
  if (caller.isAdmin) return true;
  return (
    order.createdBy === caller.userId &&
    ADDABLE.includes(order.status) &&
    itemStatus === "pending"
  );
}

export interface PaymentPart {
  amount: number;
  tip: number;
}

/** The charged amounts must add up to the order's final amount, within 50 cents. */
export function paymentProblem(
  parts: PaymentPart[],
  due: number,
): "empty" | "mismatch" | null {
  const real = parts.filter((p) => p.amount > 0 || p.tip > 0);
  if (real.length === 0) return "empty";
  const sum = round2(real.reduce((s, p) => s + p.amount, 0));
  return Math.abs(sum - due) > 0.5 ? "mismatch" : null;
}

export interface PriorPayment {
  amount: number;
  createdAt: string;
}

/**
 * What earlier payments already cover of the check as it stands. A payment recorded before every product now on
 * the order paid for an earlier round of a reopened order, so it stays valid and leaves the current check whole.
 */
export function paidTowardCheck(
  payments: PriorPayment[],
  itemCreatedAts: string[],
): number {
  const times = itemCreatedAts
    .map((at) => Date.parse(at))
    .filter((ms) => Number.isFinite(ms));
  const firstItem = times.length > 0 ? Math.min(...times) : null;
  // A payment whose time cannot be read counts, so a doubt never lets a check be charged twice.
  const counted = payments.filter(
    (p) => firstItem === null || !(Date.parse(p.createdAt) < firstItem),
  );
  return round2(counted.reduce((s, p) => s + Number(p.amount || 0), 0));
}

/** A check is charged once: with what its earlier payments cover, this charge may not pass its total by over 50 cents. */
export function overcharges(
  payments: PriorPayment[],
  itemCreatedAts: string[],
  charged: number,
  total: number,
): boolean {
  return paidTowardCheck(payments, itemCreatedAts) + charged > total + 0.5;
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
export function planSplit(
  items: SplitSource[],
  selections: { itemId: string; qty: number }[],
): SplitPlan | null {
  const plan: SplitPlan = { fullMoveIds: [], partialMoves: [] };
  let moved = 0;
  for (const sel of selections) {
    const src = items.find((i) => i.id === sel.itemId);
    if (
      !src ||
      !Number.isInteger(sel.qty) ||
      sel.qty <= 0 ||
      sel.qty > src.quantity
    )
      return null;
    if (
      plan.fullMoveIds.includes(src.id) ||
      plan.partialMoves.some((m) => m.sourceId === src.id)
    )
      return null;
    moved += sel.qty;
    if (sel.qty === src.quantity) plan.fullMoveIds.push(src.id);
    else
      plan.partialMoves.push({
        sourceId: src.id,
        moveQty: sel.qty,
        remainingQty: src.quantity - sel.qty,
      });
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
      here.find((o) => !o.parentOrderId) ??
      [...here].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0] ??
      null;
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

export interface ComboPart {
  menuItemId: string;
  quantity: number;
  /** What the product costs on its own today. */
  price: number;
}

/** Stable row identity lets the database ignore overlapping retries of one phone combo. */
export async function comboLineId(
  orderId: string,
  groupId: string,
  index: number,
): Promise<string> {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(
      JSON.stringify(["mobile-combo", orderId, groupId, index]),
    ),
  );
  const bytes = new Uint8Array(hash).slice(0, 16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x80;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** A combo's price is shared out over its products by what each costs alone, as the web app does. */
export function comboLines(
  comboPrice: number,
  parts: ComboPart[],
): { menuItemId: string; quantity: number; unitPrice: number }[] {
  const alone = parts.reduce((s, p) => s + p.price * p.quantity, 0);
  return parts.map((p) => ({
    menuItemId: p.menuItemId,
    quantity: p.quantity,
    unitPrice:
      alone > 0
        ? Math.round(((p.price * p.quantity) / alone) * comboPrice * 100) /
          100 /
          p.quantity
        : comboPrice / parts.length,
  }));
}

/** Every choice group of a combo takes exactly one of its own options. */
export function comboChoicesValid(
  groups: { id: string; optionIds: string[] }[],
  choices: { groupId: string; menuItemId: string }[],
): boolean {
  if (choices.length !== groups.length) return false;
  return groups.every((group) => {
    const picked = choices.filter((c) => c.groupId === group.id);
    return (
      picked.length === 1 &&
      group.optionIds.includes(picked[0]?.menuItemId ?? "")
    );
  });
}

/** Only admins discount a single product, on an open order, and never a product that came inside a combo. */
export function canDiscountItem(
  isAdmin: boolean,
  orderStatus: string,
  comboGroupId: string | null,
): boolean {
  return isAdmin && !comboGroupId && ADDABLE.includes(orderStatus);
}

/** The fixed part of a product's discount never takes more than what is left after the percentage. */
export function clampItemDiscount(
  quantity: number,
  unitPrice: number,
  percent: number,
  amount: number,
): { percent: number; amount: number } {
  const pct = Number.isFinite(percent)
    ? Math.min(100, Math.max(0, round2(percent)))
    : 0;
  const left = Math.max(0, quantity * unitPrice * (1 - pct / 100));
  const fixed =
    Number.isFinite(amount) && amount > 0 ? round2(Math.min(amount, left)) : 0;
  return { percent: pct, amount: fixed };
}

/** The room's order as someone arranged it: known tables only, each once, and any table left out keeps its place at the end. */
export function arrangeTables(requested: number[], known: number[]): number[] {
  const left = new Set(known);
  const result: number[] = [];
  for (const n of requested) if (left.delete(n)) result.push(n);
  for (const n of known) if (left.delete(n)) result.push(n);
  return result;
}

/** What a delivery order can do next: it is marked ready once, and handed over only with products on it. */
export function deliverySteps(
  orderStatus: string,
  deliveryStatus: string | null,
  itemCount: number,
) {
  const open =
    orderStatus !== "cancelled" &&
    orderStatus !== "paid" &&
    deliveryStatus !== "delivered";
  return {
    canAddItems: open && deliveryStatus === "accepted",
    canMarkReady: open && deliveryStatus === "accepted" && itemCount > 0,
    canDeliver: open && itemCount > 0,
  };
}

/** What the platform keeps of a delivery sale and what reaches the business. */
export function deliveryMoney(gross: number, commissionPct: number) {
  const commission = round2((gross * Math.max(0, commissionPct)) / 100);
  return { commission, net: round2(gross - commission) };
}
