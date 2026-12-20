import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import type { ApiCaller } from "@/lib/mobileApi.server";
import { removeExpense } from "@/lib/mobileBudget.server";
import {
  removeDebt,
  removeFixed,
  saveDebt,
  saveFixed,
} from "@/lib/mobileBudgetMore.server";

const caller = {
  isAdmin: true,
  businessId: "business-A",
  userId: "user-A",
  roles: [],
} as ApiCaller;
function mockDb(exists: boolean, permitted: boolean) {
  const write = vi.fn();
  const client = {
    from: vi.fn(() => {
      const query = {
        select: vi.fn(),
        eq: vi.fn(),
        update: write,
        delete: write,
        maybeSingle: vi.fn().mockResolvedValue({
          data: exists
            ? {
                id: "record-A",
                business_id: caller.businessId,
                paid_amount: 0,
              }
            : null,
          error: null,
        }),
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve({
            data: permitted ? [{ id: "record-A" }] : [],
            error: null,
          }).then(resolve),
      };
      query.select.mockReturnValue(query);
      query.eq.mockReturnValue(query);
      write.mockReturnValue(query);
      return query;
    }),
  } as unknown as SupabaseClient<Database>;
  return { client, write };
}
const operations = [
  {
    name: "delete expense",
    run: (db: SupabaseClient<Database>) =>
      removeExpense(db, caller, "record-A"),
  },
  {
    name: "edit fixed expense",
    run: (db: SupabaseClient<Database>) =>
      saveFixed(db, caller, {
        id: "record-A",
        name: "Rent",
        amount: 1000,
        frequency: "monthly",
        source: "card",
      }),
  },
  {
    name: "delete fixed expense",
    run: (db: SupabaseClient<Database>) => removeFixed(db, caller, "record-A"),
  },
  {
    name: "edit debt",
    run: (db: SupabaseClient<Database>) =>
      saveDebt(db, caller, {
        id: "record-A",
        provider: "Supplier",
        description: "Stock",
        amount: 1000,
        source: "card",
        notes: "",
      }),
  },
  {
    name: "delete debt",
    run: (db: SupabaseClient<Database>) => removeDebt(db, caller, "record-A"),
  },
];
describe("budget writes must confirm their effect", () => {
  it.each(operations)("rejects a silently blocked $name", async ({ run }) => {
    const mock = mockDb(true, false);
    await expect(run(mock.client)).rejects.toThrow("Not allowed");
  });
  it.each(operations)("allows a permitted $name", async ({ run }) => {
    const mock = mockDb(true, true);
    await expect(run(mock.client)).resolves.toBeUndefined();
    expect(mock.write).toHaveBeenCalledOnce();
  });
  it.each([removeFixed, removeDebt, removeExpense])(
    "keeps deletion retries harmless",
    async (remove) => {
      const mock = mockDb(false, false);
      await expect(
        remove(mock.client, caller, "record-A"),
      ).resolves.toBeUndefined();
      expect(mock.write).not.toHaveBeenCalled();
    },
  );
});
