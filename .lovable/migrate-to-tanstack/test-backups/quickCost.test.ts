import { describe, expect, it } from "vitest";
import {
  calculateQuickCostMetrics,
  suggestPrice,
  sumQuickIngredientCosts,
} from "@/lib/quickCost";

describe("quick ingredient costing", () => {
  it("sums only valid positive ad-hoc ingredient costs", () => {
    expect(sumQuickIngredientCosts([
      { id: "1", name: "Café", cost: "20.50" },
      { id: "2", name: "Leche", cost: "12.25" },
      { id: "3", name: "Vaso", cost: "7.25" },
      { id: "4", name: "Vacío", cost: "" },
      { id: "5", name: "Negativo", cost: "-4" },
    ])).toBe(40);
  });

  it("uses the same 5% waste, 3x markup, 5% card fee and rounding rules", () => {
    expect(suggestPrice(100)).toBe(350);
  });

  it("compares margin at a custom price using cost with 5% waste", () => {
    const metrics = calculateQuickCostMetrics(300, 100);
    expect(metrics).not.toBeNull();
    expect(metrics!.profit).toBeCloseTo(195);
    expect(metrics!.margin).toBeCloseTo(65);
    expect(metrics!.foodCost).toBeCloseTo(35);
  });

  it("does not calculate a margin without a positive sale price", () => {
    expect(calculateQuickCostMetrics(0, 100)).toBeNull();
  });
});
