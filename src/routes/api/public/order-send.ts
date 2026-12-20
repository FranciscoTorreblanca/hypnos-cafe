import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { OrderSchema } from "@/lib/api-schemas/orders";
import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/order-send")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "sendOrderToKitchen",
        input: z.object({ orderId: z.uuid() }),
        output: z.object({ order: OrderSchema }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadOrder } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const order = await loadOrder(supabase, caller, input.orderId);
          // Already sent: a retried request answers with the order as it is.
          if (order.status === "pending") {
            if (!order.canSend) throw apiError(409, "Order has no items");
            const { data, error } = await supabase.from("orders").update({ status: "in_progress" }).eq("id", order.id).select("id");
            if (error) throw error;
            if (!data || data.length === 0) throw apiError(403, "Not allowed");
          }
          return { order: await loadOrder(supabase, caller, input.orderId) };
        },
      }),
    ),
  },
});
