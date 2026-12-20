import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { BudgetSchema } from "@/lib/api-schemas/budget";
import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { budgetWriteProblem } from "@/lib/mobileBudget";

export const Route = createFileRoute("/api/public/budget-transfer")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "transferBudgetBalance",
        input: z.object({
          // Chosen by the phone so a retried request never moves the money twice.
          id: z.uuid(),
          // Where the money leaves from; it arrives in the other balance.
          from: z.enum(["cash", "card"]),
          amount: z.number().positive().max(10_000_000),
          note: z.string().trim().max(200),
        }),
        output: BudgetSchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadBudget, transferBalance } = await import("@/lib/mobileBudget.server");
          const caller = await loadCaller(supabase, userId);
          const problem = budgetWriteProblem(caller.isAdmin, input.amount);
          if (problem === "forbidden") throw apiError(403, "Not allowed");
          if (problem) throw apiError(400, "Amount is required");
          await transferBalance(supabase, caller, input);
          return loadBudget(supabase, caller);
        },
      }),
    ),
  },
});
