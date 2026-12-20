import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/till-close")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "closeTill",
        input: z.object({
          sessionId: z.uuid(),
          counted: z.number().min(0).max(10_000_000),
          notes: z.string().trim().max(300).optional(),
          // How many of each bill or coin were counted, keyed by face value ("500": 3). Optional.
          denominations: z.record(z.string(), z.number().int().min(0).max(100_000)).optional(),
        }),
        output: z.object({ sessionId: z.string(), expected: z.number(), counted: z.number(), difference: z.number(), closedAt: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { tillRpcError, requireTillAccess } = await import("@/lib/mobileStation.server");
          const { cleanDenominations } = await import("@/lib/mobileStation");
          const caller = await loadCaller(supabase, userId);
          await requireTillAccess(supabase, caller);
          const denominations = cleanDenominations(input.denominations);
          // A shift that is already closed answers with its saved count, so a retry closes nothing twice.
          const { data, error } = await supabase.rpc("close_till_session", {
            _session_id: input.sessionId,
            _counted: input.counted,
            ...(input.notes ? { _notes: input.notes } : {}),
            ...(denominations ? { _denominations: denominations } : {}),
          });
          if (error) tillRpcError(error);
          const closed = data as { id: string; business_id: string; closing_expected: number | null; closing_counted: number | null; closing_difference: number | null; closed_at: string | null };
          if (closed.business_id !== caller.businessId) tillRpcError({ message: "session_not_found" });
          return {
            sessionId: closed.id,
            expected: Number(closed.closing_expected ?? 0),
            counted: Number(closed.closing_counted ?? 0),
            difference: Number(closed.closing_difference ?? 0),
            closedAt: closed.closed_at ?? new Date().toISOString(),
          };
        },
      }),
    ),
  },
});
