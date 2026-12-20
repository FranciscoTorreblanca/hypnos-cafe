import { createFileRoute } from "@tanstack/react-router";

import { BudgetSchema } from "@/lib/api-schemas/budget";
import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/budget")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getBudget",
        output: BudgetSchema,
        handler: async ({ supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadBudget } = await import("@/lib/mobileBudget.server");
          return loadBudget(supabase, await loadCaller(supabase, userId));
        },
      }),
    ),
  },
});
