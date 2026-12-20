import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { TillSchema } from "@/lib/api-schemas/station";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { tillCategoryId, tillMovementProblem } from "@/lib/mobileStation";

export const Route = createFileRoute("/api/public/till")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTill",
        output: TillSchema,
        handler: async ({ supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadTill } = await import("@/lib/mobileStation.server");
          return loadTill(supabase, await loadCaller(supabase, userId));
        },
      }),
      apiPost({
        name: "addTillMovement",
        input: z.object({
          // Chosen by the phone so a retried request never moves the cash twice.
          id: z.uuid(),
          direction: z.enum(["in", "out"]),
          amount: z.number().positive().max(10_000_000),
          note: z.string().trim().min(1).max(200),
          categoryId: z.uuid().optional(),
        }),
        output: TillSchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadTill } = await import("@/lib/mobileStation.server");
          const caller = await loadCaller(supabase, userId);
          const problem = tillMovementProblem({ isAdmin: caller.isAdmin, amount: input.amount, note: input.note });
          if (problem === "forbidden") throw apiError(403, "Not allowed");
          if (problem) throw apiError(400, "Amount and note are required");
          const categoryId = tillCategoryId(input.direction, input.categoryId);
          const { data: existing, error: readError } = await supabase.from("till_transactions").select("id").eq("id", input.id).maybeSingle();
          if (readError) throw readError;
          if (!existing) {
            if (categoryId) {
              const { data: category, error: categoryError } = await supabase
                .from("budget_categories")
                .select("id")
                .eq("id", categoryId)
                .eq("business_id", caller.businessId)
                .maybeSingle();
              if (categoryError) throw categoryError;
              if (!category) throw apiError(400, "Unknown category");
            }
            const { error } = await supabase.from("till_transactions").insert({
              id: input.id,
              type: input.direction === "in" ? "adjustment_in" : "adjustment_out",
              amount: Math.round(input.amount * 100) / 100,
              note: input.note,
              category_id: categoryId,
              created_by: userId,
              business_id: caller.businessId,
            });
            if (error) throw error;
          }
          return loadTill(supabase, caller);
        },
      }),
    ),
  },
});
