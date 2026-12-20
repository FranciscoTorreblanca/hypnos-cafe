import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { OrderSchema } from "@/lib/api-schemas/orders";
import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { planSplit } from "@/lib/mobileOrders";

export const Route = createFileRoute("/api/public/order-split")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "splitOrder",
        input: z.object({
          orderId: z.uuid(),
          // Chosen by the phone so a retried request never splits twice.
          newOrderId: z.uuid(),
          selections: z.array(z.object({ itemId: z.uuid(), qty: z.number().int().min(1).max(999) })).min(1).max(200),
        }),
        output: z.object({ order: OrderSchema, subOrder: OrderSchema }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadOrder, loadOrderRow } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);

          const { data: already, error: alreadyError } = await supabase
            .from("orders")
            .select("id, parent_order_id")
            .eq("business_id", caller.businessId)
            .eq("id", input.newOrderId)
            .maybeSingle();
          if (alreadyError) throw alreadyError;
          if (already) {
            if (already.parent_order_id !== input.orderId) throw apiError(409, "Already exists");
            return {
              order: await loadOrder(supabase, caller, input.orderId),
              subOrder: await loadOrder(supabase, caller, input.newOrderId),
            };
          }

          const row = await loadOrderRow(supabase, caller, input.orderId);
          if (!["pending", "in_progress", "ready", "served"].includes(row.status)) throw apiError(409, "Order is closed");
          const items = row.order_items ?? [];
          const plan = planSplit(items.map((i) => ({ id: i.id, quantity: Number(i.quantity) })), input.selections);
          if (!plan) throw apiError(400, "Nothing to split");

          const { error: orderError } = await supabase.from("orders").insert({
            id: input.newOrderId,
            table_number: row.table_number,
            created_by: userId,
            parent_order_id: row.id,
            // The sub-account can be charged straight away.
            status: row.status === "pending" ? "pending" : "in_progress",
          });
          if (orderError) throw orderError;

          if (plan.fullMoveIds.length > 0) {
            const { data, error } = await supabase.from("order_items").update({ order_id: input.newOrderId }).in("id", plan.fullMoveIds).select("id");
            if (error) throw error;
            if ((data ?? []).length !== plan.fullMoveIds.length) throw apiError(403, "Not allowed");
          }
          for (const move of plan.partialMoves) {
            const src = items.find((i) => i.id === move.sourceId);
            if (!src) continue;
            const { data: full, error: readError } = await supabase.from("order_items").select("combo_id").eq("id", src.id).maybeSingle();
            if (readError) throw readError;
            const { error: insertError } = await supabase.from("order_items").insert({
              order_id: input.newOrderId,
              menu_item_id: src.menu_item_id,
              quantity: move.moveQty,
              unit_price: src.unit_price,
              notes: src.notes ?? "",
              discount: src.discount ?? 0,
              discount_amount: src.discount_amount ?? 0,
              combo_id: full?.combo_id ?? null,
              combo_group_id: src.combo_group_id,
              status: src.status,
            });
            if (insertError) throw insertError;
            const { data, error } = await supabase.from("order_items").update({ quantity: move.remainingQty }).eq("id", src.id).select("id");
            if (error) throw error;
            if (!data || data.length === 0) throw apiError(403, "Not allowed");
          }
          return {
            order: await loadOrder(supabase, caller, input.orderId),
            subOrder: await loadOrder(supabase, caller, input.newOrderId),
          };
        },
      }),
    ),
  },
});
