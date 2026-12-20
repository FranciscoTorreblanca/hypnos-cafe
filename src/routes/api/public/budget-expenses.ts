import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { BudgetExpenseSchema, BudgetSchema } from "@/lib/api-schemas/budget";
import { apiDelete, apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { budgetWriteProblem } from "@/lib/mobileBudget";

export const Route = createFileRoute("/api/public/budget-expenses")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listBudgetExpenses",
        input: z.object({ offset: z.number().int().min(0).max(1_000_000).optional() }),
        // nextOffset is null on the last page.
        output: z.object({ expenses: z.array(BudgetExpenseSchema), nextOffset: z.number().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadExpenses } = await import("@/lib/mobileBudget.server");
          return loadExpenses(supabase, await loadCaller(supabase, userId), input.offset ?? 0);
        },
      }),
      apiPost({
        name: "addBudgetExpense",
        input: z.object({
          // Chosen by the phone so a retried request never records the expense twice.
          id: z.uuid(),
          categoryId: z.uuid(),
          amount: z.number().positive().max(10_000_000),
          source: z.enum(["cash", "card", "other"]),
          note: z.string().trim().max(200),
          // The fixed expense this payment covers; its next due date moves on.
          fixedId: z.uuid().optional(),
          // The calendar day it was paid (YYYY-MM-DD) when that was before today; left out, it is paid now.
          paidOn: z.iso.date().optional(),
        }),
        output: BudgetSchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { addExpense, loadBudget } = await import("@/lib/mobileBudget.server");
          const caller = await loadCaller(supabase, userId);
          const problem = budgetWriteProblem(caller.isAdmin, input.amount);
          if (problem === "forbidden") throw apiError(403, "Not allowed");
          if (problem) throw apiError(400, "Amount is required");
          await addExpense(supabase, caller, input);
          return loadBudget(supabase, caller);
        },
      }),
      apiDelete({
        name: "deleteBudgetExpense",
        input: z.object({ id: z.uuid() }),
        output: BudgetSchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadBudget, removeExpense } = await import("@/lib/mobileBudget.server");
          const caller = await loadCaller(supabase, userId);
          await removeExpense(supabase, caller, input.id);
          return loadBudget(supabase, caller);
        },
      }),
    ),
  },
});
