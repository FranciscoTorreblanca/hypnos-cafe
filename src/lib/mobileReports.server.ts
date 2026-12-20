import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { apiError } from "./api-route";
import { loadTableSettings, toApiOrder, type ApiCaller, type OrderRow } from "./mobileApi.server";
import { HISTORY_PAGE, nextOffset, paymentTotals, salesSummary } from "./mobileReports";
import { DEFAULT_HOURS, shiftsForDate, weekdayOf, type OpeningHours, type ScheduleException, type ScheduleShift } from "./scheduleRules";

type Db = SupabaseClient<Database>;

export function requireAdmin(caller: ApiCaller) {
  if (!caller.isAdmin) throw apiError(403, "Not allowed");
}

/** Totals come from the database's own aggregate, never from a page of rows. */
export async function loadSalesSummary(supabase: Db, caller: ApiCaller, start: string, end: string) {
  requireAdmin(caller);
  const { data, error } = await supabase.rpc("performance_report", { _business_id: caller.businessId, _start: start, _end: end });
  if (error) throw error;
  return salesSummary((data ?? {}) as Parameters<typeof salesSummary>[0]);
}

const HISTORY_SELECT =
  "id, table_number, status, created_by, parent_order_id, general_discount, general_discount_amount, created_at, cancel_reason, is_delivery, order_items(id, menu_item_id, quantity, unit_price, discount, discount_amount, notes, status, created_at, combo_group_id, menu_items(name, name_en, beer_brewery), combos(name, name_en)), payments(id, amount, tip, payment_method, created_at)";

type HistoryRow = OrderRow & {
  cancel_reason: string | null;
  is_delivery: boolean | null;
  payments: { id: string; amount: number; tip: number; payment_method: string; created_at: string }[] | null;
};

/** One page of the business's orders in a stretch of time, newest first. */
export async function loadOrderHistory(supabase: Db, caller: ApiCaller, from: string, to: string, offset: number) {
  requireAdmin(caller);
  const [ordersRes, settings] = await Promise.all([
    supabase
      .from("orders")
      .select(HISTORY_SELECT)
      .eq("business_id", caller.businessId)
      .gte("created_at", from)
      .lt("created_at", to)
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + HISTORY_PAGE - 1),
    loadTableSettings(supabase, caller.businessId),
  ]);
  if (ordersRes.error) throw ordersRes.error;
  const rows = (ordersRes.data ?? []) as unknown as HistoryRow[];

  const authorIds = [...new Set(rows.map((r) => r.created_by).filter(Boolean))];
  const names = new Map<string, string>();
  if (authorIds.length > 0) {
    const { data, error } = await supabase.from("profiles").select("id, full_name, email").in("id", authorIds);
    if (error) throw error;
    for (const p of data ?? []) names.set(p.id, p.full_name || p.email || "");
  }

  return {
    orders: rows.map((row) => {
      const order = toApiOrder(row, caller);
      const payments = [...(row.payments ?? [])]
        .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
        .map((p) => ({ id: p.id, method: p.payment_method, amount: Number(p.amount), tip: Number(p.tip ?? 0), createdAt: p.created_at }));
      return {
        id: order.id,
        tableNumber: order.tableNumber,
        tableLabel: settings.names[String(order.tableNumber)] || String(order.tableNumber),
        status: order.status,
        isDelivery: Boolean(row.is_delivery),
        isSubOrder: Boolean(order.parentOrderId),
        subtotal: order.subtotal,
        discount: Math.round((order.subtotal - order.total) * 100) / 100,
        total: order.total,
        ...paymentTotals(payments),
        createdAt: order.createdAt,
        waiter: names.get(row.created_by) ?? "",
        cancelReason: row.cancel_reason ?? "",
        items: order.items.map((i) => ({ id: i.id, name: i.name, nameEn: i.nameEn, quantity: i.quantity, lineTotal: i.lineTotal, notes: i.notes })),
        payments,
      };
    }),
    nextOffset: nextOffset(offset, rows.length),
  };
}

interface ZReport {
  cash_payments_total?: number;
  cash_in_total?: number;
  cash_out_total?: number;
  payments_breakdown?: Record<string, { count?: number; amount?: number; tip?: number }>;
}

