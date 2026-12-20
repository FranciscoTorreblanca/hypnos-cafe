import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { SalesSummarySchema } from "@/lib/api-schemas/reports";
import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { MAX_SUMMARY_DAYS, rangeProblem } from "@/lib/mobileReports";

export const Route = createFileRoute("/api/public/summary")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getSalesSummary",
        // The phone sends the bounds of its own day, week or month, so "today" is the person's today.
        input: z.object({ start: z.iso.datetime({ offset: true }), end: z.iso.datetime({ offset: true }) }),
        output: SalesSummarySchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadSalesSummary } = await import("@/lib/mobileReports.server");
          if (rangeProblem(input.start, input.end, MAX_SUMMARY_DAYS)) throw apiError(400, "Invalid range");
          return loadSalesSummary(supabase, await loadCaller(supabase, userId), input.start, input.end);
        },
      }),
    ),
  },
});
