import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { OrderSchema } from "@/lib/api-schemas/orders";
import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { clampItemDiscount } from "@/lib/mobileOrders";

export const Route = createFileRoute("/api/public/order-item-discount")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "setOrderItemDiscount",
        // percent comes off first, then the fixed amount; both at 0 remove the discount.
        input: z.object({ orderId: z.uuid(), itemId: z.uuid(), percent: z.number().min(0).max(100), amount: z.number().min(0).max(10_000_000) }),
        output: z.object({ order: OrderSchema }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadOrder } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const order = await loadOrder(supabase, caller, input.orderId);
          const item = order.items.find((i) => i.id === input.itemId);
          if (!item) throw apiError(404, "Item not found");
          if (!caller.isAdmin) throw apiError(403, "Not allowed");
          if (!item.canDiscount) throw apiError(409, item.comboGroupId ? "Combo products keep the combo price" : "Order is closed");
          const next = clampItemDiscount(item.quantity, item.unitPrice, input.percent, input.amount);
          if (next.percent !== item.discountPct || next.amount !== item.discountAmount) {
            const { data, error } = await supabase
              .from("order_items")
              .update({ discount: next.percent, discount_amount: next.amount })
              .eq("id", item.id)
              .eq("order_id", order.id)
              .select("id");
            if (error) throw error;
            if (!data || data.length === 0) throw apiError(403, "Not allowed");
          }
          return { order: await loadOrder(supabase, caller, input.orderId) };
        },
      }),
    ),
  },
});
