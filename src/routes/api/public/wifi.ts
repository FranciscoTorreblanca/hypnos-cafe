import { createFileRoute } from "@tanstack/react-router";

import { WifiSchema } from "@/lib/api-schemas/dashboard";
import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/wifi")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getWifi",
        output: WifiSchema,
        handler: async ({ supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadWifi } = await import("@/lib/mobileDashboard.server");
          return loadWifi(supabase, await loadCaller(supabase, userId));
        },
      }),
    ),
  },
});
