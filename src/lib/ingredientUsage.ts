/** Pure helpers for the ingredient entry/exit (usage) report. */
export const WASTE_FACTOR = 1.05;

export interface RecipeLine { menu_item_id: string; ingredient_id: string | null; source_menu_item_id: string | null; quantity: number }
export interface SoldLine { menu_item_id: string; quantity: number }
export interface Movement { ingredient_id: string; delta: number; kind: string }
export interface IngredientInfo { id: string; name: string; unit: string; unit_cost: number; stock_qty: number | null }

/** Expand a menu item's recipe (including sub-recipes) to base ingredient quantities per unit sold. */
export function expandRecipe(itemId: string, byItem: Map<string, RecipeLine[]>, seen = new Set<string>()): Map<string, number> {
  const out = new Map<string, number>();
  if (seen.has(itemId)) return out;
  seen.add(itemId);
  for (const l of byItem.get(itemId) ?? []) {
    const q = Number(l.quantity) || 0;
    if (l.ingredient_id) out.set(l.ingredient_id, (out.get(l.ingredient_id) ?? 0) + q);
    else if (l.source_menu_item_id) {
      for (const [ing, sq] of expandRecipe(l.source_menu_item_id, byItem, new Set(seen))) out.set(ing, (out.get(ing) ?? 0) + sq * q);
    }
  }
  return out;
}

export interface UsageRow {
  id: string; name: string; unit: string; recipes: number; unitsSold: number;
  entries: number; exits: number; adjustments: number; stock: number | null;
  exitCost: number; sharePct: number; rank: number;
}

export function buildUsageReport(ings: IngredientInfo[], recipes: RecipeLine[], sold: SoldLine[], movements: Movement[]): UsageRow[] {
  const byItem = new Map<string, RecipeLine[]>();
  for (const r of recipes) byItem.set(r.menu_item_id, [...(byItem.get(r.menu_item_id) ?? []), r]);
  const soldBy = new Map<string, number>();
  for (const s of sold) soldBy.set(s.menu_item_id, (soldBy.get(s.menu_item_id) ?? 0) + (Number(s.quantity) || 0));

  const recipeCount = new Map<string, Set<string>>();
  const exits = new Map<string, number>();
  const unitsSold = new Map<string, number>();
  const itemIds = new Set([...byItem.keys(), ...soldBy.keys()]);
  for (const item of itemIds) {
    const exp = expandRecipe(item, byItem);
    const n = soldBy.get(item) ?? 0;
    for (const [ing, q] of exp) {
      if (!recipeCount.has(ing)) recipeCount.set(ing, new Set());
      recipeCount.get(ing)!.add(item);
      if (n > 0) {
        exits.set(ing, (exits.get(ing) ?? 0) + q * n * WASTE_FACTOR);
        unitsSold.set(ing, (unitsSold.get(ing) ?? 0) + n);
      }
    }
  }
  const entries = new Map<string, number>();
  const adj = new Map<string, number>();
  for (const m of movements) {
    if (m.kind === "restock") entries.set(m.ingredient_id, (entries.get(m.ingredient_id) ?? 0) + Number(m.delta));
    else if (m.kind === "adjust") adj.set(m.ingredient_id, (adj.get(m.ingredient_id) ?? 0) + Number(m.delta));
  }
  const rows = ings.map((i) => {
    const ex = exits.get(i.id) ?? 0;
    return {
      id: i.id, name: i.name, unit: i.unit, recipes: recipeCount.get(i.id)?.size ?? 0,
      unitsSold: unitsSold.get(i.id) ?? 0, entries: entries.get(i.id) ?? 0, exits: ex,
      adjustments: adj.get(i.id) ?? 0, stock: i.stock_qty, exitCost: ex * (Number(i.unit_cost) || 0), sharePct: 0, rank: 0,
    };
  });
  const total = rows.reduce((s, r) => s + r.exitCost, 0);
  rows.sort((a, b) => b.exitCost - a.exitCost || b.recipes - a.recipes || a.name.localeCompare(b.name));
  rows.forEach((r, idx) => { r.sharePct = total > 0 ? (r.exitCost / total) * 100 : 0; r.rank = idx + 1; });
  return rows;
}
