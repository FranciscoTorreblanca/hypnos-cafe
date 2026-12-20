import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { itemDisplayName } from "@/lib/itemName";

import { apiError } from "./api-route";
import { loadTableSettings, type ApiCaller } from "./mobileApi.server";
import { canAccessTill, canManageTill, tillSigned } from "./mobileStation";

type Db = SupabaseClient<Database>;

interface KitchenRow {
  id: string;
  order_id: string;
  quantity: number;
  notes: string | null;
  status: string;
  created_at: string;
  started_at: string | null;
  menu_items: {
    name: string;
    name_en: string | null;
    beer_brewery: string | null;
    requires_kitchen: boolean | null;
    cooking_time_seconds: number | null;
    cooking_warning_seconds: number | null;
  } | null;
  orders: { table_number: number; status: string; is_delivery: boolean | null } | null;
}

/** Dishes the kitchen still owes, oldest first. Bounded by the open orders of the room. */
export async function loadKitchenItems(supabase: Db, caller: ApiCaller) {
  const [itemsRes, settings] = await Promise.all([
    supabase
      .from("order_items")
      .select(
        "id, order_id, quantity, notes, status, created_at, started_at, menu_items(name, name_en, beer_brewery, requires_kitchen, cooking_time_seconds, cooking_warning_seconds), orders!inner(table_number, status, is_delivery, business_id)",
      )
      .eq("orders.business_id", caller.businessId)
      .in("orders.status", ["pending", "in_progress"])
      .in("status", ["pending", "in_progress"])
      .order("created_at", { ascending: true })
      .order("id")
      .limit(500),
    loadTableSettings(supabase, caller.businessId),
  ]);
  if (itemsRes.error) throw itemsRes.error;
  const rows = (itemsRes.data ?? []) as unknown as KitchenRow[];
  return rows
    .filter((row) => row.menu_items?.requires_kitchen !== false && row.orders)
    .map((row) => {
      const name = row.menu_items?.name ?? "—";
      const tableNumber = row.orders?.table_number ?? 0;
      return {
        id: row.id,
        orderId: row.order_id,
        tableNumber,
        tableLabel: settings.names[String(tableNumber)] || String(tableNumber),
        isDelivery: Boolean(row.orders?.is_delivery),
        name: itemDisplayName(row.menu_items, name),
        nameEn: itemDisplayName(row.menu_items, row.menu_items?.name_en || name),
        quantity: Number(row.quantity),
        notes: row.notes ?? "",
        status: row.status,
        receivedAt: row.created_at,
        startedAt: row.started_at,
        targetSeconds: row.menu_items?.cooking_time_seconds ?? null,
        warningSeconds: row.menu_items?.cooking_warning_seconds ?? 60,
      };
    });
}

interface XReport {
  cash_payments_total?: number;
  cash_in_total?: number;
  cash_out_total?: number;
  expected_cash?: number;
  payments_breakdown?: Record<string, { count?: number; amount?: number; tip?: number }>;
}

/** The till as the business keeps it: the confirmed balance, the open shift and the latest movements. */
export async function requireTillAccess(supabase: Db, caller: ApiCaller) {
  const { data, error } = await supabase.rpc("has_business_role", {
    _user_id: caller.userId, _business_id: caller.businessId, _role: "billing",
  });
  if (error) throw error;
  if (!canAccessTill(caller.isAdmin, Boolean(data))) throw apiError(403, "Not allowed");
}

export async function cashClosingEnabled(supabase: Db, caller: ApiCaller): Promise<boolean> {
  const { data, error } = await supabase.from("business_features").select("cash_closing").eq("business_id", caller.businessId).maybeSingle();
  if (error) throw error;
  return data?.cash_closing === true;
}

export async function loadTill(supabase: Db, caller: ApiCaller) {
  await requireTillAccess(supabase, caller);
  const [balanceRes, sessionRes, cashClosing, movementsRes, categoriesRes] = await Promise.all([
    supabase.rpc("till_balance", { _business_id: caller.businessId }),
    supabase.rpc("current_till_session"),
    cashClosingEnabled(supabase, caller),
    supabase
      .from("till_transactions")
      .select("id, type, amount, note, created_by, created_at")
      .eq("business_id", caller.businessId)
      .order("created_at", { ascending: false })
      .order("id")
      .limit(40),
    supabase
      .from("budget_categories")
      .select("id, label, label_en")
      .eq("business_id", caller.businessId)
      .eq("is_active", true)
      .order("display_order")
      .order("id")
      .limit(100),
  ]);
  if (balanceRes.error) throw balanceRes.error;
  if (sessionRes.error) throw sessionRes.error;
  if (movementsRes.error) throw movementsRes.error;
  if (categoriesRes.error) throw categoriesRes.error;

  const open = sessionRes.data as { id: string | null; opened_at: string; opening_float: number } | null;
  let session = null;
  if (open?.id) {
    const { data, error } = await supabase.rpc("till_x_report", { _session_id: open.id });
    if (error) throw error;
    const report = (data ?? {}) as XReport;
    session = {
      id: open.id,
      openedAt: open.opened_at,
      openingFloat: Number(open.opening_float ?? 0),
      cashSales: Number(report.cash_payments_total ?? 0),
      cashIn: Number(report.cash_in_total ?? 0),
      cashOut: Number(report.cash_out_total ?? 0),
      expectedCash: Number(report.expected_cash ?? 0),
      methods: Object.entries(report.payments_breakdown ?? {}).map(([method, totals]) => ({
        method,
        count: Number(totals.count ?? 0),
        amount: Number(totals.amount ?? 0),
        tip: Number(totals.tip ?? 0),
      })),
    };
  }

  const movementRows = movementsRes.data ?? [];
  const authorIds = [...new Set(movementRows.map((m) => m.created_by).filter(Boolean))];
  const names = new Map<string, string>();
  if (authorIds.length > 0) {
    const { data, error } = await supabase.from("profiles").select("id, full_name, email").in("id", authorIds);
    if (error) throw error;
    for (const p of data ?? []) names.set(p.id, p.full_name || p.email || "");
  }

  return {
    balance: Number(balanceRes.data ?? 0),
    canManage: canManageTill(cashClosing, Boolean(session)),
    canAdjust: caller.isAdmin,
    session,
    movements: movementRows.map((m) => ({
      id: m.id,
      type: m.type,
      amount: Number(m.amount),
      signedAmount: tillSigned(m.type, Number(m.amount)),
      note: m.note ?? "",
      by: names.get(m.created_by) ?? "",
      createdAt: m.created_at,
    })),
    categories: (categoriesRes.data ?? []).map((c) => ({ id: c.id, name: c.label, nameEn: c.label_en || c.label })),
  };
}

/** Turns the till functions' own refusals into answers the phone can explain. */
export function tillRpcError(error: { message?: string }): never {
  const message = error.message ?? "";
  if (message.includes("forbidden")) throw apiError(403, "Not allowed");
  if (message.includes("session_already_open")) throw apiError(409, "Till is already open");
  if (message.includes("session_not_found")) throw apiError(404, "Till session not found");
  throw error;
}
