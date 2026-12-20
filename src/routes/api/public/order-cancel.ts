import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/order-cancel")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "cancelOrder",
        // Every cancellation says why.
        input: z.object({ orderId: z.uuid(), reason: z.string().trim().min(1).max(300) }),
        output: z.object({ orderId: z.string(), status: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadOrder, notify, callerName } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const order = await loadOrder(supabase, caller, input.orderId);
          if (order.status === "cancelled") return { orderId: order.id, status: "cancelled" };
          if (order.status === "paid") throw apiError(409, "Order is already paid");
          if (!order.canCancel) throw apiError(403, "Not allowed");
          // Items stay on the order so its history shows what was cancelled.
          const { data, error } = await supabase
            .from("orders")
            .update({ status: "cancelled", cancel_reason: input.reason })
            .eq("id", order.id)
            .select("id");
          if (error) throw error;
          if (!data || data.length === 0) throw apiError(403, "Not allowed");
          await notify("order_cancelled", caller.businessId, {
            order_id: order.id,
            table_number: order.tableNumber,
            total: order.subtotal,
            reason: input.reason,
            waiter_name: await callerName(supabase, userId),
            cancelled_at: new Date().toISOString(),
          });
          return { orderId: order.id, status: "cancelled" };
        },
      }),
    ),
  },
});
