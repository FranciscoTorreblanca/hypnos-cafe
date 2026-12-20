import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { apiError } from "./api-route";
import type { ApiCaller } from "./mobileApi.server";
import {
  EXPENSE_PAGE,
  daysBetween,
  dueTone,
  expensePaidAt,
  monthPicture,
  monthlyAmount,
  nextDueAfterPayment,
  paidThisCycle,
  transferLegs,
} from "./mobileBudget";
import { dayKey } from "./mobileDashboard";
import { nextOffset } from "./mobileReports";
import { requireAdmin } from "./mobileReports.server";

type Db = SupabaseClient<Database>;

interface Summary {
  business_id?: string;
  fetched_at?: string;
  cash?: number;
  card?: number;
  total?: number;
  delivery_pending?: number;
  monthly_fixed?: number;
  month_income?: number;
  month_spent?: number;
  month_fixed_spent?: number;
  month_variable_spent?: number;
  by_category?: {
    id: string;
    label: string;
    label_en: string | null;
    color: string | null;
    amount: number;
  }[];
  last_paid?: { recurring_id: string; paid_at: string }[];
}

async function businessTimeZone(
  supabase: Db,
  businessId: string,
): Promise<string> {
  const { data, error } = await supabase
    .from("businesses")
    .select("timezone")
    .eq("id", businessId)
    .maybeSingle();
  if (error) throw error;
  return data?.timezone || "America/Mexico_City";
}

/** The money the business has and how the month is going. Balances come from the database's own totals, never from a page of rows. */
export async function loadBudget(
  supabase: Db,
  caller: ApiCaller,
  now = new Date(),
) {
  requireAdmin(caller);
  const [summaryRes, timeZone, categoriesRes, fixedRes] = await Promise.all([
    supabase.rpc("budget_summary", { _business_id: caller.businessId }),
    businessTimeZone(supabase, caller.businessId),
    supabase
      .from("budget_categories")
      .select("id, label, label_en, kind")
      .eq("business_id", caller.businessId)
      .eq("is_active", true)
      .order("display_order")
      .order("id")
      .limit(100),
    supabase
      .from("recurring_expenses")
      .select(
        "id, name, category_id, amount, frequency, payment_source, next_due_date",
      )
      .eq("business_id", caller.businessId)
      .eq("is_active", true)
      .order("next_due_date", { ascending: true, nullsFirst: false })
      .order("id")
      .limit(200),
  ]);
  if (summaryRes.error) throw summaryRes.error;
  if (categoriesRes.error) throw categoriesRes.error;
  if (fixedRes.error) throw fixedRes.error;
  const summary = (summaryRes.data ?? {}) as Summary;
  if (summary.business_id !== caller.businessId)
    throw apiError(409, "Business changed");

  const today = dayKey(now, timeZone);
  const lastPaid = new Map(
    (summary.last_paid ?? []).map((entry) => [
      entry.recurring_id,
      dayKey(entry.paid_at, timeZone),
    ]),
  );
  const income = Number(summary.month_income ?? 0);
  const fixedPlan = Number(summary.monthly_fixed ?? 0);
  const variableSpent = Number(summary.month_variable_spent ?? 0);
  const picture = monthPicture(income, fixedPlan, variableSpent);

  const fixed = (fixedRes.data ?? []).map((row) => {
    const amount = Number(row.amount);
    const days = row.next_due_date
      ? daysBetween(today, row.next_due_date)
      : null;
    return {
      id: row.id,
      name: row.name,
      categoryId: row.category_id,
      amount,
      monthly: monthlyAmount(amount, row.frequency),
      frequency: row.frequency,
      source: row.payment_source,
      nextDue: row.next_due_date,
      daysUntilDue: days,
      tone: dueTone(days),
      paid: paidThisCycle(
        lastPaid.get(row.id) ?? null,
        row.next_due_date,
        row.frequency,
      ),
    };
  });
  // What is still owed comes first; the order by due date is kept inside each group.
  fixed.sort((a, b) => Number(a.paid) - Number(b.paid));

  return {
    businessId: caller.businessId,
    confirmedAt: summary.fetched_at ?? now.toISOString(),
    cash: Number(summary.cash ?? 0),
    card: Number(summary.card ?? 0),
    total: Number(summary.total ?? 0),
    deliveryPending: Number(summary.delivery_pending ?? 0),
    month: {
      income,
      fixedPlan,
      fixedPaid: Number(summary.month_fixed_spent ?? 0),
      variableSpent,
      spent: Number(summary.month_spent ?? 0),
      result: picture.result,
      coverage: picture.coverage,
    },
    spending: (summary.by_category ?? [])
      .map((c) => ({
        id: c.id,
        name: c.label,
        nameEn: c.label_en || c.label,
        color: c.color || "",
        amount: Number(c.amount),
      }))
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount),
    categories: (categoriesRes.data ?? []).map((c) => ({
      id: c.id,
      name: c.label,
      nameEn: c.label_en || c.label,
      kind: c.kind,
    })),
    fixed,
  };
}

