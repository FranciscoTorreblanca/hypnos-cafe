import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { BudgetDebtsSchema, BudgetSchema } from "@/lib/api-schemas/budget";
import { apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/budget-debt-pay")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "payBudgetDebt",
        input: z.object({
          // Chosen by the phone so a retried request never counts the payment twice.
          id: z.uuid(),
          debtId: z.uuid(),
          // More than what is still owed pays only what is owed.
          amount: z.number().positive().max(10_000_000),
          source: z.enum(["cash", "card", "other"]),
          // Also records the payment as a Budget expense, which takes it out of the balance it was paid from.
          asExpense: z.boolean(),
        }),
        output: z.object({ debts: BudgetDebtsSchema, budget: BudgetSchema }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadBudget } = await import("@/lib/mobileBudget.server");
          const { loadDebts, payDebt } = await import("@/lib/mobileBudgetMore.server");
          const caller = await loadCaller(supabase, userId);
          await payDebt(supabase, caller, input);
          const [debts, budget] = await Promise.all([loadDebts(supabase, caller), loadBudget(supabase, caller)]);
          return { debts, budget };
        },
      }),
    ),
  },
});
