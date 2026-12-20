import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { OrderSchema } from "@/lib/api-schemas/orders";
import { apiDelete, apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { canRemoveItem } from "@/lib/mobileOrders";

const NewItem = z.object({
  // Chosen by the phone so a retried request never adds the same line twice.
  id: z.uuid(),
  menuItemId: z.uuid(),
  quantity: z.number().int().min(1).max(99),
  notes: z.string().max(300).default(""),
  addonIds: z.array(z.uuid()).max(20).default([]),
});

const NewCombo = z.object({
  // Chosen by the phone for this one combo on the order, so a retried request never adds it twice.
  groupId: z.uuid(),
  comboId: z.uuid(),
  // One pick for each choice group of the combo.
  choices: z.array(z.object({ groupId: z.uuid(), menuItemId: z.uuid() })).max(20),
});

export const Route = createFileRoute("/api/public/order-items")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "addOrderItems",
        input: z.object({
          // The table's open order, or a new id when the table has none yet.
          orderId: z.uuid(),
          // 0 only for a delivery order, which has no table.
          tableNumber: z.number().int().min(0),
          items: z.array(NewItem).max(100),
          combos: z.array(NewCombo).max(30).optional(),
        }),
        output: z.object({ order: OrderSchema }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const { addItems } = await import("@/lib/mobileOrderItems.server");
          const caller = await loadCaller(supabase, userId);
          return { order: await addItems(supabase, caller, input) };
        },
      }),
      apiDelete({
        name: "removeOrderItem",
        input: z.object({ orderId: z.uuid(), itemId: z.uuid() }),
        output: z.object({ order: OrderSchema }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadOrder, loadOrderRow } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const row = await loadOrderRow(supabase, caller, input.orderId);
          const item = (row.order_items ?? []).find((i) => i.id === input.itemId);
          if (item) {
            const facts = { status: row.status, createdBy: row.created_by, itemCount: 0, totalQuantity: 0 };
            if (!canRemoveItem(facts, item.status, caller)) throw apiError(403, "Not allowed");
            const { error } = await supabase.from("order_items").delete().eq("id", input.itemId).eq("order_id", input.orderId);
            if (error) throw error;
          }
          return { order: await loadOrder(supabase, caller, input.orderId) };
        },
      }),
    ),
  },
});
