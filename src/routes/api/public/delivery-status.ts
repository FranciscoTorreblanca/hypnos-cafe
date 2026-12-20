import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { DeliverySchema } from "@/lib/api-schemas/orders";
import { apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/delivery-status")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "setDeliveryStatus",
        input: z.object({
          orderId: z.uuid(),
          status: z.enum(["ready", "delivered"]),
          // Needed for delivered: chosen by the phone so a retried request records the sale once.
          paymentId: z.uuid().optional(),
        }),
        output: DeliverySchema,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { advanceDelivery } = await import("@/lib/mobileDelivery.server");
          return advanceDelivery(supabase, await loadCaller(supabase, userId), input);
        },
      }),
    ),
  },
});
