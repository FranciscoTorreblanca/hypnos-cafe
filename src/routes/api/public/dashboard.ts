import { createFileRoute } from "@tanstack/react-router";

import { DashboardSchema } from "@/lib/api-schemas/dashboard";
import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/dashboard")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getDashboard",
        output: DashboardSchema,
        handler: async ({ supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadDashboard } = await import("@/lib/mobileDashboard.server");
          return loadDashboard(supabase, await loadCaller(supabase, userId));
        },
      }),
    ),
  },
});
