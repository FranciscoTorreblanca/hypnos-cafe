import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { KitchenItemSchema } from "@/lib/api-schemas/station";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { canMoveKitchenItem } from "@/lib/mobileStation";

export const Route = createFileRoute("/api/public/kitchen")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listKitchenItems",
        output: z.object({ items: z.array(KitchenItemSchema), now: z.string() }),
        handler: async ({ supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { loadKitchenItems } = await import("@/lib/mobileStation.server");
          const caller = await loadCaller(supabase, userId);
          // `now` is the server's clock, so a phone with a wrong clock still shows the right wait.
          return { items: await loadKitchenItems(supabase, caller), now: new Date().toISOString() };
        },
      }),
      apiPost({
        name: "setKitchenItemStatus",
        input: z.object({ itemId: z.uuid(), status: z.enum(["in_progress", "ready"]) }),
        output: z.object({ itemId: z.string(), status: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const { data: item, error: readError } = await supabase
            .from("order_items")
            .select("id, status, orders!inner(business_id)")
            .eq("id", input.itemId)
            .eq("orders.business_id", caller.businessId)
            .maybeSingle();
          if (readError) throw readError;
          if (!item) throw apiError(404, "Item not found");
          // A repeated request, or one that arrives after another cook moved the dish on, changes nothing.
          if (item.status === input.status || !canMoveKitchenItem(item.status, input.status)) {
            return { itemId: item.id, status: item.status };
          }
          const { data, error } = await supabase.from("order_items").update({ status: input.status }).eq("id", item.id).select("id");
          if (error) throw error;
          if (!data || data.length === 0) throw apiError(403, "Not allowed");
          return { itemId: item.id, status: input.status };
        },
      }),
    ),
  },
});
