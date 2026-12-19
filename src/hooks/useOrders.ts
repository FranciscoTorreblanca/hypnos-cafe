import { fetchAllPages } from "@/lib/fetchAllPages";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { applyLineDiscount } from "@/lib/discounts";
import { useOfflineMutation } from "@/offline/useOfflineMutation";

export interface OrderItem {
  id: string;
  order_id: string;
  menu_item_id: string;
  quantity: number;
  unit_price: number;
  discount: number;
  discount_amount: number;
  notes: string;
  status: string;
  created_at: string;
  started_at?: string | null | undefined;
  ready_at?: string | null | undefined;
  combo_id?: string | null | undefined;
  combo_group_id?: string | null | undefined;
  menu_item?: { name: string; name_en: string; cooking_time_seconds?: number | null; cooking_warning_seconds?: number | null; requires_kitchen?: boolean } | undefined;
  combo?: { name: string; name_en: string } | null | undefined;
}

export interface Order {
  id: string;
  table_number: number;
  status: "pending" | "in_progress" | "completed" | "ready" | "served" | "paid" | "cancelled";
  cancel_reason?: string | null | undefined;
  parent_order_id?: string | null | undefined;
  notes: string;
  created_by: string;
  total: number;
  general_discount: number;
  general_discount_amount: number;
  created_at: string;
  updated_at: string;
  is_delivery?: boolean | undefined;
  delivery_platform_id?: string | null | undefined;
  delivery_status?: "accepted" | "ready" | "delivered" | null | undefined;
  external_ref?: string | null | undefined;
  order_items?: OrderItem[] | undefined;
  _pending?: boolean | undefined; // offline marker
}

const ORDERS_KEY = ["orders"];

function recalc(order: Order): Order {
  const total = (order.order_items ?? []).reduce(
    (s, i) => s + applyLineDiscount(i.quantity * i.unit_price, i.discount ?? 0, i.discount_amount ?? 0),
    0
  );
  return { ...order, total };
}

function patchOrder(qc: any, id: string, patch: (o: Order) => Order) {
  qc.setQueryData(ORDERS_KEY, (old: Order[] | undefined) => {
    if (!old) return old;
    return old.map((o) => (o.id === id ? patch(o) : o));
  });
}

