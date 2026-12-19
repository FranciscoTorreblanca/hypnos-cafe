import { fetchAllPages } from "@/lib/fetchAllPages";
import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface PrefetchTask {
  key: string;
  label: { es: string; en: string };
  run: (qc: QueryClient) => Promise<void>;
}

const TASKS: PrefetchTask[] = [
  {
    key: "menu_categories",
    label: { es: "Categorías", en: "Categories" },
    run: (qc) =>
      qc.prefetchQuery({
        queryKey: ["menu_categories"],
        queryFn: async () => {
          const { data, error } = await (supabase as any)
            .from("menu_categories").select("*").order("display_order");
          if (error) throw error;
          return data ?? [];
        },
        staleTime: 60_000,
      }),
  },
  {
    key: "menu_items",
    label: { es: "Menú", en: "Menu" },
    run: async (qc) => {
      // Match useMenuItems' key shape ["menu_items", currentBusinessId] for any bizId.
      const data = await fetchAllPages((from, to) => supabase
        .from("menu_items").select("*").order("name").order("id").range(from, to));
      qc.setQueryData(["menu_items"], data ?? []);
    },
  },
  {
    key: "combos",
    label: { es: "Combos", en: "Combos" },
    run: (qc) =>
      qc.prefetchQuery({
        queryKey: ["combos"],
        queryFn: async () => {
          const { data, error } = await (supabase as any).from("combos").select("*");
          if (error) throw error;
          return data ?? [];
        },
        staleTime: 60_000,
      }),
  },
  {
    key: "tables",
    label: { es: "Mesas", en: "Tables" },
    run: async (qc) => {
      await Promise.all(
        (["table_names", "table_order"] as const).map((k) =>
          qc.prefetchQuery({
            queryKey: [k],
            queryFn: async () => {
              const { data } = await (supabase as any)
                .from("restaurant_settings").select("value").eq("key", k).maybeSingle();
              try { return data?.value ? JSON.parse(data.value) : []; } catch { return []; }
            },
          })
        )
      );
    },
  },
  {
    key: "orders",
    label: { es: "Órdenes activas", en: "Active orders" },
    run: (qc) =>
      qc.prefetchQuery({
        queryKey: ["orders"],
        queryFn: async () => {
          const data = await fetchAllPages((from, to) => supabase
            .from("orders").select("*, order_items(*)")
            .in("status", ["pending", "in_progress", "completed", "ready", "served"])
            .order("created_at", { ascending: false }).order("id").range(from, to));
          return data ?? [];
        },
      }),
  },
  {
    key: "till_session",
    label: { es: "Caja actual", en: "Current till" },
    run: (qc) =>
      qc.prefetchQuery({
        queryKey: ["till_session", "current"],
        queryFn: async () => {
          const { data } = await (supabase.rpc as any)("current_till_session");
          return data ?? null;
        },
      }),
  },
  {
    key: "payments",
    label: { es: "Pagos recientes", en: "Recent payments" },
    run: (qc) =>
      qc.prefetchQuery({
        queryKey: ["payments-recent-prefetch"],
        queryFn: async () => {
          const { data, error } = await (supabase as any)
            .from("payments").select("*").order("created_at", { ascending: false }).limit(50);
          if (error) throw error;
          return data ?? [];
        },
      }),
  },
];

export interface PrefetchProgress {
  current: number;
  total: number;
  label: { es: string; en: string } | null;
}

export async function runPrefetch(
  qc: QueryClient,
  onProgress?: ((p: PrefetchProgress) => void) | undefined
): Promise<void> {
  const total = TASKS.length;
  for (let i = 0; i < TASKS.length; i++) {
    const t = TASKS[i];
    if (!t) continue;
    onProgress?.({ current: i, total, label: t.label });
    try { await t.run(qc); } catch (e) { console.warn("[prefetch] failed", t.key, e); }
  }
  onProgress?.({ current: total, total, label: null });
}