export interface ExpenseInput {
  id: string;
  categoryId: string;
  amount: number;
  source: "cash" | "card" | "other";
  note: string;
  fixedId?: string | undefined;
  /** The calendar day it was paid, when that was before today. */
  paidOn?: string | undefined;
}

/** Records an expense once: a retried request with the same id changes nothing. A cash expense leaves the till through the database's own rule. */
export async function addExpense(
  supabase: Db,
  caller: ApiCaller,
  input: ExpenseInput,
  now = new Date(),
) {
  requireAdmin(caller);
  const { data: existing, error: readError } = await supabase
    .from("expense_entries")
    .select("id")
    .eq("id", input.id)
    .eq("business_id", caller.businessId)
    .maybeSingle();
  if (readError) throw readError;
  if (existing) return;

  const { data: category, error: categoryError } = await supabase
    .from("budget_categories")
    .select("id")
    .eq("id", input.categoryId)
    .eq("business_id", caller.businessId)
    .maybeSingle();
  if (categoryError) throw categoryError;
  if (!category) throw apiError(400, "Unknown category");

  let fixed: {
    id: string;
    frequency: string;
    next_due_date: string | null;
  } | null = null;
  if (input.fixedId) {
    const { data, error } = await supabase
      .from("recurring_expenses")
      .select("id, frequency, next_due_date")
      .eq("id", input.fixedId)
      .eq("business_id", caller.businessId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw apiError(400, "Unknown fixed expense");
    fixed = data;
  }

  // Resolve the dates before writing anything; the RPC commits both changes together.
  const timeZone = await businessTimeZone(supabase, caller.businessId);
  const today = dayKey(now, timeZone);
  const paidAt = expensePaidAt(input.paidOn, today, now, timeZone);
  if (!paidAt) throw apiError(400, "The expense date cannot be after today");
  const next = fixed
    ? nextDueAfterPayment(
        fixed.frequency,
        fixed.next_due_date,
        input.paidOn && input.paidOn < today ? input.paidOn : today,
      )
    : null;
  const { error } = await supabase.rpc("mobile_budget_add_expense", {
    _id: input.id,
    _business_id: caller.businessId,
    _category_id: input.categoryId,
    _amount: Math.round(input.amount * 100) / 100,
    _source: input.source,
    _note: input.note,
    _paid_at: paidAt,
    ...(fixed ? { _fixed_id: fixed.id } : {}),
    ...(fixed?.next_due_date ? { _expected_due: fixed.next_due_date } : {}),
    ...(next ? { _next_due: next } : {}),
  });
  if (error) throw error;
}

/** Takes back an expense that is not tied to a fixed one; its till movement goes with it. */
export async function removeExpense(
  supabase: Db,
  caller: ApiCaller,
  id: string,
) {
  requireAdmin(caller);
  const { data, error } = await supabase
    .from("expense_entries")
    .select("id, recurring_id")
    .eq("id", id)
    .eq("business_id", caller.businessId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return;
  if (data.recurring_id)
    throw apiError(409, "Fixed expense payments are removed in the web app");
  const { data: removed, error: deleteError } = await supabase
    .from("expense_entries")
    .delete()
    .eq("id", id)
    .eq("business_id", caller.businessId)
    .select("id");
  if (deleteError) throw deleteError;
  if (!removed?.length) throw apiError(403, "Not allowed");
}

interface ExpenseRow {
  id: string;
  amount: number;
  payment_source: string;
  note: string | null;
  paid_at: string;
  recurring_id: string | null;
  budget_categories: { label: string; label_en: string | null } | null;
}

/** One page of recorded expenses, newest first. Pages never decide a balance. */
export async function loadExpenses(
  supabase: Db,
  caller: ApiCaller,
  offset: number,
) {
  requireAdmin(caller);
  const { data, error } = await supabase
    .from("expense_entries")
    .select(
      "id, amount, payment_source, note, paid_at, recurring_id, budget_categories(label, label_en)",
    )
    .eq("business_id", caller.businessId)
    .order("paid_at", { ascending: false })
    .order("id")
    .range(offset, offset + EXPENSE_PAGE - 1);
  if (error) throw error;
  const rows = (data ?? []) as unknown as ExpenseRow[];
  return {
    expenses: rows.map((row) => ({
      id: row.id,
      amount: Number(row.amount),
      source: row.payment_source,
      note: row.note ?? "",
      paidAt: row.paid_at,
      categoryName: row.budget_categories?.label ?? "",
      categoryNameEn:
        row.budget_categories?.label_en || row.budget_categories?.label || "",
      fixed: Boolean(row.recurring_id),
    })),
    nextOffset: nextOffset(offset, rows.length, EXPENSE_PAGE),
  };
}

const SOURCE_ES = { cash: "Efectivo", card: "Tarjeta" } as const;

/** Moves money between cash and card. The cash side is a till movement, which the database mirrors into Budget; only the card side is written here. */
export async function transferBalance(
  supabase: Db,
  caller: ApiCaller,
  input: { id: string; from: "cash" | "card"; amount: number; note: string },
) {
  requireAdmin(caller);
  const to = input.from === "cash" ? "card" : "cash";
  const legs = transferLegs(input.from, input.amount);
  const base = input.note || "Transferencia";
  const tag = `[${input.id.slice(0, 8)}]`;
  const fromNote = `${base} → ${SOURCE_ES[to]} ${tag}`;
  const toNote = `${base} ← ${SOURCE_ES[input.from]} ${tag}`;

  // The phone chose the id, so each side is written once even when the request is sent again.
  const { data: tillRow, error: tillRead } = await supabase
    .from("till_transactions")
    .select("id")
    .eq("id", input.id)
    .maybeSingle();
  if (tillRead) throw tillRead;
  if (!tillRow) {
    const { error } = await supabase.from("till_transactions").insert({
      id: input.id,
      type: legs.tillType,
      amount: legs.tillAmount,
      note: input.from === "cash" ? fromNote : toNote,
      created_by: caller.userId,
      business_id: caller.businessId,
    });
    if (error) throw error;
  }
  const { data: cardRow, error: cardRead } = await supabase
    .from("balance_adjustments")
    .select("id")
    .eq("id", input.id)
    .maybeSingle();
  if (cardRead) throw cardRead;
  if (!cardRow) {
    const { error } = await supabase.from("balance_adjustments").insert({
      id: input.id,
      source: "card",
      amount: legs.cardAmount,
      kind: "transfer",
      note: input.from === "card" ? fromNote : toNote,
      created_by: caller.userId,
      business_id: caller.businessId,
    });
    if (error) throw error;
  }
}
