import { suggestPrice } from "@/components/menu/MenuItemCostTab";

export interface QuickCostIngredient {
  id: string;
  name: string;
  cost: string;
}

export interface QuickCostMetrics {
  price: number;
  profit: number;
  margin: number;
  foodCost: number;
}

export const sumQuickIngredientCosts = (rows: QuickCostIngredient[]) =>
  rows.reduce((total, row) => {
    const cost = Number(row.cost);
    return total + (Number.isFinite(cost) && cost > 0 ? cost : 0);
  }, 0);

export const calculateQuickCostMetrics = (
  price: number,
  rawCost: number,
): QuickCostMetrics | null => {
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(rawCost) || rawCost < 0) {
    return null;
  }

  const costWithShrinkage = rawCost * 1.05;
  return {
    price,
    profit: price - costWithShrinkage,
    margin: ((price - costWithShrinkage) / price) * 100,
    foodCost: (costWithShrinkage / price) * 100,
  };
};

export { suggestPrice };
