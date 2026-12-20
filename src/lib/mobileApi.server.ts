import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { itemDisplayName } from "@/lib/itemName";

import { apiError } from "./api-route";
import { ACTIVE_ORDER_STATUSES, canDiscountItem, canRemoveItem, finalAmount, lineTotal, orderFlags, round2, type Caller } from "./mobileOrders";

type Db = SupabaseClient<Database>;

export interface ApiCaller extends Caller {
  businessId: string;
  roles: string[];
}

/** Who is calling, in which business, and whether the app treats them as an admin there. */
export async function loadCaller(supabase: Db, userId: string): Promise<ApiCaller> {
  const [roleRes, businessRes] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", userId),
    supabase.rpc("current_business_id"),
  ]);
  if (roleRes.error) throw roleRes.error;
  if (businessRes.error) throw businessRes.error;
  const businessId = businessRes.data;
  if (!businessId) throw apiError(409, "No business selected");
  const memberRes = await supabase.from("business_members").select("role").eq("user_id", userId).eq("business_id", businessId);
  if (memberRes.error) throw memberRes.error;
  const roles = (roleRes.data ?? []).map((r) => String(r.role));
  const businessRoles = (memberRes.data ?? []).map((r) => r.role);
  const isAdmin =
    roles.includes("admin") || roles.includes("super_admin") || businessRoles.includes("business_admin") || businessRoles.includes("admin");
  return { userId, businessId, roles, isAdmin };
}

export const ORDER_SELECT =
  "id, table_number, status, created_by, parent_order_id, general_discount, general_discount_amount, created_at, order_items(id, menu_item_id, quantity, unit_price, discount, discount_amount, notes, status, created_at, combo_group_id, menu_items(name, name_en, beer_brewery), combos(name, name_en))";

interface ItemRow {
  id: string;
  menu_item_id: string;
  quantity: number;
  unit_price: number;
  discount: number | null;
  discount_amount: number | null;
  notes: string | null;
  status: string;
  created_at: string;
  combo_group_id: string | null;
  menu_items: { name: string; name_en: string | null; beer_brewery: string | null } | null;
  combos: { name: string; name_en: string | null } | null;
}

export interface OrderRow {
  id: string;
  table_number: number;
  status: string;
  created_by: string;
  parent_order_id: string | null;
  general_discount: number | null;
  general_discount_amount: number | null;
  created_at: string;
  order_items: ItemRow[] | null;
}

export function toApiOrder(row: OrderRow, caller: Caller) {
  const rows = [...(row.order_items ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  const facts = {
    status: row.status,
    createdBy: row.created_by,
    itemCount: rows.length,
    totalQuantity: rows.reduce((s, i) => s + Number(i.quantity), 0),
  };
  const items = rows.map((i) => {
    const pct = Number(i.discount ?? 0);
    const fixed = Number(i.discount_amount ?? 0);
    const name = i.menu_items?.name ?? "—";
    return {
      id: i.id,
      menuItemId: i.menu_item_id,
      name: itemDisplayName(i.menu_items, name),
      nameEn: itemDisplayName(i.menu_items, i.menu_items?.name_en || name),
      quantity: Number(i.quantity),
      unitPrice: Number(i.unit_price),
      discountPct: pct,
      discountAmount: fixed,
      lineTotal: round2(lineTotal(Number(i.quantity), Number(i.unit_price), pct, fixed)),
      notes: i.notes ?? "",
      status: i.status,
      comboGroupId: i.combo_group_id,
      comboName: i.combos?.name ?? null,
      comboNameEn: i.combos?.name_en || i.combos?.name || null,
      canRemove: canRemoveItem(facts, i.status, caller),
      canDiscount: canDiscountItem(caller.isAdmin, row.status, i.combo_group_id),
      createdAt: i.created_at,
    };
  });
  const subtotal = round2(items.reduce((s, i) => s + i.lineTotal, 0));
  const pct = Number(row.general_discount ?? 0);
  const fixed = Number(row.general_discount_amount ?? 0);
  return {
    id: row.id,
    tableNumber: row.table_number,
    parentOrderId: row.parent_order_id,
    status: row.status,
    items,
    subtotal,
    generalDiscountPct: pct,
    generalDiscountAmount: fixed,
    total: finalAmount(subtotal, pct, fixed),
    createdAt: row.created_at,
    ...orderFlags(facts, caller),
  };
}

/** Open dine-in orders of the caller's business. Open orders are bounded by the room, not by history. */
export async function loadActiveOrders(supabase: Db, caller: ApiCaller): Promise<OrderRow[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .eq("business_id", caller.businessId)
    .eq("is_delivery", false)
    .in("status", [...ACTIVE_ORDER_STATUSES])
    .order("created_at", { ascending: true })
    .order("id")
    .limit(500);
  if (error) throw error;
  return (data ?? []) as unknown as OrderRow[];
}

export async function loadOrderRow(supabase: Db, caller: ApiCaller, orderId: string): Promise<OrderRow> {
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .eq("business_id", caller.businessId)
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw apiError(404, "Order not found");
  return data as unknown as OrderRow;
}

export async function loadOrder(supabase: Db, caller: ApiCaller, orderId: string) {
  return toApiOrder(await loadOrderRow(supabase, caller, orderId), caller);
}

async function readSetting(supabase: Db, businessId: string, key: string): Promise<string | null> {
  const { data, error } = await supabase.from("restaurant_settings").select("value").eq("business_id", businessId).eq("key", key).maybeSingle();
  if (error) throw error;
  return data?.value ?? null;
}

export async function writeSetting(supabase: Db, businessId: string, key: string, value: string): Promise<void> {
  const { data: existing, error: readError } = await supabase
    .from("restaurant_settings")
    .select("id")
    .eq("business_id", businessId)
    .eq("key", key)
    .maybeSingle();
  if (readError) throw readError;
  const { error } = existing
    ? await supabase.from("restaurant_settings").update({ value }).eq("id", existing.id)
    : await supabase.from("restaurant_settings").insert({ key, value, business_id: businessId });
  if (error) throw error;
}

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function loadTableSettings(supabase: Db, businessId: string) {
  const [names, order] = await Promise.all([
    readSetting(supabase, businessId, "table_names"),
    readSetting(supabase, businessId, "table_order"),
  ]);
  const parsedOrder = parseJson<unknown>(order, []);
  return {
    names: parseJson<Record<string, string>>(names, {}),
    order: Array.isArray(parsedOrder) ? parsedOrder.map(Number).filter((n) => Number.isFinite(n)) : [],
  };
}

/** Tells the business's admins. A failed notice never fails the action that caused it. */
export async function notify(type: "order_paid" | "order_cancelled", businessId: string, data: Record<string, unknown>) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { deliverPush } = await import("./push.server");
    await deliverPush(supabaseAdmin, { type, data, business_id: businessId });
  } catch (error) {
    console.warn(`[api] ${type} notice not sent`, error);
  }
}

export async function callerName(supabase: Db, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("full_name, email").eq("id", userId).maybeSingle();
  return data?.full_name || data?.email || "Mesero";
}
