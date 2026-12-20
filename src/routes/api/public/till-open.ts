import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { TillSchema } from "@/lib/api-schemas/station";
import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/till-open")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "openTill",
        input: z.object({
          // Chosen by the phone so a retried request opens one shift, not two.
          id: z.uuid(),
          openingFloat: z.number().min(0).max(10_000_000),
          notes: z.string().trim().max(300).optional(),
        }),
        output: TillSchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadTill, tillRpcError, requireTillAccess, cashClosingEnabled } = await import("@/lib/mobileStation.server");
          const caller = await loadCaller(supabase, userId);
          await requireTillAccess(supabase, caller);
          if (!(await cashClosingEnabled(supabase, caller))) throw apiError(403, "Cash closing is not enabled");
          const { data: mine, error: readError } = await supabase.from("till_sessions").select("id").eq("id", input.id).maybeSingle();
          if (readError) throw readError;
          if (!mine) {
            const { error } = await supabase.rpc("open_till_session", {
              _opening_float: input.openingFloat,
              ...(input.notes ? { _notes: input.notes } : {}),
              _id: input.id,
            });
            if (error) tillRpcError(error);
          }
          return loadTill(supabase, caller);
        },
      }),
    ),
  },
});
