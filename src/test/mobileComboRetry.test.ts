import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import type { ApiCaller } from "@/lib/mobileApi.server";
import { addItems } from "@/lib/mobileOrderItems.server";
import { comboLineId } from "@/lib/mobileOrders";

vi.mock("@/lib/mobileApi.server", () => ({
  loadOrder: vi.fn().mockResolvedValue({ id: "order-A" }),
}));

type Row = Database["public"]["Tables"]["order_items"]["Insert"];
const caller = {
  businessId: "business-A",
  userId: "user-A",
  isAdmin: true,
} as ApiCaller;
const input = {
  orderId: "order-A",
  tableNumber: 1,
  items: [],
  combos: [{ groupId: "group-A", comboId: "combo-A", choices: [] }],
};

function database() {
  const saved = new Map<string, Row>();
  let release: () => void = () => {};
  const barrier = new Promise<void>((resolve) => {
    release = resolve;
  });
  const upsert = vi.fn(
    async (
      rows: Row[],
      options: { onConflict: string; ignoreDuplicates: boolean },
    ) => {
      if (upsert.mock.calls.length === 2) release();
      await barrier; // Both requests reach the write before either finishes.
      expect(options).toEqual({ onConflict: "id", ignoreDuplicates: true });
      for (const row of rows) {
        if (!row.id) throw new Error("Missing stable combo line id");
        if (!saved.has(row.id)) saved.set(row.id, row);
      }
      return { error: null };
    },
  );
  let comboReads = 0;
  const from = vi.fn((table: string) => {
    const parts = [
      { menu_item_id: "burger", quantity: 1 },
      { menu_item_id: "drink", quantity: 1 },
    ];
    if (++comboReads % 2 === 0) parts.reverse();
    const data =
      table === "orders"
        ? { id: input.orderId, status: "pending", is_delivery: false }
        : table === "combos"
          ? [
              {
                id: "combo-A",
                price: 80,
                is_available: true,
                combo_items: parts,
                combo_choice_groups: [],
              },
            ]
          : [
              {
                id: "burger",
                price: 60,
                promo_price: null,
                is_available: true,
              },
              { id: "drink", price: 40, promo_price: null, is_available: true },
            ];
    const result = { data, error: null };
    const query = {
      select: vi.fn(),
      eq: vi.fn(),
      in: vi.fn(),
      maybeSingle: vi.fn().mockResolvedValue(result),
      upsert,
      then: (resolve: (value: typeof result) => unknown) =>
        Promise.resolve(result).then(resolve),
    };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.in.mockReturnValue(query);
    return query;
  });
  return {
    client: { from } as unknown as SupabaseClient<Database>,
    saved,
    upsert,
  };
}

describe("mobile combo retry", () => {
  it("keeps one $80 combo during overlapping retries and later retries", async () => {
    const db = database();
    await Promise.all([
      addItems(db.client, caller, input),
      addItems(db.client, caller, input),
    ]);
    await addItems(db.client, caller, input);
    expect(db.upsert).toHaveBeenCalledTimes(3);
    expect(db.saved.size).toBe(2);
    expect(
      [...db.saved.values()].reduce(
        (sum, row) => sum + (row.quantity ?? 0) * (row.unit_price ?? 0),
        0,
      ),
    ).toBe(80);
    expect(db.upsert.mock.calls[0]?.[0]).toEqual(db.upsert.mock.calls[1]?.[0]);
  });

  it("gives separate identities to each line, combo instance and order", async () => {
    const ids = await Promise.all([
      comboLineId("A", "G", 0),
      comboLineId("A", "G", 1),
      comboLineId("A", "H", 0),
      comboLineId("B", "G", 0),
    ]);
    expect(new Set(ids).size).toBe(4);
    expect(await comboLineId("A", "G", 0)).toBe(ids[0]);
    for (const id of ids)
      expect(id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
  });
});
