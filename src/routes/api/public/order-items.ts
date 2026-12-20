import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { OrderSchema } from "@/lib/api-schemas/orders";
import { apiDelete, apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { ACTIVE_ORDER_STATUSES, canRemoveItem, composeNotes } from "@/lib/mobileOrders";

const NewItem = z.object({
  // Chosen by the phone so a retried request never adds the same line twice.
  id: z.uuid(),
  menuItemId: z.uuid(),
  quantity: z.number().int().min(1).max(99),
  notes: z.string().max(300).default(""),
  addonIds: z.array(z.uuid()).max(20).default([]),
});

export const Route = createFileRoute("/api/public/order-items")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "addOrderItems",
        input: z.object({
          // The table's open order, or a new id when the table has none yet.
          orderId: z.uuid(),
          tableNumber: z.number().int().min(1),
          items: z.array(NewItem).min(1).max(100),
        }),
        output: z.object({ order: OrderSchema }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadOrder } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);

          const { data: existing, error: findError } = await supabase
            .from("orders")
            .select("id, status, table_number")
            .eq("business_id", caller.businessId)
            .eq("id", input.orderId)
            .maybeSingle();
          if (findError) throw findError;
          if (existing) {
            if (!["pending", "in_progress", "ready", "served"].includes(existing.status)) throw apiError(409, "Order is closed");
          } else {
            const { data: open, error: openError } = await supabase
              .from("orders")
              .select("id")
              .eq("business_id", caller.businessId)
              .eq("table_number", input.tableNumber)
              .eq("is_delivery", false)
              .is("parent_order_id", null)
              .in("status", [...ACTIVE_ORDER_STATUSES])
              .limit(1);
            if (openError) throw openError;
            if (open && open.length > 0) throw apiError(409, "Table already has an open order");
            const { error } = await supabase.from("orders").insert({ id: input.orderId, table_number: input.tableNumber, created_by: userId });
            if (error) throw error;
          }

          // Prices come from the menu, never from the phone.
          const menuIds = [...new Set(input.items.map((i) => i.menuItemId))];
          const { data: menu, error: menuError } = await supabase
            .from("menu_items")
            .select("id, price, promo_price, is_available, menu_item_addons(id, name, extra_price)")
            .eq("business_id", caller.businessId)
            .in("id", menuIds);
          if (menuError) throw menuError;
          const rows = input.items.map((item) => {
            const m = (menu ?? []).find((x) => x.id === item.menuItemId);
            if (!m) throw apiError(404, "Menu item not found");
            if (!m.is_available) throw apiError(409, "Menu item unavailable");
            const addons = item.addonIds.map((id) => {
              const addon = (m.menu_item_addons ?? []).find((a) => a.id === id);
              if (!addon) throw apiError(404, "Extra not found");
              return addon;
            });
            const base = m.promo_price != null ? Number(m.promo_price) : Number(m.price);
            return {
              id: item.id,
              order_id: input.orderId,
              menu_item_id: item.menuItemId,
              quantity: item.quantity,
              unit_price: base + addons.reduce((s, a) => s + Number(a.extra_price || 0), 0),
              notes: composeNotes(addons.map((a) => a.name), item.notes),
            };
          });
          const { error: insertError } = await supabase.from("order_items").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
          if (insertError) throw insertError;

          // New items on a ready or served order put it back in progress, so the kitchen sees them.
          if (existing && (existing.status === "ready" || existing.status === "served")) {
            const { error } = await supabase.from("orders").update({ status: "in_progress" }).eq("id", input.orderId);
            if (error) throw error;
          }
          return { order: await loadOrder(supabase, caller, input.orderId) };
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
