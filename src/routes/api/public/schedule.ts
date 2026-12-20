import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { ScheduleSchema } from "@/lib/api-schemas/reports";
import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/schedule")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getSchedule",
        // The first day as the phone's own calendar date, so "today" is the person's today.
        input: z.object({ from: z.iso.date(), days: z.number().int().min(1).max(14).optional() }),
        output: ScheduleSchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadSchedule } = await import("@/lib/mobileReports.server");
          return loadSchedule(supabase, await loadCaller(supabase, userId), input.from, input.days ?? 7);
        },
      }),
    ),
  },
});