export const useOrders = () => {
  const queryClient = useQueryClient();
  const { user, currentBusinessId } = useAuth();

  const query = useQuery({
    queryKey: ORDERS_KEY,
    staleTime: 30 * 1000,
    enabled: Boolean(currentBusinessId && user),
    queryFn: async ({ signal }) => {
      if (!currentBusinessId) throw new Error("No business selected");
      const data = await fetchAllPages((from, to) => supabase
        .from("orders")
        .select("*, order_items(*, menu_items(name, name_en, beer_brewery, cooking_time_seconds, cooking_warning_seconds, requires_kitchen), combos(name, name_en))")
        .in("status", ["pending", "in_progress", "completed", "ready", "served"])
        .eq("business_id", currentBusinessId)
        .order("created_at", { ascending: false }).order("id")
        .range(from, to).abortSignal(signal), signal);
      return (data ?? []).map((o: any) => {
        const order_items = (o.order_items ?? []).map((oi: any) => ({
          ...oi,
          menu_item: oi.menu_items,
          combo: oi.combos ?? null,
        }));
        const total = order_items.reduce(
          (s: number, i: any) =>
            s + applyLineDiscount(i.quantity * i.unit_price, i.discount ?? 0, i.discount_amount ?? 0),
          0
        );
        return { ...o, order_items, total };
      }) as Order[];
    },
  });

  const lookupMenuItem = (menu_item_id: string) => {
    const items = queryClient.getQueryData<any[]>(["menu_items"]) ?? [];
    const m = items.find((x: any) => x.id === menu_item_id);
    return m ? { name: m.name, name_en: m.name_en ?? m.name } : { name: "Item", name_en: "Item" };
  };

  const lookupCombo = (combo_id: string | null | undefined) => {
    if (!combo_id) return null;
    const items = queryClient.getQueryData<any[]>(["combos"]) ?? [];
    const c = items.find((x: any) => x.id === combo_id);
    return c ? { name: c.name, name_en: c.name_en ?? c.name } : null;
  };

  const createOrder = useOfflineMutation<number>({
    kind: "order.create",
    label: (tableNumber) => `Create order · Table ${tableNumber}`,
    entryId: () => crypto.randomUUID(),
    buildPayload: (tableNumber) => ({ table_number: tableNumber, created_by: user!.id }),
    optimistic: async (qc, tableNumber) => {
      // We need a deterministic order id for follow-up addItem. Use enqueue's id.
      // But entryId callback isn't passed here — generate independently then attach.
    },
  });
  // Override to expose a function that returns the created order id for chained UI calls.
  const createOrderWithId = async (tableNumber: number): Promise<Order> => {
    const id = crypto.randomUUID();
    const optimistic: Order = {
      id, table_number: tableNumber, status: "pending", notes: "",
      created_by: user!.id, total: 0, general_discount: 0, general_discount_amount: 0,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      order_items: [], _pending: true,
    };
    queryClient.setQueryData<Order[]>(ORDERS_KEY, (old) => [optimistic, ...(old ?? [])]);
    const { enqueue } = await import("@/offline/enqueue");
    await enqueue("order.create", { id, table_number: tableNumber, created_by: user!.id }, {
      id, label: `Create order · Table ${tableNumber}`,
    });
    return optimistic;
  };


  /** Create a delivery order (e.g. Rappi). Returns optimistic order id. */
  const createDeliveryOrder = async (input: {
    delivery_platform_id: string;
    external_ref?: string | null | undefined;
  }): Promise<Order> => {
    const id = crypto.randomUUID();
    // Use a sentinel table_number 0 for delivery — they're filtered out of the regular Tables tab.
    const optimistic: Order = {
      id,
      table_number: 0,
      status: "pending",
      notes: "",
      created_by: user!.id,
      total: 0,
      general_discount: 0,
      general_discount_amount: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      is_delivery: true,
      delivery_platform_id: input.delivery_platform_id,
      delivery_status: "accepted",
      external_ref: input.external_ref ?? null,
      order_items: [],
      _pending: true,
    };
    queryClient.setQueryData<Order[]>(ORDERS_KEY, (old) => [optimistic, ...(old ?? [])]);
    const { enqueue } = await import("@/offline/enqueue");
    await enqueue(
      "order.create",
      {
        id,
        table_number: 0,
        created_by: user!.id,
        is_delivery: true,
        delivery_platform_id: input.delivery_platform_id,
        delivery_status: "accepted",
        external_ref: input.external_ref ?? null,
      },
      { id, label: `Delivery order ${input.external_ref ?? id.slice(0, 6)}` },
    );
    return optimistic;
  };

  const updateDeliveryStatus = useOfflineMutation<{
    id: string;
    delivery_status: "accepted" | "ready" | "delivered";
  }>({
    kind: "order.updateDeliveryStatus",
    label: ({ id, delivery_status }) =>
      `Delivery ${id.slice(0, 6)} → ${delivery_status}`,
    buildPayload: ({ id, delivery_status }) => ({ id, delivery_status }),
    optimistic: async (qc, { id, delivery_status }) =>
      patchOrder(qc, id, (o) => ({
        ...o,
        delivery_status,
        status:
          delivery_status === "ready"
            ? "ready"
            : delivery_status === "delivered"
            ? "served"
            : o.status,
      })),
  });


  const updateOrderStatus = useOfflineMutation<{ id: string; status: Order["status"] }>({
    kind: "order.updateStatus",
    label: ({ id, status }) => `Order ${id.slice(0, 6)} → ${status}`,
    buildPayload: ({ id, status }) => ({ id, status }),
    optimistic: async (qc, { id, status }) => patchOrder(qc, id, (o) => ({ ...o, status })),
  });

  const updateItemStatus = useOfflineMutation<{ id: string; status: string; order_id: string }>({
    kind: "order_item.updateStatus",
    label: ({ id, status }) => `Item ${id.slice(0, 6)} → ${status}`,
    buildPayload: ({ id, status }) => ({ id, status }),
    optimistic: async (qc, { id, status, order_id }) =>
      patchOrder(qc, order_id, (o) => ({
        ...o,
        order_items: (o.order_items ?? []).map((it) => {
          if (it.id !== id) return it;
          const nowIso = new Date().toISOString();
          const next = { ...it, status } as OrderItem;
          if (["in_progress", "ready", "completed", "served", "paid"].includes(status) && !next.started_at) next.started_at = nowIso;
          if (["ready", "completed", "served", "paid"].includes(status) && !next.ready_at) next.ready_at = nowIso;
          return next;
        }),
        status: (o.order_items ?? []).every((it) => (it.id === id ? status : it.status) === "ready") && (o.order_items?.length ?? 0) > 0
          ? "ready" : o.status,
      })),
  });

  const addItem = useOfflineMutation<{
    order_id: string; menu_item_id: string; quantity: number; unit_price: number;
    notes?: string | undefined; discount?: number | undefined; discount_amount?: number | undefined; combo_id?: string | undefined; combo_group_id?: string | undefined;
  }>({
    kind: "order_item.insert",
    label: ({ menu_item_id }) => `Add item ${lookupMenuItem(menu_item_id).name}`,
    entryId: () => crypto.randomUUID(),
    dependsOn: () => undefined, // dep tracking optional; client UUIDs match
    buildPayload: (v) => ({
      id: crypto.randomUUID(),
      order_id: v.order_id, menu_item_id: v.menu_item_id, quantity: v.quantity,
      unit_price: v.unit_price, notes: v.notes ?? "", discount: v.discount ?? 0,
      discount_amount: v.discount_amount ?? 0, combo_id: v.combo_id ?? null,
      combo_group_id: v.combo_group_id ?? null,
    }),
    optimistic: async (qc, v) => {
      const newItem: OrderItem = {
        id: crypto.randomUUID(),
        order_id: v.order_id, menu_item_id: v.menu_item_id, quantity: v.quantity,
        unit_price: v.unit_price, discount: v.discount ?? 0, discount_amount: v.discount_amount ?? 0,
        notes: v.notes ?? "", status: "pending", created_at: new Date().toISOString(),
        combo_id: v.combo_id ?? null, combo_group_id: v.combo_group_id ?? null,
        menu_item: lookupMenuItem(v.menu_item_id), combo: lookupCombo(v.combo_id),
      };
      patchOrder(qc, v.order_id, (o) => recalc({
        ...o,
        order_items: [...(o.order_items ?? []), newItem],
        status: o.status === "ready" || o.status === "served" ? "in_progress" : o.status,
      }));
    },
  });

  const addItemsBulk = useOfflineMutation<{
    order_id: string;
    items: Array<{
      menu_item_id: string; quantity: number; unit_price: number;
      notes?: string | undefined; discount?: number | undefined; discount_amount?: number | undefined; combo_id?: string | undefined; combo_group_id?: string | undefined;
    }>;
  }>({
    kind: "order_item.insertBulk",
    label: ({ items }) => `Add ${items.length} items`,
    buildPayload: ({ order_id, items }) => ({
      rows: items.map((c) => ({
        id: crypto.randomUUID(),
        order_id, menu_item_id: c.menu_item_id, quantity: c.quantity,
        unit_price: c.unit_price, notes: c.notes ?? "", discount: c.discount ?? 0,
        discount_amount: c.discount_amount ?? 0, combo_id: c.combo_id ?? null,
        combo_group_id: c.combo_group_id ?? null,
      })),
    }),
    optimistic: async (qc, { order_id, items }) => {
      const newItems: OrderItem[] = items.map((v) => ({
        id: crypto.randomUUID(), order_id, menu_item_id: v.menu_item_id,
        quantity: v.quantity, unit_price: v.unit_price, discount: v.discount ?? 0,
        discount_amount: v.discount_amount ?? 0, notes: v.notes ?? "",
        status: "pending", created_at: new Date().toISOString(),
        combo_id: v.combo_id ?? null, combo_group_id: v.combo_group_id ?? null,
        menu_item: lookupMenuItem(v.menu_item_id), combo: lookupCombo(v.combo_id),
      }));
      patchOrder(qc, order_id, (o) => recalc({
        ...o,
        order_items: [...(o.order_items ?? []), ...newItems],
        status: o.status === "ready" || o.status === "served" ? "in_progress" : o.status,
      }));
    },
  });

  const removeItem = useOfflineMutation<{ id: string; order_id: string }>({
    kind: "order_item.remove",
    label: ({ id }) => `Remove item ${id.slice(0, 6)}`,
    buildPayload: ({ id }) => ({ id }),
    optimistic: async (qc, { id, order_id }) =>
      patchOrder(qc, order_id, (o) => {
        const remaining = (o.order_items ?? []).filter((it) => it.id !== id);
        return recalc({ ...o, order_items: remaining, status: remaining.length === 0 ? "cancelled" : o.status });
      }),
  });

  const updateItemDiscount = useOfflineMutation<{ id: string; discount: number; order_id: string }>({
    kind: "order_item.updateDiscount",
    label: ({ discount }) => `Item discount → ${discount}%`,
    buildPayload: ({ id, discount }) => ({ id, discount }),
    optimistic: async (qc, { id, discount, order_id }) =>
      patchOrder(qc, order_id, (o) => recalc({
        ...o, order_items: (o.order_items ?? []).map((it) => it.id === id ? { ...it, discount } : it),
      })),
  });

  const updateItemDiscountAmount = useOfflineMutation<{ id: string; discount_amount: number; order_id: string }>({
    kind: "order_item.updateDiscountAmount",
    label: ({ discount_amount }) => `Item discount → ${discount_amount}`,
    buildPayload: ({ id, discount_amount }) => ({ id, discount_amount: Math.max(0, discount_amount) }),
    optimistic: async (qc, { id, discount_amount, order_id }) =>
      patchOrder(qc, order_id, (o) => recalc({
        ...o, order_items: (o.order_items ?? []).map((it) => it.id === id ? { ...it, discount_amount: Math.max(0, discount_amount) } : it),
      })),
  });

  const updateGeneralDiscount = useOfflineMutation<{ id: string; discount: number }>({
    kind: "order.updateGeneralDiscount",
    label: ({ discount }) => `General discount → ${discount}%`,
    buildPayload: ({ id, discount }) => ({ id, discount }),
    optimistic: async (qc, { id, discount }) => patchOrder(qc, id, (o) => ({ ...o, general_discount: discount })),
  });

  const updateGeneralDiscountAmount = useOfflineMutation<{ id: string; discount_amount: number }>({
    kind: "order.updateGeneralDiscountAmount",
    label: ({ discount_amount }) => `General discount → ${discount_amount}`,
    buildPayload: ({ id, discount_amount }) => ({ id, discount_amount: Math.max(0, discount_amount) }),
    optimistic: async (qc, { id, discount_amount }) =>
      patchOrder(qc, id, (o) => ({ ...o, general_discount_amount: Math.max(0, discount_amount) })),
  });

  const cancelOrder = useOfflineMutation<string | { id: string; reason?: string | undefined }>({
    kind: "order.cancel",
    label: (v) => `Cancel order ${(typeof v === "string" ? v : v.id).slice(0, 6)}`,
    buildPayload: (v) =>
      typeof v === "string" ? { id: v, reason: null } : { id: v.id, reason: v.reason ?? null },
    optimistic: async (qc, v) => {
      const id = typeof v === "string" ? v : v.id;
      const reason = typeof v === "string" ? null : v.reason ?? null;
      patchOrder(qc, id, (o) => ({ ...o, status: "cancelled", cancel_reason: reason } as any));

      // Fire-and-forget push notification (online only)
      if (typeof navigator !== "undefined" && navigator.onLine && currentBusinessId) {
        try {
          const order = (qc.getQueryData<Order[]>(ORDERS_KEY) ?? []).find((o) => o.id === id);
          const { triggerPushNotification } = await import("@/hooks/usePushNotifications");
          const { data: profile } = await supabase
            .from("profiles").select("full_name").eq("id", user!.id).single();
          triggerPushNotification("order_cancelled", {
            order_id: id,
            table_number: order?.table_number ?? "?",
            total: order?.total ?? 0,
            reason: reason ?? "",
            waiter_name: profile?.full_name || user!.email || "Mesero",
            cancelled_at: new Date().toISOString(),
          }, currentBusinessId);
        } catch {}
      }
    },
  });


  /**
   * Split an order into a new sub-order.
   * `selections` lists which items to move and how many (qty must be > 0 and <= existing).
   * Returns the new sub-order id so the caller can open it immediately.
   */
  const splitOrder = async (
    parentOrder: Order,
    selections: { item_id: string; qty: number }[],
  ): Promise<string> => {
    const items = parentOrder.order_items ?? [];
    const valid = selections
      .map((s) => ({ s, src: items.find((i) => i.id === s.item_id) }))
      .filter((x) => !!x.src && x.s.qty > 0 && x.s.qty <= (x.src!.quantity || 0));
    if (valid.length === 0) throw new Error("split.noItems");

    const newOrderId = crypto.randomUUID();
    const full_move_ids: string[] = [];
    const partial_moves: any[] = [];
    const optimisticSubItems: OrderItem[] = [];
    const optimisticParentItems: OrderItem[] = items
      .map((it) => {
        const sel = valid.find((v) => v.src!.id === it.id);
        if (!sel) return it;
        if (sel.s.qty >= it.quantity) {
          full_move_ids.push(it.id);
          optimisticSubItems.push({ ...it, order_id: newOrderId });
          return null;
        }
        const newId = crypto.randomUUID();
        const remaining = it.quantity - sel.s.qty;
        partial_moves.push({
          source_id: it.id,
          new_id: newId,
          move_qty: sel.s.qty,
          remaining_qty: remaining,
          menu_item_id: it.menu_item_id,
          unit_price: it.unit_price,
          notes: it.notes,
          discount: it.discount,
          discount_amount: it.discount_amount,
          combo_id: it.combo_id,
          combo_group_id: it.combo_group_id,
          status: it.status,
        });
        optimisticSubItems.push({
          ...it,
          id: newId,
          order_id: newOrderId,
          quantity: sel.s.qty,
        });
        return { ...it, quantity: remaining };
      })
      .filter(Boolean) as OrderItem[];

    const subOrder: Order = {
      id: newOrderId,
      table_number: parentOrder.table_number,
      status: "in_progress",
      cancel_reason: null,
      parent_order_id: parentOrder.id,
      notes: "",
      created_by: user!.id,
      total: 0,
      general_discount: 0,
      general_discount_amount: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      order_items: optimisticSubItems,
      _pending: true,
    };
    subOrder.total = optimisticSubItems.reduce(
      (s, i) => s + applyLineDiscount(i.quantity * i.unit_price, i.discount ?? 0, i.discount_amount ?? 0),
      0,
    );

    // Optimistic cache update
    queryClient.setQueryData<Order[]>(ORDERS_KEY, (old) => {
      const list = (old ?? []).map((o) =>
        o.id === parentOrder.id ? recalc({ ...o, order_items: optimisticParentItems }) : o,
      );
      return [subOrder, ...list];
    });

    const { enqueue } = await import("@/offline/enqueue");
    await enqueue(
      "order.split",
      {
        new_order_id: newOrderId,
        parent_order_id: parentOrder.id,
        table_number: parentOrder.table_number,
        created_by: user!.id,
        full_move_ids,
        partial_moves,
      },
      { label: `Split order ${parentOrder.id.slice(0, 6)} → ${newOrderId.slice(0, 6)}` },
    );
    return newOrderId;
  };


  const getActiveOrderForTable = (tableNumber: number) =>
    (query.data ?? []).find(
      (o) => o.table_number === tableNumber && !["paid", "cancelled"].includes(o.status)
    );

  // Provide a createOrder.mutateAsync-compatible shim that returns the new order
  const createOrderShim = {
    ...createOrder,
    mutateAsync: async (tableNumber: number) => createOrderWithId(tableNumber),
    mutate: (tableNumber: number) => { void createOrderWithId(tableNumber); },
  } as any;

  return {
    ...query,
    createOrder: createOrderShim,
    updateOrderStatus,
    updateItemStatus,
    addItem,
    addItemsBulk,
    removeItem,
    cancelOrder,
    splitOrder,
    updateItemDiscount,
    updateItemDiscountAmount,
    updateGeneralDiscount,
    updateGeneralDiscountAmount,
    getActiveOrderForTable,
    createDeliveryOrder,
    updateDeliveryStatus,
  };
};
