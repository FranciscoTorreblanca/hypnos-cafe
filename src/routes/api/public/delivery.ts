import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DeliverySchema } from "@/lib/api-schemas/orders";
import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/delivery")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listDeliveryOrders",
        output: DeliverySchema,
        handler: async ({ supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadDelivery } = await import("@/lib/mobileDelivery.server");
          return loadDelivery(supabase, await loadCaller(supabase, userId));
        },
      }),
      apiPost({
        name: "createDeliveryOrder",
        input: z.object({
          // Chosen by the phone so a retried request never opens the order twice.
          id: z.uuid(),
          platformId: z.uuid(),
          // The platform's own order number, when there is one.
          externalRef: z.string().trim().max(80),
        }),
        output: DeliverySchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { createDelivery } = await import("@/lib/mobileDelivery.server");
          return createDelivery(supabase, await loadCaller(supabase, userId), input);
        },
      }),
    ),
  },
});
