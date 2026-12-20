import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { TillSessionSchema } from "@/lib/api-schemas/reports";
import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/till-sessions")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTillSessions",
        output: z.object({ sessions: z.array(TillSessionSchema) }),
        handler: async ({ supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { requireTillAccess } = await import("@/lib/mobileStation.server");
          const { loadTillSessions } = await import("@/lib/mobileReports.server");
          const caller = await loadCaller(supabase, userId);
          await requireTillAccess(supabase, caller);
          return { sessions: await loadTillSessions(supabase, caller) };
        },
      }),
    ),
  },
});
