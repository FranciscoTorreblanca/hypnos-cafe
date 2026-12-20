import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { HistoryOrderSchema } from "@/lib/api-schemas/reports";
import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { MAX_SUMMARY_DAYS, rangeProblem } from "@/lib/mobileReports";

export const Route = createFileRoute("/api/public/order-history")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listOrderHistory",
        input: z.object({
          from: z.iso.datetime({ offset: true }),
          to: z.iso.datetime({ offset: true }),
          offset: z.number().int().min(0).max(1_000_000).optional(),
        }),
        // nextOffset is null on the last page.
        output: z.object({ orders: z.array(HistoryOrderSchema), nextOffset: z.number().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadOrderHistory } = await import("@/lib/mobileReports.server");
          if (rangeProblem(input.from, input.to, MAX_SUMMARY_DAYS)) throw apiError(400, "Invalid range");
          return loadOrderHistory(supabase, await loadCaller(supabase, userId), input.from, input.to, input.offset ?? 0);
        },
      }),
    ),
  },
});
