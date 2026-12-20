import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { apiError } from "./api-route";
import { loadOrder, type ApiCaller } from "./mobileApi.server";
import { ACTIVE_ORDER_STATUSES, comboChoicesValid, comboLines, composeNotes } from "./mobileOrders";

type Db = SupabaseClient<Database>;

export interface NewItemInput {
  id: string;
  menuItemId: string;
  quantity: number;
  notes: string;
  addonIds: string[];
}

export interface NewComboInput {
  /** Chosen by the phone for this one combo on the order, so a retried request adds it once. */
  groupId: string;
  comboId: string;
  choices: { groupId: string; menuItemId: string }[];
}

export interface AddItemsInput {
  orderId: string;
  tableNumber: number;
  items: NewItemInput[];
  combos?: NewComboInput[] | undefined;
}

interface ComboRow {
  id: string;
  price: number;
  is_available: boolean;
  combo_items: { menu_item_id: string; quantity: number }[] | null;
  combo_choice_groups: { id: string; combo_choice_options: { menu_item_id: string }[] | null }[] | null;
}

/** Adds products and combos to an order, opening the table's order when it has none. Prices always come from the menu. */
export async function addItems(supabase: Db, caller: ApiCaller, input: AddItemsInput) {
  const combos = input.combos ?? [];
  if (input.items.length === 0 && combos.length === 0) throw apiError(400, "Nothing to add");

  const { data: existing, error: findError } = await supabase
    .from("orders")
    .select("id, status, is_delivery, delivery_platform_id, delivery_status")
    .eq("business_id", caller.businessId)
    .eq("id", input.orderId)
    .maybeSingle();
  if (findError) throw findError;
  const delivery = Boolean(existing?.is_delivery);
  if (existing) {
    if (!["pending", "in_progress", "ready", "served"].includes(existing.status)) throw apiError(409, "Order is closed");
    if (delivery && existing.delivery_status !== "accepted") throw apiError(409, "Order is closed");
    if (delivery && combos.length > 0) throw apiError(400, "Combos are not sold on delivery orders");
  } else {
    if (input.tableNumber < 1) throw apiError(404, "Order not found");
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
    const { error } = await supabase.from("orders").insert({ id: input.orderId, table_number: input.tableNumber, created_by: caller.userId });
    if (error) throw error;
  }

  let comboRows: ComboRow[] = [];
  if (combos.length > 0) {
    const { data, error } = await supabase
      .from("combos")
      .select("id, price, is_available, combo_items(menu_item_id, quantity), combo_choice_groups(id, combo_choice_options(menu_item_id))")
      .eq("business_id", caller.businessId)
      .in("id", [...new Set(combos.map((c) => c.comboId))]);
    if (error) throw error;
    comboRows = (data ?? []) as unknown as ComboRow[];
  }

  const menuIds = new Set(input.items.map((i) => i.menuItemId));
  for (const combo of combos) {
    const row = comboRows.find((c) => c.id === combo.comboId);
    if (!row) throw apiError(404, "Combo not found");
    if (!row.is_available) throw apiError(409, "Combo unavailable");
    const groups = (row.combo_choice_groups ?? []).map((g) => ({ id: g.id, optionIds: (g.combo_choice_options ?? []).map((o) => o.menu_item_id) }));
    if (!comboChoicesValid(groups, combo.choices)) throw apiError(400, "Choose one option for each part of the combo");
    for (const fixed of row.combo_items ?? []) menuIds.add(fixed.menu_item_id);
    for (const choice of combo.choices) menuIds.add(choice.menuItemId);
  }

  const { data: menu, error: menuError } = await supabase
    .from("menu_items")
    .select("id, price, promo_price, is_available, menu_item_addons(id, name, extra_price)")
    .eq("business_id", caller.businessId)
    .in("id", [...menuIds]);
  if (menuError) throw menuError;
  const menuOf = (id: string) => {
    const found = (menu ?? []).find((x) => x.id === id);
    if (!found) throw apiError(404, "Menu item not found");
    return found;
  };
  const priceOf = (id: string) => {
    const m = menuOf(id);
    return m.promo_price != null ? Number(m.promo_price) : Number(m.price);
  };

  // A delivery platform sells at its own prices and may not carry a product at all.
  const platform = new Map<string, { price: number; available: boolean }>();
  if (delivery && existing?.delivery_platform_id && input.items.length > 0) {
    const { data, error } = await supabase
      .from("menu_item_platforms")
      .select("menu_item_id, price, is_available")
      .eq("business_id", caller.businessId)
      .eq("platform_id", existing.delivery_platform_id)
      .in("menu_item_id", [...menuIds]);
    if (error) throw error;
    for (const row of data ?? []) platform.set(row.menu_item_id, { price: Number(row.price), available: row.is_available });
  }

  const rows: Database["public"]["Tables"]["order_items"]["Insert"][] = input.items.map((item) => {
    const m = menuOf(item.menuItemId);
    const override = platform.get(item.menuItemId);
    if (!m.is_available || override?.available === false) throw apiError(409, "Menu item unavailable");
    const addons = item.addonIds.map((id) => {
      const addon = (m.menu_item_addons ?? []).find((a) => a.id === id);
      if (!addon) throw apiError(404, "Extra not found");
      return addon;
    });
    return {
      id: item.id,
      order_id: input.orderId,
      menu_item_id: item.menuItemId,
      quantity: item.quantity,
      unit_price: (override ? override.price : priceOf(item.menuItemId)) + addons.reduce((s, a) => s + Number(a.extra_price || 0), 0),
      notes: composeNotes(addons.map((a) => a.name), item.notes),
    };
  });
  if (rows.length > 0) {
    const { error } = await supabase.from("order_items").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw error;
  }

  if (combos.length > 0) {
    // A combo already on the order under this id was added by an earlier try of the same request.
    const { data: placed, error: placedError } = await supabase
      .from("order_items")
      .select("combo_group_id")
      .eq("order_id", input.orderId)
      .in("combo_group_id", combos.map((c) => c.groupId));
    if (placedError) throw placedError;
    const done = new Set((placed ?? []).map((r) => r.combo_group_id));
    const comboItems: Database["public"]["Tables"]["order_items"]["Insert"][] = [];
    for (const combo of combos) {
      if (done.has(combo.groupId)) continue;
      const row = comboRows.find((c) => c.id === combo.comboId);
      if (!row) continue;
      for (const choice of combo.choices) if (!menuOf(choice.menuItemId).is_available) throw apiError(409, "Menu item unavailable");
      const parts = [
        ...(row.combo_items ?? []).map((fixed) => ({ menuItemId: fixed.menu_item_id, quantity: fixed.quantity, price: priceOf(fixed.menu_item_id) })),
        ...combo.choices.map((choice) => ({ menuItemId: choice.menuItemId, quantity: 1, price: priceOf(choice.menuItemId) })),
      ];
      if (parts.length === 0) throw apiError(409, "Combo unavailable");
      for (const line of comboLines(Number(row.price), parts)) {
        comboItems.push({
          order_id: input.orderId,
          menu_item_id: line.menuItemId,
          quantity: line.quantity,
          unit_price: line.unitPrice,
          notes: "",
          combo_id: row.id,
          combo_group_id: combo.groupId,
        });
      }
    }
    if (comboItems.length > 0) {
      const { error } = await supabase.from("order_items").insert(comboItems);
      if (error) throw error;
    }
  }

  // New items on a ready or served order put it back in progress, so the kitchen sees them.
  if (existing && !delivery && (existing.status === "ready" || existing.status === "served")) {
    const { error } = await supabase.from("orders").update({ status: "in_progress" }).eq("id", input.orderId);
    if (error) throw error;
  }
  return loadOrder(supabase, caller, input.orderId);
}
