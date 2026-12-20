import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { BudgetSchema } from "@/lib/api-schemas/budget";
import { apiDelete, apiHandlers, apiPost } from "@/lib/api-route";
import { FREQUENCIES } from "@/lib/mobileBudget";

export const Route = createFileRoute("/api/public/budget-fixed")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "saveBudgetFixed",
        input: z.object({
          // Chosen by the phone: a new id creates the fixed expense, a known one changes it.
          id: z.uuid(),
          name: z.string().trim().min(1).max(120),
          amount: z.number().positive().max(10_000_000),
          frequency: z.enum(FREQUENCIES),
          source: z.enum(["cash", "card", "other"]),
          categoryId: z.uuid().nullable().optional(),
          // The next day it has to be paid (YYYY-MM-DD); null or left out when it has no date.
          nextDue: z.iso.date().nullable().optional(),
        }),
        output: BudgetSchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadBudget } = await import("@/lib/mobileBudget.server");
          const { saveFixed } = await import("@/lib/mobileBudgetMore.server");
          const caller = await loadCaller(supabase, userId);
          await saveFixed(supabase, caller, input);
          return loadBudget(supabase, caller);
        },
      }),
      apiDelete({
        name: "deleteBudgetFixed",
        input: z.object({ id: z.uuid() }),
        output: BudgetSchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadBudget } = await import("@/lib/mobileBudget.server");
          const { removeFixed } = await import("@/lib/mobileBudgetMore.server");
          const caller = await loadCaller(supabase, userId);
          await removeFixed(supabase, caller, input.id);
          return loadBudget(supabase, caller);
        },
      }),
    ),
  },
});
