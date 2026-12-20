import { createFileRoute } from "@tanstack/react-router";

import { MenuSchema } from "@/lib/api-schemas/orders";
import { apiGet, apiHandlers } from "@/lib/api-route";
import { itemDisplayName } from "@/lib/itemName";

const PAGE = 1000;

interface ComboRow {
  id: string;
  name: string;
  name_en: string | null;
  price: number;
  combo_items: { menu_item_id: string; quantity: number }[] | null;
  combo_choice_groups:
    | { id: string; label: string; label_en: string | null; display_order: number; combo_choice_options: { menu_item_id: string }[] | null }[]
    | null;
}

export const Route = createFileRoute("/api/public/menu")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMenu",
        output: MenuSchema,
        handler: async ({ supabase, userId }) => {
          const { loadCaller } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const { data: categories, error: catError } = await supabase
            .from("menu_categories")
            .select("id, name, name_en")
            .eq("business_id", caller.businessId)
            .order("display_order")
            .order("id");
          if (catError) throw catError;

          const items = [];
          for (let from = 0; ; from += PAGE) {
            const { data, error } = await supabase
              .from("menu_items")
              .select("id, category_id, name, name_en, beer_brewery, price, promo_price, is_available, menu_item_addons(id, name, name_en, extra_price, display_order)")
              .eq("business_id", caller.businessId)
              .order("name")
              .order("id")
              .range(from, from + PAGE - 1);
            if (error) throw error;
            items.push(...(data ?? []));
            if ((data ?? []).length < PAGE) break;
          }

          const prices = new Map<string, { platformId: string; price: number; isAvailable: boolean }[]>();
          for (let from = 0; ; from += PAGE) {
            const { data, error } = await supabase
              .from("menu_item_platforms")
              .select("id, menu_item_id, platform_id, price, is_available")
              .eq("business_id", caller.businessId)
              .order("id")
              .range(from, from + PAGE - 1);
            if (error) throw error;
            for (const row of data ?? []) {
              const list = prices.get(row.menu_item_id) ?? [];
              list.push({ platformId: row.platform_id, price: Number(row.price), isAvailable: row.is_available });
              prices.set(row.menu_item_id, list);
            }
            if ((data ?? []).length < PAGE) break;
          }

          const { data: comboData, error: comboError } = await supabase
            .from("combos")
            .select("id, name, name_en, price, combo_items(menu_item_id, quantity), combo_choice_groups(id, label, label_en, display_order, combo_choice_options(menu_item_id))")
            .eq("business_id", caller.businessId)
            .eq("is_available", true)
            .order("name")
            .order("id")
            .limit(200);
          if (comboError) throw comboError;
          const combos = (comboData ?? []) as unknown as ComboRow[];
          const byId = new Map(items.map((m) => [m.id, m]));
          const named = (id: string) => {
            const m = byId.get(id);
            return m ? { name: itemDisplayName(m, m.name), nameEn: itemDisplayName(m, m.name_en || m.name), isAvailable: m.is_available } : null;
          };

          return {
            combos: combos.map((combo) => ({
              id: combo.id,
              name: combo.name,
              nameEn: combo.name_en || combo.name,
              price: Number(combo.price),
              items: (combo.combo_items ?? []).flatMap((fixed) => {
                const m = named(fixed.menu_item_id);
                return m ? [{ menuItemId: fixed.menu_item_id, name: m.name, nameEn: m.nameEn, quantity: fixed.quantity }] : [];
              }),
              groups: [...(combo.combo_choice_groups ?? [])]
                .sort((a, b) => a.display_order - b.display_order)
                .map((group) => ({
                  id: group.id,
                  label: group.label,
                  labelEn: group.label_en || group.label,
                  options: (group.combo_choice_options ?? []).flatMap((option) => {
                    const m = named(option.menu_item_id);
                    return m ? [{ menuItemId: option.menu_item_id, ...m }] : [];
                  }),
                })),
            })),
            categories: (categories ?? []).map((c) => ({ id: c.id, name: c.name, nameEn: c.name_en || c.name })),
            items: items.map((m) => ({
              id: m.id,
              categoryId: m.category_id,
              name: itemDisplayName(m, m.name),
              nameEn: itemDisplayName(m, m.name_en || m.name),
              price: Number(m.price),
              promoPrice: m.promo_price == null ? null : Number(m.promo_price),
              isAvailable: m.is_available,
              platformPrices: prices.get(m.id) ?? [],
              addons: [...(m.menu_item_addons ?? [])]
                .sort((a, b) => a.display_order - b.display_order)
                .map((a) => ({ id: a.id, name: a.name, nameEn: a.name_en || a.name, extraPrice: Number(a.extra_price) })),
            })),
          };
        },
      }),
    ),
  },
});
