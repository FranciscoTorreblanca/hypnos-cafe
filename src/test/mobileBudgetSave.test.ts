import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { addExpense } from "@/lib/mobileBudget.server";
import type { ApiCaller } from "@/lib/mobileApi.server";

const caller = { isAdmin: true, businessId: "business-A", userId: "user-A" } as ApiCaller;
const input = { id: "expense-A", categoryId: "rent", amount: 1000, source: "card" as const, note: "Rent", fixedId: "fixed-A" };
function db(existing: boolean, failure: boolean) {
  const rpc = vi.fn().mockResolvedValue({ error: failure ? new Error("transaction failed") : null });
  const from = vi.fn((table: string) => {
    const result = table === "expense_entries" ? (existing ? { id: input.id } : null)
      : table === "budget_categories" ? { id: "rent" }
      : table === "recurring_expenses" ? { id: "fixed-A", frequency: "monthly", next_due_date: "2026-12-22" }
      : { timezone: "America/Mexico_City" };
    const query = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn().mockResolvedValue({ data: result, error: null }) };
    query.select.mockReturnValue(query); query.eq.mockReturnValue(query);
    return query;
  });
  return { client: { from, rpc } as unknown as SupabaseClient<Database>, rpc, from };
}
describe("atomic mobile expense save", () => {
  it("sends the expense and its expected/new due dates in one transaction", async () => {
    const mock = db(false, false);
    await addExpense(mock.client, caller, input, new Date("2026-12-20T18:00:00Z"));
    expect(mock.rpc).toHaveBeenCalledExactlyOnceWith("mobile_budget_add_expense", expect.objectContaining({
      _id: input.id, _business_id: caller.businessId, _amount: 1000,
      _fixed_id: "fixed-A", _expected_due: "2026-12-22", _next_due: "2027-01-22",
    }));
  });
  it("retries a failed transaction with the same expense id and date target", async () => {
    const mock = db(false, true);
    await expect(addExpense(mock.client, caller, input, new Date("2026-12-20T18:00:00Z"))).rejects.toThrow("transaction failed");
    mock.rpc.mockResolvedValue({ error: null });
    await addExpense(mock.client, caller, input, new Date("2026-12-20T18:00:00Z"));
    expect(mock.rpc).toHaveBeenCalledTimes(2);
    expect(mock.rpc.mock.calls[0]).toEqual(mock.rpc.mock.calls[1]);
  });
  it("does not advance the date or record money again after a successful save", async () => {
    const mock = db(true, false);
    await addExpense(mock.client, caller, input);
    expect(mock.rpc).not.toHaveBeenCalled();
    expect(mock.from).toHaveBeenCalledTimes(1);
  });
});
