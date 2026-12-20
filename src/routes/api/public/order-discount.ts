import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { OrderSchema } from "@/lib/api-schemas/orders";
import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { clampDiscount } from "@/lib/mobileStation";

export const Route = createFileRoute("/api/public/order-discount")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "setOrderDiscount",
        input: z.object({ orderId: z.uuid(), percent: z.number().min(0).max(100) }),
        output: z.object({ order: OrderSchema }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadOrder } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const order = await loadOrder(supabase, caller, input.orderId);
          if (!order.canAddItems) throw apiError(409, "Order is closed");
          const percent = clampDiscount(input.percent);
          if (percent !== order.generalDiscountPct) {
            const { data, error } = await supabase.from("orders").update({ general_discount: percent }).eq("id", order.id).select("id");
            if (error) throw error;
            if (!data || data.length === 0) throw apiError(403, "Not allowed");
          }
          return { order: await loadOrder(supabase, caller, input.orderId) };
        },
      }),
    ),
  },
});
