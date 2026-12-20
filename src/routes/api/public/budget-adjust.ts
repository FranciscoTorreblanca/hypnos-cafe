import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { BudgetSchema } from "@/lib/api-schemas/budget";
import { apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/budget-adjust")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "adjustBudgetBalance",
        input: z.object({
          // Chosen by the phone so a retried request never adjusts twice.
          id: z.uuid(),
          source: z.enum(["cash", "card"]),
          // What the balance should read after the adjustment.
          target: z.number().min(-10_000_000).max(10_000_000),
          note: z.string().trim().max(200),
        }),
        output: BudgetSchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadBudget } = await import("@/lib/mobileBudget.server");
          const { adjustBalance } = await import("@/lib/mobileBudgetMore.server");
          const caller = await loadCaller(supabase, userId);
          await adjustBalance(supabase, caller, input);
          return loadBudget(supabase, caller);
        },
      }),
    ),
  },
});
