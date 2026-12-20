import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { apiError } from "./api-route";
import { fetchAllPages } from "./fetchAllPages";
import type { ApiCaller } from "./mobileApi.server";
import {
  SETTLED_DEBTS_SHOWN,
  adjustmentDelta,
  debtSettled,
  debtStatus,
  debtTotals,
} from "./mobileBudget";
import { dayKey } from "./mobileDashboard";
import { requireAdmin } from "./mobileReports.server";

type Db = SupabaseClient<Database>;

async function businessToday(
  supabase: Db,
  businessId: string,
  now: Date,
): Promise<string> {
  const { data, error } = await supabase
    .from("businesses")
    .select("timezone")
    .eq("id", businessId)
    .maybeSingle();
  if (error) throw error;
  return dayKey(now, data?.timezone || "America/Mexico_City");
}

interface DebtRow {
  id: string;
  provider: string;
  description: string;
  amount: number;
  paid_amount: number;
  issued_at: string;
  due_date: string | null;
  payment_source: string;
  notes: string;
  is_settled: boolean;
}

const DEBT_COLUMNS =
  "id, provider, description, amount, paid_amount, issued_at, due_date, payment_source, notes, is_settled";

function toDebt(row: DebtRow, today: string) {
  const amount = Number(row.amount);
  const paid = Number(row.paid_amount);
  const status = debtStatus(
    { amount, paid, settled: row.is_settled, dueOn: row.due_date },
    today,
  );
  return {
    id: row.id,
    provider: row.provider,
    description: row.description,
    amount,
    paid,
    outstanding: status.outstanding,
    issuedOn: row.issued_at,
    dueOn: row.due_date,
    daysUntilDue: status.daysUntilDue,
    tone: status.tone,
    source: row.payment_source,
    notes: row.notes,
    settled: row.is_settled,
  };
}