/** The latest closed shifts with their Z cut, newest first. */
export async function loadTillSessions(supabase: Db, caller: ApiCaller) {
  const { data, error } = await supabase
    .from("till_sessions")
    .select("id, opened_at, closed_at, opening_float, closing_expected, closing_counted, closing_difference, closing_notes, closed_by, z_report")
    .eq("business_id", caller.businessId)
    .eq("status", "closed")
    .order("closed_at", { ascending: false })
    .order("id")
    .limit(30);
  if (error) throw error;
  const rows = data ?? [];
  const closerIds = [...new Set(rows.map((r) => r.closed_by).filter((id): id is string => Boolean(id)))];
  const names = new Map<string, string>();
  if (closerIds.length > 0) {
    const profiles = await supabase.from("profiles").select("id, full_name, email").in("id", closerIds);
    if (profiles.error) throw profiles.error;
    for (const p of profiles.data ?? []) names.set(p.id, p.full_name || p.email || "");
  }
  return rows.map((row) => {
    const report = (row.z_report ?? {}) as ZReport;
    return {
      id: row.id,
      openedAt: row.opened_at,
      closedAt: row.closed_at ?? row.opened_at,
      openingFloat: Number(row.opening_float ?? 0),
      cashSales: Number(report.cash_payments_total ?? 0),
      cashIn: Number(report.cash_in_total ?? 0),
      cashOut: Number(report.cash_out_total ?? 0),
      expected: Number(row.closing_expected ?? 0),
      counted: Number(row.closing_counted ?? 0),
      difference: Number(row.closing_difference ?? 0),
      notes: row.closing_notes ?? "",
      closedBy: row.closed_by ? names.get(row.closed_by) ?? "" : "",
      methods: Object.entries(report.payments_breakdown ?? {}).map(([method, totals]) => ({
        method,
        count: Number(totals.count ?? 0),
        amount: Number(totals.amount ?? 0),
        tip: Number(totals.tip ?? 0),
      })),
    };
  });
}

/** Who works each day from `from` on, with the business's opening hours; the caller's own shifts are marked. */
export async function loadSchedule(supabase: Db, caller: ApiCaller, from: string, days: number) {
  const [employeesRes, shiftsRes, exceptionsRes, hoursRes] = await Promise.all([
    supabase.from("schedule_employees").select("id, name, user_id").eq("business_id", caller.businessId).eq("is_active", true).order("name").order("id").limit(500),
    supabase.from("schedule_shifts").select("id, employee_id, weekday, start_time, end_time, notes").eq("business_id", caller.businessId).order("start_time").order("id").limit(1000),
    supabase
      .from("schedule_exceptions")
      .select("id, employee_id, date, kind, start_time, end_time, notes")
      .eq("business_id", caller.businessId)
      .gte("date", from)
      .order("date")
      .order("id")
      .limit(1000),
    supabase.from("restaurant_settings").select("value").eq("business_id", caller.businessId).eq("key", "opening_hours").maybeSingle(),
  ]);
  if (employeesRes.error) throw employeesRes.error;
  if (shiftsRes.error) throw shiftsRes.error;
  if (exceptionsRes.error) throw exceptionsRes.error;
  if (hoursRes.error) throw hoursRes.error;

  let hours: OpeningHours = DEFAULT_HOURS;
  try {
    if (hoursRes.data?.value) hours = { ...DEFAULT_HOURS, ...(JSON.parse(hoursRes.data.value) as OpeningHours) };
  } catch {
    // Unreadable saved hours fall back to the defaults, as on the web.
  }
  const employees = employeesRes.data ?? [];
  const byId = new Map(employees.map((e) => [e.id, e]));
  const data = {
    shifts: (shiftsRes.data ?? []) as ScheduleShift[],
    exceptions: (exceptionsRes.data ?? []) as ScheduleException[],
    hours,
  };
  const ids = employees.map((e) => e.id);
  const [y = 1970, m = 1, d = 1] = from.split("-").map(Number);

  return {
    linked: employees.some((e) => e.user_id === caller.userId),
    days: Array.from({ length: days }, (_, i) => {
      const date = new Date(y, m - 1, d + i);
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      const day = hours[String(weekdayOf(date))];
      const shifts = shiftsForDate(date, data, ids).map((s, n) => {
        const employee = byId.get(s.employee_id);
        return {
          id: `${iso}-${s.employee_id}-${s.start}-${n}`,
          name: employee?.name ?? "",
          mine: employee?.user_id === caller.userId,
          start: s.start,
          end: s.end,
          notes: s.notes ?? "",
          opens: s.opens,
          closes: s.closes,
          exception: s.exception,
        };
      });
      return { date: iso, closed: Boolean(day?.closed), open: day?.open ?? "", close: day?.close ?? "", shifts };
    }),
  };
}
