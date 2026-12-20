import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/links")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getWebLinks",
        // Addresses of the web app's own pages: nothing private, needed before anyone is signed in.
        public: true,
        output: z.object({ resetPassword: z.string() }),
        handler: async ({ request }) => {
          const site = (process.env["LOVABLE_SITE_URL"] || new URL(request.url).origin).replace(/\/$/, "");
          return { resetPassword: `${site}/reset-password` };
        },
      }),
    ),
  },
});
