import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { OrderSchema } from "@/lib/api-schemas/orders";
import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { clampDiscount, clampDiscountAmount } from "@/lib/mobileStation";

export const Route = createFileRoute("/api/public/order-discount")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "setOrderDiscount",
        // amount is the fixed part, taken after the percentage; left out, the saved one stays.
        input: z.object({ orderId: z.uuid(), percent: z.number().min(0).max(100), amount: z.number().min(0).max(10_000_000).optional() }),
        output: z.object({ order: OrderSchema }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadOrder } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const order = await loadOrder(supabase, caller, input.orderId);
          if (!order.canAddItems) throw apiError(409, "Order is closed");
          const percent = clampDiscount(input.percent);
          const amount = input.amount === undefined ? order.generalDiscountAmount : clampDiscountAmount(input.amount, order.subtotal, percent);
          if (percent !== order.generalDiscountPct || amount !== order.generalDiscountAmount) {
            const { data, error } = await supabase
              .from("orders")
              .update({ general_discount: percent, general_discount_amount: amount })
              .eq("id", order.id)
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
