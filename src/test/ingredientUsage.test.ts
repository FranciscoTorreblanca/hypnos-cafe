import { describe, it, expect } from "vitest";
import { buildUsageReport } from "@/lib/ingredientUsage";

describe("ingredient usage report", () => {
  const ings = [
    { id: "coffee", name: "Café", unit: "g", unit_cost: 0.5, stock_qty: 2000 },
    { id: "milk", name: "Leche", unit: "ml", unit_cost: 0.02, stock_qty: null },
  ];
  const recipes = [
    { menu_item_id: "espresso", ingredient_id: "coffee", source_menu_item_id: null, quantity: 20 },
    { menu_item_id: "latte", ingredient_id: null, source_menu_item_id: "espresso", quantity: 1 },
    { menu_item_id: "latte", ingredient_id: "milk", source_menu_item_id: null, quantity: 200 },
  ];
  it("counts 20g espresso + 5% waste per sale, including sub-recipes", () => {
    const r = buildUsageReport(ings, recipes, [{ menu_item_id: "espresso", quantity: 1 }, { menu_item_id: "latte", quantity: 1 }], []);
    const coffee = r.find((x) => x.id === "coffee")!;
    expect(coffee.exits).toBeCloseTo(42);
    expect(coffee.recipes).toBe(2);
  });
  it("records restocks as entries and ranks by consumption cost", () => {
    const r = buildUsageReport(ings, recipes, [{ menu_item_id: "latte", quantity: 10 }], [{ ingredient_id: "milk", delta: 12000, kind: "restock" }]);
    expect(r.find((x) => x.id === "milk")!.entries).toBe(12000);
    expect(r[0]?.id).toBe("coffee"); // 210g*0.5=105 > 2100ml*0.02=42
  });
});
