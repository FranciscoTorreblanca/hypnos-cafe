import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { BudgetDebtsSchema } from "@/lib/api-schemas/budget";
import { apiDelete, apiGet, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/budget-debts")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listBudgetDebts",
        output: BudgetDebtsSchema,
        handler: async ({ supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadDebts } = await import("@/lib/mobileBudgetMore.server");
          return loadDebts(supabase, await loadCaller(supabase, userId));
        },
      }),
      apiPost({
        name: "saveBudgetDebt",
        input: z.object({
          // Chosen by the phone: a new id creates the debt, a known one changes it, and a retry never adds a second one.
          id: z.uuid(),
          provider: z.string().trim().min(1).max(120),
          description: z.string().trim().max(200),
          amount: z.number().positive().max(10_000_000),
          // The day it has to be paid (YYYY-MM-DD); null or left out when it has no date.
          dueOn: z.iso.date().nullable().optional(),
          // How the business expects to pay it.
          source: z.enum(["cash", "card", "other"]),
          notes: z.string().trim().max(500),
        }),
        output: BudgetDebtsSchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadDebts, saveDebt } = await import("@/lib/mobileBudgetMore.server");
          const caller = await loadCaller(supabase, userId);
          await saveDebt(supabase, caller, input);
          return loadDebts(supabase, caller);
        },
      }),
      apiDelete({
        name: "deleteBudgetDebt",
        input: z.object({ id: z.uuid() }),
        output: BudgetDebtsSchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadDebts, removeDebt } = await import("@/lib/mobileBudgetMore.server");
          const caller = await loadCaller(supabase, userId);
          await removeDebt(supabase, caller, input.id);
          return loadDebts(supabase, caller);
        },
      }),
    ),
  },
});
