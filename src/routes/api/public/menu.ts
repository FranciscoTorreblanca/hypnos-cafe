import { createFileRoute } from "@tanstack/react-router";

import { MenuSchema } from "@/lib/api-schemas/orders";
import { apiGet, apiHandlers } from "@/lib/api-route";
import { itemDisplayName } from "@/lib/itemName";

const PAGE = 1000;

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

          return {
            categories: (categories ?? []).map((c) => ({ id: c.id, name: c.name, nameEn: c.name_en || c.name })),
            items: items.map((m) => ({
              id: m.id,
              categoryId: m.category_id,
              name: itemDisplayName(m, m.name),
              nameEn: itemDisplayName(m, m.name_en || m.name),
              price: Number(m.price),
              promoPrice: m.promo_price == null ? null : Number(m.promo_price),
              isAvailable: m.is_available,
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