/** What the business owes its suppliers. The totals cover every pending debt, however many there are. */
export async function loadDebts(
  supabase: Db,
  caller: ApiCaller,
  now = new Date(),
) {
  requireAdmin(caller);
  const [today, pendingRows, settledRes] = await Promise.all([
    businessToday(supabase, caller.businessId, now),
    fetchAllPages<DebtRow>((from, to) =>
      supabase
        .from("supplier_debts")
        .select(DEBT_COLUMNS)
        .eq("business_id", caller.businessId)
        .eq("is_settled", false)
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("supplier_debts")
      .select(DEBT_COLUMNS)
      .eq("business_id", caller.businessId)
      .eq("is_settled", true)
      .order("updated_at", { ascending: false })
      .order("id")
      .limit(SETTLED_DEBTS_SHOWN),
  ]);
  if (settledRes.error) throw settledRes.error;
  const pending = pendingRows.map((row) => toDebt(row, today));
  return {
    businessId: caller.businessId,
    ...debtTotals(pending),
    pending,
    settled: ((settledRes.data ?? []) as DebtRow[]).map((row) =>
      toDebt(row, today),
    ),
  };
}

export interface DebtInput {
  id: string;
  provider: string;
  description: string;
  amount: number;
  dueOn?: string | null | undefined;
  source: "cash" | "card" | "other";
  notes: string;
}

/** Creates the debt, or changes it when the phone already made it: the id is the phone's, so a retry never adds a second one. */
export async function saveDebt(
  supabase: Db,
  caller: ApiCaller,
  input: DebtInput,
  now = new Date(),
) {
  requireAdmin(caller);
  const amount = Math.round(input.amount * 100) / 100;
  const fields = {
    provider: input.provider,
    description: input.description,
    amount,
    due_date: input.dueOn ?? null,
    payment_source: input.source,
    notes: input.notes,
  };
  const { data: existing, error: readError } = await supabase
    .from("supplier_debts")
    .select("id, business_id, paid_amount")
    .eq("id", input.id)
    .maybeSingle();
  if (readError) throw readError;
  if (existing) {
    if (existing.business_id !== caller.businessId)
      throw apiError(404, "Debt not found");
    const { data: changed, error } = await supabase
      .from("supplier_debts")
      .update({
        ...fields,
        is_settled: debtSettled(amount, Number(existing.paid_amount)),
      })
      .eq("id", input.id)
      .eq("business_id", caller.businessId)
      .select("id");
    if (error) throw error;
    if (!changed?.length) throw apiError(403, "Not allowed");
    return;
  }
  const { error } = await supabase.from("supplier_debts").insert({
    id: input.id,
    business_id: caller.businessId,
    issued_at: await businessToday(supabase, caller.businessId, now),
    created_by: caller.userId,
    ...fields,
  });
  // Two copies of the same request racing: the other one created it.
  if (error && error.code !== "23505") throw error;
}

export async function removeDebt(supabase: Db, caller: ApiCaller, id: string) {
  requireAdmin(caller);
  const { data: existing, error: readError } = await supabase
    .from("supplier_debts")
    .select("id")
    .eq("id", id)
    .eq("business_id", caller.businessId)
    .maybeSingle();
  if (readError) throw readError;
  if (!existing) return;
  const { data: removed, error } = await supabase
    .from("supplier_debts")
    .delete()
    .eq("id", id)
    .eq("business_id", caller.businessId)
    .select("id");
  if (error) throw error;
  if (!removed?.length) throw apiError(403, "Not allowed");
}

export interface DebtPaymentInput {
  id: string;
  debtId: string;
  amount: number;
  source: "cash" | "card" | "other";
  asExpense: boolean;
}

/** Pays part or all of a debt once. The payment, the debt's new balance and the expense (when asked for) are saved together. */
export async function payDebt(
  supabase: Db,
  caller: ApiCaller,
  input: DebtPaymentInput,
  now = new Date(),
) {
  requireAdmin(caller);
  const { data: done, error: doneError } = await supabase
    .from("supplier_debt_payments")
    .select("id")
    .eq("id", input.id)
    .eq("business_id", caller.businessId)
    .maybeSingle();
  if (doneError) throw doneError;
  if (done) return;
  const { data: debt, error: debtError } = await supabase
    .from("supplier_debts")
    .select("id, amount, paid_amount")
    .eq("id", input.debtId)
    .eq("business_id", caller.businessId)
    .maybeSingle();
  if (debtError) throw debtError;
  if (!debt) throw apiError(404, "Debt not found");
  if (Number(debt.amount) - Number(debt.paid_amount) <= 0)
    throw apiError(409, "Debt already settled");
  const { error } = await supabase.rpc("mobile_budget_pay_debt", {
    _id: input.id,
    _debt_id: input.debtId,
    _business_id: caller.businessId,
    _amount: Math.round(input.amount * 100) / 100,
    _source: input.source,
    _as_expense: input.asExpense,
    _paid_at: now.toISOString(),
  });
  if (error) throw error;
}

export interface FixedInput {
  id: string;
  name: string;
  amount: number;
  frequency: string;
  source: "cash" | "card" | "other";
  categoryId?: string | null | undefined;
  nextDue?: string | null | undefined;
}

/** Creates a fixed expense, or changes it when it already exists; the phone's id keeps a retry from adding a second one. */
export async function saveFixed(
  supabase: Db,
  caller: ApiCaller,
  input: FixedInput,
) {
  requireAdmin(caller);
  if (input.categoryId) {
    const { data, error } = await supabase
      .from("budget_categories")
      .select("id")
      .eq("id", input.categoryId)
      .eq("business_id", caller.businessId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw apiError(400, "Unknown category");
  }
  const fields = {
    name: input.name,
    amount: Math.round(input.amount * 100) / 100,
    frequency: input.frequency,
    payment_source: input.source,
    category_id: input.categoryId ?? null,
    next_due_date: input.nextDue ?? null,
  };
  const { data: existing, error: readError } = await supabase
    .from("recurring_expenses")
    .select("id")
    .eq("id", input.id)
    .eq("business_id", caller.businessId)
    .maybeSingle();
  if (readError) throw readError;
  if (existing) {
    const { data: changed, error } = await supabase
      .from("recurring_expenses")
      .update(fields)
      .eq("id", input.id)
      .eq("business_id", caller.businessId)
      .select("id");
    if (error) throw error;
    if (!changed?.length) throw apiError(403, "Not allowed");
    return;
  }
  const { error } = await supabase.from("recurring_expenses").insert({
    id: input.id,
    business_id: caller.businessId,
    created_by: caller.userId,
    is_active: true,
    ...fields,
  });
  if (error && error.code !== "23505") throw error;
}

/** Removes a fixed expense from the plan. What was already paid for it stays in the recorded expenses. */
export async function removeFixed(supabase: Db, caller: ApiCaller, id: string) {
  requireAdmin(caller);
  const { data: existing, error: readError } = await supabase
    .from("recurring_expenses")
    .select("id")
    .eq("id", id)
    .eq("business_id", caller.businessId)
    .maybeSingle();
  if (readError) throw readError;
  if (!existing) return;
  const { data: removed, error } = await supabase
    .from("recurring_expenses")
    .delete()
    .eq("id", id)
    .eq("business_id", caller.businessId)
    .select("id");
  if (error) throw error;
  if (!removed?.length) throw apiError(403, "Not allowed");
}

const SOURCE_ES = { cash: "Efectivo", card: "Tarjeta" } as const;

/**
 * Makes a balance read the amount the owner counted. The difference is saved as one adjustment; a cash one
 * becomes a till movement through the database's own rule, so the till and Budget keep one cash balance.
 */
export async function adjustBalance(
  supabase: Db,
  caller: ApiCaller,
  input: { id: string; source: "cash" | "card"; target: number; note: string },
) {
  requireAdmin(caller);
  const { data: existing, error: readError } = await supabase
    .from("balance_adjustments")
    .select("id")
    .eq("id", input.id)
    .eq("business_id", caller.businessId)
    .maybeSingle();
  if (readError) throw readError;
  if (existing) return;
  const { data, error: summaryError } = await supabase.rpc("budget_summary", {
    _business_id: caller.businessId,
  });
  if (summaryError) throw summaryError;
  const summary = (data ?? {}) as {
    business_id?: string;
    cash?: number;
    card?: number;
  };
  if (summary.business_id !== caller.businessId)
    throw apiError(409, "Business changed");
  const delta = adjustmentDelta(
    Number(summary[input.source] ?? 0),
    input.target,
  );
  if (delta === 0) return;
  const { error } = await supabase.from("balance_adjustments").insert({
    id: input.id,
    source: input.source,
    amount: delta,
    kind: "adjustment",
    note: input.note || `Ajuste rápido ${SOURCE_ES[input.source]}`,
    created_by: caller.userId,
    business_id: caller.businessId,
  });
  if (error && error.code !== "23505") throw error;
}
